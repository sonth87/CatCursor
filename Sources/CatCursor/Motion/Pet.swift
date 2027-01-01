import AppKit
import WebKit

extension WKWebViewConfiguration {
  private static let nothingKept = WKWebsiteDataStore.nonPersistent()
  /// For a page that only draws and stores nothing. With the usual store WebKit keeps a book of visits for it, on the disk, all
  /// the time: 7 % of a core.
  static var drawing: WKWebViewConfiguration {
    let configuration = WKWebViewConfiguration()
    configuration.websiteDataStore = nothingKept
    return configuration
  }
}

/// What there is for all of the animals at one moment.
struct RoamScene {
  var pointer = CGPoint.zero
  var buttons = 0
  var time = 0.0
  var scale = 1.0
  var opacity = 1.0
  /// They mind the pointer when it is near. They cannot be picked up then: every click goes to what is below them.
  var near = false
  /// Clicks go through them, and through all of their things, to whatever is below.
  var through = false
  /// They keep to the edge of the Dock.
  var shelf = false
  /// The button that has just gone down, as for `paint`, and something that makes all of them react.
  var hit = 0
  var action = ""
  /// The ball, the furniture and what is on the wind, ready for the page.
  var things = ""
  var naps = true
  var toy = CatIdleToy.none
  /// Whether anybody is to be seen at all, and the part of the screen that may be walked on. The answer of the page comes a little later.
  var shown: @MainActor () -> Bool = { true }
  var ground: @MainActor (CGPoint) -> CGRect = { _ in .zero }
}

/// One animal that goes its own way: a window just around it, the page that draws it and decides for it, and the hand that picks it up.
@MainActor
final class RoamingPet: NSObject, WKNavigationDelegate {
  static let side: CGFloat = 480
  static let draggingLevel = NSWindow.Level(rawValue: Int(CGWindowLevelForKey(.draggingWindow)) + 1)

  /// 0 is the one that follows the pointer at other times; the page tells the others apart by it.
  let number: Int
  let panel: NSPanel
  let web: WKWebView
  let trail: PowerTrailOverlayController
  var style: CatStyle { didSet { if style != oldValue { styleDirty = true } } }
  private(set) var frame = RoamFrame()
  var ready = false, busy = false
  var lastPaint = 0.0
  var styleDirty = true, configDirty = true

  private let grabber = GrabView(frame: NSRect(x: 0, y: 0, width: RoamingPet.side, height: RoamingPet.side))
  private var drag = DragGestureState()
  private var pressing = false, patted = false
  private var hit = 0, action = "", ticks = 0, lastState = ""
  private var pointer = CGPoint.zero
  private var mayBeHeld = false

  var play: ((CatSoundEffect) -> Void)?
  /// The small sounds beside its calls.
  var murmur: ((CatSoundEffect) -> Void)?
  var onKick: ((CGVector) -> Void)?
  var onTouch: ((WindTouch) -> Void)?
  var onFail: ((Error?) -> Void)?
  /// A right click sends it home, if there is anybody to hear it.
  var onDismiss: (() -> Void)?

  init(number: Int, style: CatStyle, panel: NSPanel, web: WKWebView, trail: PowerTrailOverlayController) {
    self.number = number
    self.style = style
    self.panel = panel
    self.web = web
    self.trail = trail
    super.init()
    panel.isOpaque = false
    panel.backgroundColor = .clear
    panel.hasShadow = false
    panel.ignoresMouseEvents = true
    panel.hidesOnDeactivate = false
    panel.isReleasedWhenClosed = false
    panel.level = .statusBar
    panel.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary, .ignoresCycle, .stationary]
    panel.animationBehavior = .none
    web.setValue(false, forKey: "drawsBackground")
    web.underPageBackgroundColor = .clear
    panel.contentView = web
    grabber.autoresizingMask = [.width, .height]
    grabber.onPress = { [weak self] in
      guard let self, self.mayBeHeld else { return }
      self.drag = DragGestureState()
      self.pressing = true
    }
    grabber.onRelease = { [weak self] in self?.letGo() }
    grabber.onDismiss = { [weak self] in self?.onDismiss?() }
    web.addSubview(grabber)
  }

  /// One more, with a window and a page of its own.
  convenience init?(number: Int, style: CatStyle) {
    guard let url = Bundle.main.url(forResource: "overlay", withExtension: "html") else { return nil }
    let rect = NSRect(x: 0, y: 0, width: Self.side, height: Self.side)
    self.init(
      number: number, style: style,
      panel: NSPanel(contentRect: rect, styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false),
      web: WKWebView(frame: rect, configuration: .drawing), trail: PowerTrailOverlayController())
    web.navigationDelegate = self
    web.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
  }

  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) { restart() }

  func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
    ready = false
    hide()
    webView.reload()
  }

  /// The page is new and knows nothing yet.
  func restart() {
    ready = true
    busy = false
    frame = RoamFrame()
    styleDirty = true
    configDirty = true
  }

  /// It forgets where it was: the next frame sets it down anew.
  func reset() { frame = RoamFrame() }

  var isHeld: Bool { pressing && drag.dragging }

  func hide() {
    drag = DragGestureState()
    pressing = false
    patted = false
    hit = 0
    action = ""
    panel.ignoresMouseEvents = true
    trail.hide()
    if panel.isVisible { panel.orderOut(nil) }
    panel.level = .statusBar
  }

  /// For good.
  func leave() {
    ready = false
    hide()
    web.navigationDelegate = nil
    web.stopLoading()
    panel.contentView = nil
  }

  /// What the page has to hear before the next frame, if the look or the settings have changed.
  func pendingSetup(naps: Bool, toy: CatIdleToy) -> String {
    var js = ""
    if styleDirty {
      styleDirty = false
      js += "setStyle(\(style.toJSONString()));"
    }
    if configDirty {
      configDirty = false
      js += "setConfig({allowNaps:\(naps),idleToy:'\(toy.rawValue)'});"
    }
    return js
  }

  /// One tick. `inFront`: no other animal lies over it where the pointer is. `others`: what the pages of the others have told.
  func update(_ scene: RoamScene, inFront: Bool, others: [String], temper: CatTemper? = nil) {
    guard ready else { return }
    pointer = scene.pointer
    mayBeHeld = !scene.near && !scene.through
    panel.alphaValue = CGFloat(scene.opacity)
    if scene.buttons & 1 == 0 && drag.origin != nil { letGo() }  // the button may be up before the event arrives
    let held = drag.sample(pointer, down: pressing, at: scene.time)
    let wantedLevel = held ? Self.draggingLevel : NSWindow.Level.statusBar
    if panel.level != wantedLevel { panel.level = wantedLevel }

    if panel.isVisible {
      // in the hand it goes where the pointer goes, without waiting for the page
      if frame.held { place(frame.middle(pointer: pointer)) }
      // Clicks land on the animal itself and nowhere else in its square, and nothing that is being dragged past is kept from its goal
      let open = mayBeHeld && (pressing || (scene.buttons == 0 && !frame.held && inFront))
      if panel.ignoresMouseEvents == open { panel.ignoresMouseEvents = !open }
    }

    if scene.hit != 0 { hit = scene.hit }
    if !scene.action.isEmpty && !held { action = scene.action }
    if busy {
      if scene.time - lastPaint > 0.35 && panel.isVisible { hide() }
      return
    }
    ticks += 1
    guard
      ticks % frame.pace == 0 || held || patted || !action.isEmpty || hit != 0 || styleDirty || configDirty || !panel.isVisible
    else { return }
    busy = true

    let floor = scene.ground(held || frame.state.isEmpty ? pointer : frame.center)
    let p = PageSpace.point(pointer)
    let corner = PageSpace.point(CGPoint(x: floor.minX, y: floor.maxY))
    let far = PageSpace.point(CGPoint(x: floor.maxX, y: floor.minY))
    let touch = held ? 1 : (patted ? 2 : 0)
    let struck = hit
    let script =
      "\(pendingSetup(naps: scene.naps, toy: scene.toy))CatRoam.step(\(p.x),\(p.y),\(touch),\(corner.x),\(corner.y),\(far.x),\(far.y),\(scene.scale),'\(action)',"
      + "{id:\(number),temper:'\(temper?.rawValue ?? "")',near:\(scene.near)\(scene.shelf ? ",shelf:true" : ""),hit:\(hit)\(scene.things),others:[\(others.joined(separator: ","))]})"
    patted = false
    hit = 0
    action = ""
    web.evaluateJavaScript(script) { [weak self] result, error in
      guard let self else { return }
      self.busy = false
      guard self.ready else { return }
      guard error == nil, let next = RoamFrame(result) else {
        self.onFail?(error)
        return
      }
      self.listen(to: next, struck: struck)
      guard scene.shown() else {
        self.hide()
        return
      }
      self.show(next, scale: scene.scale)
    }
  }

  private func listen(to next: RoamFrame, struck: Int) {
    if next.state != lastState {
      switch next.state {
      case "purr360": play?(.purr)
      case "spinFall": play?(.fall)
      case "roll": play?(.roll)
      default: break
      }
      lastState = next.state
    }
    switch next.sound {
    case "meow": play?(.meow)
    case "thud": play?(.tapLeft)
    case "roll": play?(.roll)
    case "tap": play?(struck == 2 ? .tapRight : .tapLeft)
    case "purr": play?(.purr)
    case "": break
    default: if let effect = CatSoundEffect(rawValue: next.sound) { murmur?(effect) }
    }
    if next.kick != .zero { onKick?(next.kick) }
    if next.touch != .none { onTouch?(next.touch) }
  }

  private func show(_ next: RoamFrame, scale: Double) {
    frame = next
    lastPaint = ProcessInfo.processInfo.systemUptime
    let middle = next.middle(pointer: pointer)
    place(middle)
    trail.step(
      at: CGPoint(x: middle.x + next.trail.x, y: middle.y - next.trail.y),
      pawPoint: CGPoint(x: middle.x + next.paw.x, y: middle.y - next.paw.y),
      time: lastPaint, dt: Double(next.pace) / 60, clicked: false, catScale: CGFloat(scale),
      masterAlpha: next.held ? 0 : panel.alphaValue, style: style)
    if !panel.isVisible { panel.orderFrontRegardless() }
  }

  /// The button is up again: a short click was a stroke of the hand, a long one ends the carrying.
  private func letGo() {
    guard pressing else { return }
    pressing = false
    if !drag.dragging { patted = true }
  }

  private func place(_ middle: CGPoint) {
    // a wide pointer gap leaves the window of the one that followed larger than an animal of its own needs
    if panel.frame.width != Self.side { panel.setContentSize(NSSize(width: Self.side, height: Self.side)) }
    panel.setFrameOrigin(NSPoint(x: middle.x - Self.side / 2, y: middle.y - Self.side / 2))
  }
}
