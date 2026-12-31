import AppKit

/// The page works in a space that is well above zero and grows downwards; the screen's grows upwards.
enum PageSpace {
  static let far = 100000.0
  static func point(_ p: CGPoint) -> CGPoint { CGPoint(x: p.x + far, y: far - p.y) }
  static func screen(_ p: CGPoint) -> CGPoint { CGPoint(x: p.x - far, y: far - p.y) }
}

/// What roam.js reports after drawing an animal that goes its own way.
struct RoamFrame: Equatable {
  var state = ""
  /// The middle of the panel on the screen; while the animal is held, measured from the pointer instead.
  var center = CGPoint.zero
  var trail = CGPoint.zero
  var paw = CGPoint.zero
  var held = false
  /// Draw only every n-th frame: a sleeping animal hardly moves.
  var pace = 1
  var sound = ""
  /// Hips, chest and head from the middle of the panel, y upwards, and how thick the body is around them.
  var body: [CGPoint] = []
  var girth = 0.0
  /// How far down the floor it is, on the screen: what is lower stands in front.
  var front = 0.0
  /// The speed its paw has given the ball of yarn.
  var kick = CGVector.zero
  /// What it does to a leaf, the butterfly, a toy or a cone.
  var touch = WindTouch.none
  /// What the pages of the other animals should know of it, in the words of roam.js.
  var card = ""

  init() {}

  init?(_ raw: Any?) {
    guard let a = raw as? [Any], a.count == 25, let state = a[0] as? String, let sound = a[9] as? String,
      let card = a[20] as? String
    else {
      return nil
    }
    let n = a.map { ($0 as? NSNumber)?.doubleValue ?? 0 }
    guard n.allSatisfy(\.isFinite) else { return nil }
    self.state = state
    self.sound = sound
    self.card = card
    held = n[7] != 0
    center = held ? CGPoint(x: n[1], y: -n[2]) : PageSpace.screen(CGPoint(x: n[1], y: n[2]))
    trail = CGPoint(x: n[3], y: n[4])
    paw = CGPoint(x: n[5], y: n[6])
    pace = max(1, Int(n[8]))
    body = stride(from: 10, to: 16, by: 2).map { CGPoint(x: n[$0], y: -n[$0 + 1]) }
    girth = n[16]
    front = PageSpace.screen(CGPoint(x: 0, y: n[17])).y
    kick = CGVector(dx: n[18], dy: -n[19])
    switch Int(n[21]) {
    case 1...: touch = .bat(Int(n[21]), CGVector(dx: n[22], dy: -n[23]), n[24])
    case -1: touch = .scare(CGVector(dx: n[22], dy: -n[23]))
    case -2: touch = .tease(PageSpace.screen(CGPoint(x: n[22], y: n[23])), n[24])
    case -3: touch = .carry(Int(n[22]), PageSpace.screen(CGPoint(x: n[23], y: n[24])))
    case -4: touch = .drop(CGVector(dx: n[22], dy: -n[23]), n[24])
    case -5: touch = .bury(Int(n[22]), PageSpace.screen(CGPoint(x: n[23], y: n[24])))
    case -6: touch = .digUp(Int(n[22]))
    case -7: touch = .topple(Int(n[22]), CGVector(dx: n[23], dy: -n[24]))
    case -9: touch = .burst(Int(n[22]), PageSpace.screen(CGPoint(x: n[23], y: n[24])))
    case -11: touch = .use(Int(n[22]), n[23] != 0)
    default: break
    }
  }

  /// Where the panel's middle belongs for this pointer.
  func middle(pointer: CGPoint) -> CGPoint {
    held ? CGPoint(x: pointer.x + center.x, y: pointer.y + center.y) : center
  }

  /// Whether a point on the screen is on the animal itself, not merely in the empty square around it.
  func touches(_ p: CGPoint) -> Bool {
    let q = CGPoint(x: p.x - center.x, y: p.y - center.y)
    return zip(body, body.dropFirst()).contains { a, b in
      let dx = b.x - a.x, dy = b.y - a.y
      let along = max(0, min(1, ((q.x - a.x) * dx + (q.y - a.y) * dy) / max(0.001, dx * dx + dy * dy)))
      return hypot(q.x - a.x - along * dx, q.y - a.y - along * dy) <= girth
    }
  }
}

/// Takes the mouse for the animal. It lies over the drawing and only ever sees a click while the panel lets clicks land.
final class GrabView: NSView {
  var onPress: (() -> Void)?
  var onRelease: (() -> Void)?
  var onDismiss: (() -> Void)?

  override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
  override func mouseDown(with event: NSEvent) { onPress?() }
  override func mouseUp(with event: NSEvent) { onRelease?() }
  override func rightMouseDown(with event: NSEvent) { onDismiss?() }
  // the page underneath has a menu and a scroll of its own, neither of which belongs to an animal
  override func scrollWheel(with event: NSEvent) {}
  override func menu(for event: NSEvent) -> NSMenu? { nil }
}
