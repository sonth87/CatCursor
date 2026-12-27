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
