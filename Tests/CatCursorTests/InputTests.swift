import Foundation
import XCTest

@testable import CatCursor

final class InputTests: XCTestCase {
  func testLongPressAndDragThresholds() {
    var gesture = DragGestureState()
    XCTAssertFalse(gesture.sample(.zero, down: true, at: 0))
    XCTAssertFalse(gesture.sample(.zero, down: true, at: 0.15))
    XCTAssertTrue(gesture.sample(.zero, down: true, at: 0.23))
    XCTAssertFalse(gesture.sample(.zero, down: false, at: 0.3))
    XCTAssertFalse(gesture.sample(.zero, down: true, at: 1))
    XCTAssertTrue(gesture.sample(CGPoint(x: 4, y: 0), down: true, at: 1.16))
    XCTAssertFalse(gesture.sample(.zero, down: false, at: 1.2))
    XCTAssertFalse(gesture.sample(.zero, down: true, at: 2))
    XCTAssertTrue(gesture.sample(CGPoint(x: 0, y: 12), down: true, at: 2.01))
  }

  func testSpeedCapAndDragTakeover() {
    for hz in [30, 60, 120] {
      for speed in [300.0, 600, 1200, 2400] {
        var follower = CatFollower()
        let target = CGPoint(x: 720, y: -960)
        _ = follower.advance(to: .zero, at: 0, speed: speed, dragging: false)
        for i in 1...Int(1200 / speed * Double(hz) + 1) {
          let t = Double(i) / Double(hz)
          let p = follower.advance(to: target, at: t, speed: speed, dragging: false)
          XCTAssertEqual(hypot(p.x, p.y), min(t * speed, 1200), accuracy: 0.00001)
        }
        XCTAssertEqual(follower.point, target)
        XCTAssertEqual(follower.advance(to: .zero, at: 5, speed: speed, dragging: true), .zero)
        XCTAssertNotEqual(
          follower.advance(to: target, at: 5.01, speed: speed, dragging: false), target)
        XCTAssertEqual(
          follower.advance(to: target, at: 5.02, speed: CatFollower.instant, dragging: false),
          target)
      }
    }
  }

  func testNoTeleportAcrossDisplaysAfterSleep() {
    var f = CatFollower()
    let first = CGPoint(x: -1300, y: 700)
    let second = CGPoint(x: 2200, y: -200)
    XCTAssertEqual(f.advance(to: first, at: 100, speed: 400, dragging: false), first)
    let next = f.advance(to: second, at: 1000, speed: 400, dragging: false)
    XCTAssertEqual(hypot(next.x - first.x, next.y - first.y), 20, accuracy: 0.00001)
  }

  func testRoamingAnimalIsTouchedOnlyWhereItIs() throws {
    // the middle of the panel at 700, 500 on the screen; hips left, chest and head right of it
    let raw: [Any] = ["walk", 100700.0, 99500.0, 1.0, 2.0, 3.0, 4.0, 0, 2, "meow", -30.0, 10.0, 0.0, 0.0, 20.0, -40.0, 20.0, 99550.0, 300.0, -120.0, "{\"i\":3}", 0, 0, 0, 0]
    let frame = try XCTUnwrap(RoamFrame(raw))
    XCTAssertEqual(frame.center, CGPoint(x: 700, y: 500))
    XCTAssertEqual(frame.pace, 2)
    XCTAssertEqual(frame.sound, "meow")
    XCTAssertEqual(frame.front, 450)
    XCTAssertEqual(frame.kick, CGVector(dx: 300, dy: 120))
    XCTAssertEqual(frame.card, "{\"i\":3}")
    XCTAssertTrue(frame.touches(CGPoint(x: 700, y: 500)))
    XCTAssertTrue(frame.touches(CGPoint(x: 720, y: 555)), "just above the head")
    XCTAssertFalse(frame.touches(CGPoint(x: 720, y: 440)), "below it, still inside the panel")
    XCTAssertFalse(frame.touches(CGPoint(x: 860, y: 500)))
    XCTAssertEqual(frame.middle(pointer: .zero), frame.center)

    // while it is held the panel hangs from the pointer
    var held = raw
    held[1] = 5.0
    held[2] = -8.0
    held[7] = 1
    let carried = try XCTUnwrap(RoamFrame(held))
    XCTAssertEqual(carried.middle(pointer: CGPoint(x: 100, y: 200)), CGPoint(x: 105, y: 208))

    XCTAssertNil(RoamFrame(nil))
    XCTAssertNil(RoamFrame(["walk", 1.0]))
    var lost = raw
    lost[4] = Double.nan
    XCTAssertNil(RoamFrame(lost))
    XCTAssertEqual(PageSpace.screen(PageSpace.point(CGPoint(x: -1300, y: 712))), CGPoint(x: -1300, y: 712))
  }

  @MainActor
  func testFriendsAreRememberedAndNeverTheChosenOne() {
    let suiteName = "io.github.sonth87.CatCursorTests.\(UUID().uuidString)"
    let defaults = UserDefaults(suiteName: suiteName)!
    defer { defaults.removePersistentDomain(forName: suiteName) }
    let model = CatModel(defaults: defaults)
    model.selectedStyleId = "marmalade"
    XCTAssertTrue(model.friends.isEmpty)
    for id in ["husky", "marmalade", "truck", "husky"] { model.invite(id, true) }
    XCTAssertEqual(model.pack, ["truck", "husky"])
    XCTAssertEqual(CatModel(defaults: defaults).friends.map(\.id), ["truck", "husky"])

    // the chosen one and one that is out change places
    model.selectedStyleId = "truck"
    XCTAssertEqual(model.pack, ["marmalade", "husky"])
    model.selectedStyleId = "midnight"
    XCTAssertEqual(model.pack, ["marmalade", "husky"], "one that was not out takes nobody's place")

    // a handful and no more
    for id in ["siamese", "mouse", "corgi", "boat", "duck"] { model.invite(id, true) }
    XCTAssertEqual(model.friends.count, CatModel.packLimit)
    model.invite("husky", false)
    XCTAssertFalse(model.isOut("husky"))

    // a style of one's own that is deleted, and one nobody knows
    model.pack = ["nobody", "mouse"]
    XCTAssertEqual(model.friends.map(\.id), ["mouse"])
    model.duplicateCurrentStyle()
    let own = model.selectedStyleId
    model.selectedStyleId = "midnight"
    model.invite(own, true)
    XCTAssertTrue(model.isOut(own))
    model.deleteStyle(model.style(own)!)
    XCTAssertEqual(model.pack, ["mouse"])
    model.resetCursorToDefault()
    XCTAssertTrue(model.pack.isEmpty)
  }

  @MainActor
  func testRoamingIsRememberedAndOffAtFirst() {
    let suiteName = "io.github.sonth87.CatCursorTests.\(UUID().uuidString)"
    let defaults = UserDefaults(suiteName: suiteName)!
    defer { defaults.removePersistentDomain(forName: suiteName) }
    let model = CatModel(defaults: defaults)
    XCTAssertEqual(model.manner, .follow)
    var told = 0
    model.onMannerChange = { told += 1 }
    model.manner = .near
    model.manner = .near
    XCTAssertEqual(told, 1)
    XCTAssertEqual(CatModel(defaults: defaults).manner, .near)
    model.manner = .roam
    XCTAssertEqual(CatModel(defaults: defaults).manner, .roam)

    XCTAssertTrue(model.furniture.isEmpty)
    model.furniture = [.post, .house]
    XCTAssertEqual(CatModel(defaults: defaults).furniture, [.house, .post])
    model.furniture.remove(.post)
    XCTAssertEqual(CatModel(defaults: defaults).furniture, [.house])

    model.resetCursorToDefault()
    XCTAssertEqual(model.manner, .follow)
    XCTAssertTrue(CatModel(defaults: defaults).furniture.isEmpty)
  }

  @MainActor
  func testEveryAnimalThatIsOutHasATemperAndKeepsIt() {
    let suiteName = "io.github.sonth87.CatCursorTests.\(UUID().uuidString)"
    let defaults = UserDefaults(suiteName: suiteName)!
    defer { defaults.removePersistentDomain(forName: suiteName) }
    let model = CatModel(defaults: defaults)
    XCTAssertTrue(model.tempers.isEmpty, "of no use beside the pointer")
    model.manner = .roam
    model.invite("husky", true)
    model.invite("siamese", true)
    let first = model.tempers
    XCTAssertEqual(Set(first.keys), Set(model.company.map(\.id)))
    XCTAssertEqual(Set(first.values).count, 3, "no two alike while there are enough")
    XCTAssertEqual(CatModel(defaults: defaults).tempers, first)

    model.setTemper(.grumpy, of: "husky")
    XCTAssertEqual(CatModel(defaults: defaults).tempers["husky"], .grumpy)
    for _ in 0..<20 {
      let before = model.tempers["husky"]
      model.setTemper(nil, of: "husky")
      XCTAssertNotEqual(model.tempers["husky"], before)
      XCTAssertEqual(Set(model.tempers.values).count, 3)
    }
    let kept = model.tempers["husky"]
    model.invite("husky", false)
    model.invite("husky", true)
    XCTAssertEqual(model.tempers["husky"], kept, "it is still the same dog")
    model.resetCursorToDefault()
    XCTAssertTrue(CatModel(defaults: defaults).tempers.isEmpty)
  }

  @MainActor
  func testMannersAndFurnitureHaveWordsInEveryLanguage() {
    defer { CatLang.setLanguage("en") }
    CatLang.setLanguage("en")
    let english = CatManner.allCases.flatMap { [$0.label, $0.note] }
    let tempers = CatTemper.allCases.flatMap { [$0.label, $0.note] }, title = CatLang.tr("temper.title")
    XCTAssertTrue(tempers.allSatisfy { !$0.hasPrefix("temper.") } && title == "Personality")
    for id in ["vi", "zh-Hans", "ja", "fr", "es"] {
      CatLang.setLanguage(id)
      let own = CatManner.allCases.flatMap { [$0.label, $0.note] }
      XCTAssertTrue(zip(own, english).allSatisfy { $0 != $1 }, id)
      for kind in CatFurniture.allCases { XCTAssertFalse(kind.label(for: .cat).hasPrefix("menu."), id) }
      for kind in CatFurniture.allCases { XCTAssertFalse(kind.note.hasPrefix("furniture"), id) }
      XCTAssertTrue(zip(CatTemper.allCases.flatMap { [$0.label, $0.note] }, tempers).allSatisfy { $0 != $1 }, id)
      XCTAssertFalse(CatLang.tr("temper.title") == title || CatLang.tr("temper.random") == "Random", id)
      for key in ["title", "hint", "note", "add", "home"] {
        let text = CatLang.tr("pack.\(key)", ["name": "Mun"])
        XCTAssertFalse(text.hasPrefix("pack.") || text.contains("{"), "\(id) \(key)")
        XCTAssertEqual(text.contains("Mun"), key == "add" || key == "home", "\(id) \(key)")
      }
    }
    CatLang.setLanguage("en")
    XCTAssertEqual(CatFurniture.house.label(for: .cat), "Cat House")
    XCTAssertEqual(CatFurniture.house.label(for: .husky), "House")
    XCTAssertTrue(CatFurniture.house.suits(.husky) && CatFurniture.post.suits(.sphynx))
    XCTAssertTrue(CatFurniture.carton.suits(.sphynx) && !CatFurniture.carton.suits(.husky) && !CatFurniture.bowls.suits(.husky) && CatFurniture.offered.contains(.bowls) && !CatFurniture.offered.contains(.post))
    XCTAssertTrue(CatFurniture.butterfly.suits(.sphynx) && !CatFurniture.butterfly.suits(.husky) && !CatFurniture.leaves.suits(.chick))
    XCTAssertEqual(CatFurniture.butterfly.note == CatFurniture.house.note, false)
    XCTAssertFalse(CatFurniture.post.suits(.husky) || CatFurniture.house.suits(.truck) || CatFurniture.house.suits(.snake))
  }

  func testTheButterflyFliesSitsDownAndIsGoneBeforeAnybodyHasIt() {
    let ground = CGRect(x: 0, y: 80, width: 1440, height: 790), field = ButterflyFlight.field(ground, 1), dt = 1.0 / 60
    var b = ButterflyFlight(at: CGPoint(x: 200, y: 300), height: 170), sat = 0, flown = 0.0, jump = 0.0
    for _ in 0..<(20 * 3600) {
      let was = b.middle
      b.step(dt: dt, ground: ground, scale: 1, threats: [])
      jump = max(jump, hypot(b.middle.x - was.x, b.middle.y - was.y))
      flown += hypot(b.middle.x - was.x, b.middle.y - was.y)
      sat += b.isSitting ? 1 : 0
      XCTAssertTrue(field.insetBy(dx: -1, dy: -1).contains(b.spot) && ground.contains(b.middle), "out of the picture")
      XCTAssertTrue((0...1).contains(b.flap))
    }
    XCTAssertTrue(sat > 3600 && sat < 15 * 3600, "sits for \(sat / 60) s of 1200")
    XCTAssertTrue(flown > 10000 && jump < 14, "\(jump) px at once")

    while !b.isSitting { b.step(dt: dt, ground: ground, scale: 1, threats: []) }
    let at = b.spot, cat = CGPoint(x: at.x - 120, y: at.y)
    b.step(dt: dt, ground: ground, scale: 1, threats: [cat])
    XCTAssertTrue(b.isSitting, "a cat that creeps up is not seen from there")
    b.step(dt: dt, ground: ground, scale: 1, threats: [CGPoint(x: at.x - 40, y: at.y)])
    XCTAssertEqual(b.mode, .flee)
    for _ in 0..<45 { b.step(dt: dt, ground: ground, scale: 1, threats: []) }
    XCTAssertTrue(b.height > 100 && hypot(b.spot.x - at.x, b.spot.y - at.y) > 60)

    for _ in 0..<200 { b.step(dt: dt, ground: ground, scale: 1, threats: []) }
    for _ in 0..<90 {  // somebody plays with it: it stays there as long as that lasts
      b.hear(.tease(CGPoint(x: 700, y: 400), 130), ground: ground, scale: 1)
      b.step(dt: dt, ground: ground, scale: 1, threats: [])
    }
    XCTAssertTrue(hypot(b.spot.x - 700, b.spot.y - 400) < 2 && abs(b.height - 130) < 2)
    b.hear(.scare(CGVector(dx: 100, dy: 0)), ground: ground, scale: 1)
    b.hear(.tease(CGPoint(x: 700, y: 400), 130), ground: ground, scale: 1)
    for _ in 0..<60 { b.step(dt: dt, ground: ground, scale: 1, threats: []) }
    XCTAssertTrue(b.spot.x > 740, "it stays although it has been driven off")
  }

  func testALeafDriftsDownLiesThereFliesUpAndIsGoneInTheEnd() {
    let ground = CGRect(x: 0, y: 80, width: 1440, height: 790), dt = 1.0 / 60
    var leaf = DriftingLeaf(id: 3, kind: 1, spot: CGPoint(x: 500, y: 300), height: 400), falling = 0
    while !leaf.isLying && falling < 3600 {
      leaf.step(dt: dt, ground: ground, scale: 1)
      falling += 1
    }
    XCTAssertTrue(falling > 200 && falling < 900, "takes \(falling) frames")
    XCTAssertTrue(leaf.isThere && leaf.height == 0 && abs(leaf.spot.x - 500) < 80)
    let at = leaf.spot
    leaf.bat(CGVector(dx: 200, dy: 30), up: 350)
    var high = 0.0, frames = 0
    repeat {
      leaf.step(dt: dt, ground: ground, scale: 1)
      high = max(high, leaf.height)
      frames += 1
    } while !leaf.isLying && frames < 1200
    XCTAssertTrue(high > 40 && high < 200 && leaf.spot.x > at.x + 40 && frames < 900, "\(high) high, \(leaf.spot.x - at.x) far, \(frames)")
    for _ in 0..<(140 * 60) where !leaf.isGone { leaf.step(dt: dt, ground: ground, scale: 1) }
    XCTAssertTrue(leaf.isGone && !leaf.isThere)
  }

  func testAPageTellsWhatThePawHasHit() throws {
    func answer(_ touch: [Double]) -> [Any] {
      ["romp", 100500.0, 99800.0, 0, 0, 0, 0, 0, 1, "", 0, 0, 0, 0, 0, 0, 27, 99700.0, 0, 0, "{}"] + touch
    }
    XCTAssertEqual(try XCTUnwrap(RoamFrame(answer([0, 0, 0, 0]))).touch, .none)
    XCTAssertEqual(try XCTUnwrap(RoamFrame(answer([4, 90, 30, 250]))).touch, .bat(4, CGVector(dx: 90, dy: -30), 250))
    XCTAssertEqual(try XCTUnwrap(RoamFrame(answer([-1, 200, -50, 0]))).touch, .scare(CGVector(dx: 200, dy: 50)))
    XCTAssertEqual(try XCTUnwrap(RoamFrame(answer([-2, 100700, 99600, 130]))).touch, .tease(CGPoint(x: 700, y: 400), 130))
    XCTAssertNil(RoamFrame(answer([])))
  }

  @MainActor
  func testFurnitureStaysWhereItIsPut() throws {
    let ground = CGRect(x: 0, y: 80, width: 1440, height: 790)
    XCTAssertEqual(FurnitureController.inside(ground, CGPoint(x: 700, y: 400), scale: 1), CGPoint(x: 700, y: 400))
    XCTAssertEqual(FurnitureController.inside(ground, CGPoint(x: 5000, y: -900), scale: 1), CGPoint(x: 1380, y: 108))
    XCTAssertEqual(FurnitureController.inside(ground, CGPoint(x: -50, y: 5000), scale: 0.5), CGPoint(x: 30, y: 815))
    let dot = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
    let picture = try XCTUnwrap(FurnitureController.Picture([dot, 184.0, 178.0, 92.0, 160.0] as [Any]))
    XCTAssertEqual(picture.image.size, NSSize(width: 184, height: 178))
    XCTAssertEqual(picture.foot, CGPoint(x: 92, y: 160))
    XCTAssertNil(FurnitureController.Picture(["", 1.0, 1.0, 0.0, 0.0] as [Any]))
    XCTAssertNil(FurnitureController.Picture(nil))
  }

  @MainActor
  func testStylesForkOnEditAndLocalization() {
    let suiteName = "io.github.sonth87.CatCursorTests.\(UUID().uuidString)"
    let defaults = UserDefaults(suiteName: suiteName)!
    defer { defaults.removePersistentDomain(forName: suiteName) }

    CatLang.setLanguage("en")
    let model = CatModel(defaults: defaults)
    XCTAssertEqual(CatStyle.builtins.prefix(3).map(\.id), ["midnight", "marmalade", "siamese"])

    model.selectedStyleId = "marmalade"
    XCTAssertTrue(model.currentStyle.isBuiltin)
    XCTAssertEqual(model.currentStyle.displayTitle, "Marmalade")

    // Editing a built-in style automatically creates "My Marmalade" custom copy
    model.editCurrentStyle {
      $0.accessory = .collar
      $0.power = .fire
      $0.powerOpacity = 0.65
    }
    XCTAssertFalse(model.currentStyle.isBuiltin)
    XCTAssertEqual(model.currentStyle.name, "My Marmalade")
    XCTAssertEqual(model.currentStyle.powerOpacity, 0.65, accuracy: 0.001)
    XCTAssertEqual(model.customStyles.count, 1)

    // Duplicate & delete
    model.duplicateCurrentStyle()
    XCTAssertEqual(model.customStyles.count, 2)
    model.deleteStyle(model.currentStyle)
    XCTAssertEqual(model.customStyles.count, 1)

    // Vietnamese & Chinese language lookup
    model.language = "vi"
    XCTAssertEqual(CatLang.tr("menu.sounds"), "Hiệu ứng âm thanh")
    model.language = "zh-Hans"
    XCTAssertEqual(CatLang.tr("menu.sounds"), "音效")
    model.language = "en"
  }
}
