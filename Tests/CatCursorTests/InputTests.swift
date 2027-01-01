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

  func testSearchInThreeLanguages() {
    func animals(_ query: String) -> Set<String> {
      Set(StudioSearch.filter(CatStyle.builtins, by: query) { StudioSearch.words(for: $0) }.map(\.id))
    }
    XCTAssertEqual(animals("  ").count, CatStyle.builtins.count)
    // the same animals in every language, with the accents and without, and by their sign
    let cats = animals("mèo")
    XCTAssertTrue(cats.isSuperset(of: ["midnight", "marmalade", "siamese", "sphynx"]) && !cats.contains("husky"))
    for query in ["meo", "MÈO", "me\u{300}o", "mão", "mao", "猫", "cat"] { XCTAssertEqual(animals(query), cats) }
    XCTAssertEqual(animals("tuất"), animals("chó"))
    XCTAssertEqual(animals("tý"), ["mouse", "hamster", "capybara"])
    XCTAssertEqual(animals("tỵ"), ["snake"])
    XCTAssertTrue(animals("ty").isSuperset(of: ["mouse", "snake"]))
    XCTAssertEqual(animals("may bay"), animals("máy bay"))
    XCTAssertTrue(animals("飞机").contains("plane") && animals("dieu").contains("ostrich") && animals("xe").contains("vf3"))
    XCTAssertTrue(animals("không có đâu").isEmpty)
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

    // six in all and no more
    for id in ["siamese", "mouse", "corgi", "boat", "lion", "capybara"] { model.invite(id, true) }
    XCTAssertEqual(model.friends.count + 1, 6)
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
    model.resetLifeToDefault()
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

    // all over the screen until it is told to keep to the Dock
    XCTAssertFalse(model.shelf)
    model.shelf = true
    XCTAssertTrue(CatModel(defaults: defaults).shelf)

    // clicks go right through them, once that is wanted
    XCTAssertFalse(model.clickThrough)
    model.clickThrough = true
    XCTAssertTrue(CatModel(defaults: defaults).clickThrough)

    model.resetLifeToDefault()
    XCTAssertFalse(model.clickThrough || model.shelf)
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
    model.resetLifeToDefault()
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
      for key in ["title", "all", "dock", "bar", "all.note", "dock.note", "bar.note"] { XCTAssertFalse(CatLang.tr("floor.\(key)").hasPrefix("floor."), "\(id) \(key)") }
      XCTAssertTrue(CatLang.tr("floor.dock") != CatLang.tr("floor.bar") && CatLang.tr("floor.dock.note") != CatLang.tr("floor.bar.note"), id)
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
    XCTAssertEqual(Set([CatFurniture.butterfly, .house, .ball].map(\.note)).count, 3)
  }

  func testEveryThingIsOfferedOnlyToThoseWhoUseIt() {
    func things(_ s: CatSpecies) -> Set<CatFurniture> { Set(CatFurniture.offered.filter { $0.suits(s) }) }
    XCTAssertFalse(CatFurniture.offered.contains(.post))
    XCTAssertEqual(things(.cat), [.house, .carton, .bowls, .board, .butterfly, .heap, .tower, .catbed, .tunnel, .feather, .mousie, .catnip])
    XCTAssertEqual(things(.sphynx), things(.cat))
    for dog in [CatSpecies.husky, .corgi, .poodle, .dachshund] { XCTAssertEqual(things(dog), [.kennel, .bowls, .ball, .bone, .disc, .heap, .cushion, .rope, .hydrant, .tunnel, .pond, .fence]) }
    for car in [CatSpecies.pickup, .vf3, .phantom, .motorbike, .truck] { XCTAssertEqual(things(car), [.cones, .ramp, .garage]) }
    XCTAssertEqual(things(.capybara), [.pond, .spring, .veggies, .mud])
    XCTAssertEqual(things(.hamster), [.wheel, .nest, .veggies, .grain, .tunnel])
    XCTAssertEqual(things(.octopus), [.pond, .sand, .jar])
    XCTAssertEqual(things(.snake), [.rock, .log, .basket])
    XCTAssertEqual(things(.asiandragon), [.cloud, .pearl, .hoop])
    XCTAssertEqual(things(.plane), [.runway, .hoop])
    for ship in [CatSpecies.boat, .submarine, .titanic] { XCTAssertEqual(things(ship), [.pier, .lighthouse, .iceberg]) }
    for species in CatSpecies.allCases { XCTAssertTrue(things(species).count > 1, "\(species) has nothing to do") }
    XCTAssertTrue(CatFurniture.offered.allSatisfy { kind in CatSpecies.allCases.contains { kind.suits($0) } })
    // the leaves of an older version are a heap now, and nobody is afraid of a name it does not know
    XCTAssertEqual(["house", "leaves", "heap", "piano"].map(CatFurniture.stored), [.house, .heap, .heap, nil])
    let ground = CGRect(x: 0, y: 80, width: 1440, height: 790)
    for kind in CatFurniture.allCases { XCTAssertTrue(ground.insetBy(dx: 60, dy: 40).contains(kind.start(in: ground, scale: 1)), kind.rawValue) }
  }

  func testTheClothMouseRunsInAnEight() {
    let ground = CGRect(x: 0, y: 0, width: 1400, height: 800), dt = 1 / 60.0
    for start in [CGPoint(x: 700, y: 300), CGPoint(x: 16, y: 14)] {
      var mouse = LooseToy(.mousie, at: start), xs: [CGFloat] = [], ys: [CGFloat] = [], rounds = 0, ran = false
      for _ in 0..<Int(80 / dt) {
        mouse.step(dt: dt, ground: ground, scale: 1)
        if mouse.velocity != .zero {
          xs.append(mouse.spot.x)
          ys.append(mouse.spot.y)
          XCTAssertTrue(hypot(mouse.velocity.dx, mouse.velocity.dy) < 420)
        } else if ran {
          rounds += 1
          XCTAssertTrue(hypot(mouse.spot.x - start.x, mouse.spot.y - start.y) < 1)
          XCTAssertEqual(mouse.turn, 0)
        }
        ran = mouse.velocity != .zero
      }
      XCTAssertTrue((2...8).contains(rounds), "\(rounds) rounds")
      XCTAssertTrue(xs.max()! - xs.min()! > 230 && ys.max()! - ys.min()! > 70 && LooseToy.field(ground).minX <= xs.min()!)
    }
    // whoever takes it stops it, and it does not run while it is carried
    var mouse = LooseToy(.mousie, at: CGPoint(x: 700, y: 300))
    for _ in 0..<200 { mouse.step(dt: dt, ground: ground, scale: 1) }
    XCTAssertNotEqual(mouse.velocity, .zero)
    XCTAssertTrue(mouse.take(by: 1, at: CGPoint(x: 600, y: 300), scale: 1))
    mouse.step(dt: dt, ground: ground, scale: 1)
    XCTAssertEqual(mouse.spot, CGPoint(x: 600, y: 300))
  }

  func testAThrownBallBouncesRollsAndComesToRest() {
    let ground = CGRect(x: 0, y: 80, width: 1440, height: 790), dt = 1.0 / 60
    func rest(_ q: inout LooseToy) -> (seconds: Double, high: Double, bumps: Int) {
      var n = 0, high = 0.0, bumps = 0
      while !q.isResting && n < 3600 {
        q.step(dt: dt, ground: ground, scale: 1)
        high = max(high, q.height)
        bumps += q.bump > 130 ? 1 : 0
        XCTAssertTrue(ground.contains(q.spot))
        n += 1
      }
      return (Double(n) / 60, high, bumps)
    }
    var ball = LooseToy(.ball, at: CGPoint(x: 700, y: 300), height: 300)
    let fall = rest(&ball)
    XCTAssertTrue(fall.bumps >= 2 && fall.seconds < 4 && ball.spot.x == 700, "\(fall)")
    XCTAssertEqual(ball.middle(1).y, 308, accuracy: 0.001)

    // in the hand its middle is where the hand is; a hand at rest just puts it down
    ball.carry(to: CGPoint(x: 500, y: 400), ground: ground, scale: 1)
    XCTAssertTrue(ball.hold == .hand && ball.middle(1) == CGPoint(x: 500, y: 400) && !ball.isResting)
    ball.letGo(.zero)
    XCTAssertTrue(ball.hold == .free && ball.velocity == .zero && ball.climb == 0 && ball.height == 46)
    _ = rest(&ball)
    ball.carry(to: CGPoint(x: 300, y: 400), ground: ground, scale: 1)
    ball.letGo(CGVector(dx: 900, dy: 300))
    let throwing = rest(&ball)
    XCTAssertTrue(throwing.high > 40 && throwing.seconds > 1 && throwing.seconds < 8 && ball.spot.x > 600, "\(throwing) to \(ball.spot)")

    // the disc hangs in the air for long, the bone falls and stays
    var disc = LooseToy(.disc, at: CGPoint(x: 100, y: 300), height: 40), bone = LooseToy(.bone, at: CGPoint(x: 100, y: 300), height: 40)
    disc.carry(to: CGPoint(x: 100, y: 350), ground: ground, scale: 1)
    disc.letGo(CGVector(dx: 700, dy: 200))
    bone.carry(to: CGPoint(x: 100, y: 350), ground: ground, scale: 1)
    bone.letGo(CGVector(dx: 700, dy: 200))
    let glide = rest(&disc), drop = rest(&bone)
    XCTAssertTrue(glide.seconds > 1.4 && glide.seconds < 5 && glide.seconds > 2 * drop.seconds - 0.8 && disc.spot.x > bone.spot.x + 200, "\(glide) \(drop)")
    XCTAssertEqual(sin(bone.turn), 0, accuracy: 0.1, "it lies flat")
  }

  /// On the edge of the Dock everything falls down to one line and is moved sideways only.
  @MainActor
  func testThingsKeepToTheEdgeOfTheDock() {
    let ground = CGRect(x: 0, y: 80, width: 1440, height: 790), line = Shelf.line(ground, Shelf.toy, scale: 1), dt = 1.0 / 60
    XCTAssertEqual(line, 94)
    var clock = 0
    for kind in LooseToyKind.allCases {
      var q = LooseToy(kind, at: CGPoint(x: 700, y: 500), height: 200)
      q.step(dt: dt, ground: ground, scale: 1, line: line)
      XCTAssertTrue(q.spot.y == line && q.height > 590, "\(kind) falls from where it was, \(q.height)")
      for _ in 0..<900 { q.step(dt: dt, ground: ground, scale: 1, line: line) }
      XCTAssertTrue(q.height < (kind == .pearl ? 80 : 1), "\(kind) is still at \(q.height)")
      q.carry(to: CGPoint(x: 500, y: 400), ground: ground, scale: 1, line: line)
      XCTAssertTrue(q.middle(1) == CGPoint(x: 500, y: 400) && q.spot.y == line, "\(kind)")
      q.letGo(CGVector(dx: 700, dy: 300), line: line)
      var high = 0.0
      for _ in 0..<1200 {
        q.step(dt: dt, ground: ground, scale: 1, line: line)
        clock += 1
        high = max(high, q.height)
        XCTAssertEqual(q.spot.y, line, accuracy: kind == .mousie ? 8 : 0, "\(kind)")
      }
      XCTAssertTrue(q.spot.x > 560 && high > 300, "\(kind) flies to \(q.spot) over \(high)")
    }
    var butterfly = ButterflyFlight(at: CGPoint(x: 700, y: 400), height: 100), far = 0.0
    for _ in 0..<3600 {
      butterfly.step(dt: dt, ground: ground, scale: 1, threats: [])
      butterfly.keep(to: line)
      far = max(far, abs(butterfly.spot.x - 700))
      XCTAssertTrue(butterfly.spot.y == line && butterfly.height < 260)
    }
    XCTAssertTrue(far > 200)

    let thing = Shelf.line(ground, Shelf.thing, scale: 1)
    XCTAssertEqual(FurnitureController.inside(ground, CGPoint(x: 700, y: 400), scale: 1, shelf: true), CGPoint(x: 700, y: thing))
    var all: [CGPoint] = []
    for _ in 0..<5 { all.append(FurnitureController.free(near: CGPoint(x: 700, y: 300), of: all, in: ground, scale: 1, shelf: true)) }
    let xs = all.map(\.x).sorted()
    XCTAssertTrue(all.allSatisfy { $0.y == thing } && zip(xs, xs.dropFirst()).allSatisfy { $1 - $0 >= 150 }, "side by side: \(xs)")
  }

  /// Whatever the size, a toy on the edge of the Dock comes to rest there, and changing the size does not wake it up.
  func testToysComeToRestOnTheEdgeAtEverySize() {
    let ground = CGRect(x: 0, y: 80, width: 1440, height: 790), dt = 1.0 / 60
    for kind in LooseToyKind.allCases where kind != .pearl {
      for scale in [0.2, 0.35, 0.6, 0.9, 1, 1.25, 1.5] {
        var q = LooseToy(kind, at: CGPoint(x: 700, y: 300), height: 0), high = 0.0, line = Shelf.line(ground, Shelf.toy, scale: scale)
        for i in 0..<1500 {
          q.step(dt: dt, ground: ground, scale: scale, line: line)
          if i > 900 { high = max(high, q.height) }
          XCTAssertEqual(q.spot.y, line, accuracy: kind == .mousie ? 8 * scale : 0.001, "\(kind) at \(scale)")  // its eight is a flat one here
        }
        XCTAssertEqual(high, 0, "\(kind) at \(scale) still jumps")
        line = Shelf.line(ground, Shelf.toy, scale: 0.3)
        for _ in 0..<300 { q.step(dt: dt, ground: ground, scale: 0.3, line: line) }
        XCTAssertEqual(q.height, 0, "\(kind) from \(scale) to 0.3")
      }
    }
  }

  func testAToyBelongsToTheMouthThatHasIt() {
    let ground = CGRect(x: 0, y: 80, width: 1440, height: 790), at = CGPoint(x: 600, y: 300)
    var bone = LooseToy(.bone, at: at)
    XCTAssertTrue(bone.take(by: 2, at: at, scale: 1) && bone.take(by: 2, at: CGPoint(x: 610, y: 300), scale: 1))
    XCTAssertFalse(bone.take(by: 0, at: at, scale: 1), "somebody else has it")
    bone.drop(by: 0, CGVector(dx: 300, dy: 0), up: 200)
    bone.bury(by: 0, at: at)
    XCTAssertEqual(bone.hold, .mouth(2))
    bone.bury(by: 2, at: CGPoint(x: 640, y: 290))
    XCTAssertTrue(bone.hold == .buried && bone.isResting && !bone.take(by: 2, at: at, scale: 1))
    bone.digUp(scale: 1)
    XCTAssertTrue(bone.hold == .free && bone.isInTheAir && bone.spot == CGPoint(x: 640, y: 290))
    XCTAssertTrue(bone.take(by: 2, at: at, scale: 1))
    for _ in 0..<40 { bone.step(dt: 1.0 / 60, ground: ground, scale: 1) }
    XCTAssertEqual(bone.hold, .free, "whoever had it has been sent home")
    // the hand is stronger than a mouth
    XCTAssertTrue(bone.take(by: 1, at: at, scale: 1))
    bone.carry(to: at, ground: ground, scale: 1)
    XCTAssertFalse(bone.take(by: 1, at: at, scale: 1))
  }

  func testAConeFallsOverAndStandsUpAgain() {
    var row = ConeRow()
    row.topple(2, CGVector(dx: -300, dy: 40))
    row.topple(9, CGVector(dx: 1, dy: 0))
    for _ in 0..<60 { row.step(dt: 1.0 / 60) }
    XCTAssertTrue(row.cones[2].tilt > 0.9 && row.cones[2].way == -1 && row.cones[2].slid.dx < -30 && row.cones[2].slid.dx > -90, "\(row.cones[2])")
    XCTAssertTrue(row.cones[0].isResting && row.cones[1].isResting && row.cones[3].isResting)
    for _ in 0..<(20 * 60) { row.step(dt: 1.0 / 60) }
    XCTAssertTrue(row.isResting)
    XCTAssertEqual((0..<ConeRow.count).map { ConeRow.place($0, of: CGPoint(x: 700, y: 300), scale: 1).x }, [475, 625, 775, 925])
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
    var leaf = DriftingLeaf(id: 3, kind: 1, spot: CGPoint(x: 500, y: 300), height: 120), falling = 0
    while !leaf.isLying && falling < 3600 {
      leaf.step(dt: dt, ground: ground, scale: 1)
      falling += 1
    }
    XCTAssertTrue(falling > 60 && falling < 400, "takes \(falling) frames")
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
    let there = CGPoint(x: 700, y: 400), wishes: [([Double], WindTouch)] = [
      ([-3, 1, 100700, 99600], .carry(1, there)), ([-4, 90, 30, 250], .drop(CGVector(dx: 90, dy: -30), 250)), ([-5, 1, 100700, 99600], .bury(1, there)),
      ([-6, 1, 0, 0], .digUp(1)), ([-7, 3, 90, 30], .topple(3, CGVector(dx: 90, dy: -30))), ([-9, 6, 100700, 99600], .burst(6, there)), ([-8, 1, 1, 1], .none),
    ]
    for (raw, touch) in wishes { XCTAssertEqual(try XCTUnwrap(RoamFrame(answer(raw))).touch, touch) }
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
