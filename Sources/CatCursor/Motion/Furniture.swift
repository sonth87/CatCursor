import AppKit

/// What there can be on the desktop for an animal that goes its own way.
enum CatFurniture: String, CaseIterable, Identifiable, Codable {
  case house, carton, bowls, post, butterfly, leaves
  var id: String { rawValue }

  /// What the picker shows. The post is out of it until it has been drawn anew; one that already stands on a desktop stays.
  static let offered: [CatFurniture] = [.house, .carton, .bowls, .butterfly, .leaves]
  /// What stands on the floor and can be put elsewhere. The others come and go by themselves, see WindController.
  static let standing: [CatFurniture] = [.house, .carton, .bowls, .post]
  var note: String { CatLang.tr(Self.standing.contains(self) ? "furniture.note" : "furniture.wind") }

  func label(for species: CatSpecies) -> String { CatLang.tr("menu.\(rawValue)", for: species) }

  /// Who knows what to do with it, see `roomy`, `boxed`, `fed`, `clawed`, `hawk` and `romp` in roam.js.
  func suits(_ species: CatSpecies) -> Bool {
    switch self {
    case .house: species != .asiandragon && ![.vehicle, .snake, .bird, .crab, .octopus].contains(species.family)
    case .carton, .bowls, .post, .butterfly, .leaves: species.family == .cat
    }
  }

  /// Where it stands at first: from the lower right corner of the screen, at normal size.
  var corner: CGPoint {
    switch self {
    case .house: CGPoint(x: 112, y: 44)
    case .carton: CGPoint(x: 300, y: 44)
    case .bowls: CGPoint(x: 480, y: 44)
    case .post: CGPoint(x: 620, y: 44)
    case .butterfly, .leaves: .zero
    }
  }
}

/// One piece of furniture: drag it where you like it, right-click to put it away.
@MainActor
final class FurnitureController {
  /// A drawing of it and the point in it, from the upper left, that touches the floor.
  struct Picture {
    var image: NSImage
    var foot: CGPoint

    /// What `renderHome` of the page answers.
    init?(_ raw: Any?) {
      guard let a = raw as? [Any], a.count == 5, let url = a[0] as? String, let comma = url.firstIndex(of: ","),
        let data = Data(base64Encoded: String(url[url.index(after: comma)...])), let image = NSImage(data: data)
      else { return nil }
      let n = a.dropFirst().map { ($0 as? NSNumber)?.doubleValue ?? 0 }
      guard n.allSatisfy(\.isFinite), n[0] > 0, n[1] > 0 else { return nil }
      image.size = NSSize(width: n[0], height: n[1])
      self.image = image
      foot = CGPoint(x: n[2], y: n[3])
    }
  }

  let kind: CatFurniture
  let panel: NSPanel
  private let view = FurnitureView(frame: .zero)
  private let defaults: UserDefaults
  private var picture: Picture?
  private var drawn = "", wanted = ""
  private var home: CGPoint?  // where the user has put it, whatever screens there are at the moment
  private var grip: CGPoint?
  /// The point on the floor it stands on, on the screen.
  private(set) var foot = CGPoint.zero
  var onDismiss: (() -> Void)?
  /// Asks the page for a drawing.
  var render: ((_ script: String, _ done: @escaping @MainActor (Any?) -> Void) -> Void)?

  var isPresent: Bool { panel.isVisible }
  private var key: String { "cat.\(kind.rawValue).place" }

  init(_ kind: CatFurniture, defaults: UserDefaults = .standard) {
    self.kind = kind
    self.defaults = defaults
    panel = NSPanel(
      contentRect: NSRect(x: 0, y: 0, width: 64, height: 64), styleMask: [.borderless, .nonactivatingPanel],
      backing: .buffered, defer: false)
    panel.isOpaque = false
    panel.backgroundColor = .clear  // a click beside the drawing goes through: never set ignoresMouseEvents, that would end it
    panel.hasShadow = false
    panel.hidesOnDeactivate = false
    panel.isReleasedWhenClosed = false
    panel.level = .statusBar
    panel.collectionBehavior = [.canJoinAllSpaces, .stationary, .fullScreenAuxiliary, .ignoresCycle]
    panel.animationBehavior = .none
    panel.contentView = view
    if let saved = defaults.string(forKey: key) {
      let p = NSPointFromString(saved)
      if p != .zero && p.x.isFinite && p.y.isFinite { home = p }
    }
    view.onGrab = { [weak self] in
      guard let self else { return }
      let mouse = NSEvent.mouseLocation
      self.grip = CGPoint(x: self.foot.x - mouse.x, y: self.foot.y - mouse.y)
    }
    view.onDrag = { [weak self] in self?.drag(to: NSEvent.mouseLocation) }
    view.onDrop = { [weak self] in self?.drop() }
    view.onDismiss = { [weak self] in self?.onDismiss?() }
  }

  /// Keeps it drawn at this size and in this colour, and on a screen.
  func show(scale: Double, accentHex: String, ground: (CGPoint) -> CGRect) {
    let look = "'\(kind.rawValue)',\(scale),'#\(accentHex)'"
    if look != drawn && wanted.isEmpty {
      wanted = look
      render?("renderHome(\(look))") { [weak self] raw in
        guard let self else { return }
        let look = self.wanted
        self.wanted = ""
        self.drawn = look  // also if it failed: there is no use in asking sixty times a second
        guard let picture = Picture(raw) else {
          NSLog("No drawing of the %@", self.kind.rawValue)
          return
        }
        self.picture = picture
        self.view.image = picture.image
        self.panel.setContentSize(picture.image.size)
        self.settle()
      }
    }
    guard picture != nil else { return }
    if grip == nil {
      let main = NSScreen.main?.visibleFrame ?? CGRect(x: 0, y: 0, width: 1280, height: 800)
      let p = home ?? CGPoint(x: main.maxX - kind.corner.x * scale, y: main.minY + kind.corner.y * scale)
      let to = Self.inside(ground(p), p, scale: scale)
      if to != foot {
        foot = to
        settle()
      }
    }
    if !panel.isVisible { panel.orderFrontRegardless() }
  }

  func hide() {
    grip = nil
    if panel.isVisible { panel.orderOut(nil) }
  }

  /// Back to its corner.
  func forget() {
    home = nil
    defaults.removeObject(forKey: key)
  }

  func drag(to mouse: CGPoint) {
    guard let grip else { return }
    foot = CGPoint(x: mouse.x + grip.x, y: mouse.y + grip.y)
    settle()
  }

  func drop() {
    guard grip != nil else { return }
    grip = nil
    home = foot
    defaults.set(NSStringFromPoint(foot), forKey: key)
  }

  /// All of it stays on the screen, with a little floor in front for the animal.
  static func inside(_ ground: CGRect, _ p: CGPoint, scale: Double) -> CGPoint {
    let side = 60 * scale
    return CGPoint(
      x: min(max(p.x, ground.minX + side), max(ground.minX + side, ground.maxX - side)),
      y: min(max(p.y, ground.minY + 28 * scale), max(ground.minY + 28 * scale, ground.maxY - 110 * scale)))
  }

  private func settle() {
    guard let picture else { return }
    panel.setFrameOrigin(NSPoint(x: foot.x - picture.foot.x, y: foot.y - (picture.image.size.height - picture.foot.y)))
  }
}

private final class FurnitureView: NSView {
  var image: NSImage? { didSet { needsDisplay = true } }
  var onGrab: (() -> Void)?
  var onDrag: (() -> Void)?
  var onDrop: (() -> Void)?
  var onDismiss: (() -> Void)?

  override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
  override func mouseDown(with event: NSEvent) {
    // control and a click is a right click on a Mac
    if event.modifierFlags.contains(.control) { onDismiss?() } else { onGrab?() }
  }
  override func mouseDragged(with event: NSEvent) { onDrag?() }
  override func mouseUp(with event: NSEvent) { onDrop?() }
  override func rightMouseDown(with event: NSEvent) { onDismiss?() }
  override func draw(_ dirtyRect: NSRect) { image?.draw(in: bounds) }
}
