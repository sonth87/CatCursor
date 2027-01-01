import AppKit
import Carbon.HIToolbox
import Darwin
import SwiftUI
import WebKit

/// Enables global cursor hiding from a background menu-bar (`LSUIElement` / `.accessory`) app on macOS.
@MainActor
enum CGSBackgroundCursor {
  private typealias MainConnFn = @convention(c) () -> Int32
  private typealias SetPropFn = @convention(c) (Int32, Int32, CFString, CFTypeRef) -> CGError
  private typealias IsVisFn = @convention(c) () -> Int32

  private static let mainConnSymbol: UnsafeMutableRawPointer? = {
    let rtldDefault = UnsafeMutableRawPointer(bitPattern: -2)
    return dlsym(rtldDefault, "CGSMainConnectionID")
      ?? dlsym(rtldDefault, "_CGSDefaultConnection")
  }()

  private static let setPropSymbol: UnsafeMutableRawPointer? = {
    dlsym(UnsafeMutableRawPointer(bitPattern: -2), "CGSSetConnectionProperty")
  }()

  private static let isVisSymbol: UnsafeMutableRawPointer? = {
    dlsym(UnsafeMutableRawPointer(bitPattern: -2), "CGCursorIsVisible")
  }()

  @discardableResult
  static func setAllowed(_ allowed: Bool) -> Bool {
    guard let mainSym = mainConnSymbol, let propSym = setPropSymbol else { return false }
    let mainConnFn = unsafeBitCast(mainSym, to: MainConnFn.self)
    let setPropFn = unsafeBitCast(propSym, to: SetPropFn.self)
    let cid = mainConnFn()
    guard cid > 0 else { return false }
    let val: CFTypeRef = allowed ? kCFBooleanTrue : kCFBooleanFalse
    return setPropFn(cid, cid, "SetsCursorInBackground" as CFString, val) == .success
  }

  static var isSystemCursorVisible: Bool {
    guard let visSym = isVisSymbol else { return false }
    let isVisFn = unsafeBitCast(visSym, to: IsVisFn.self)
    return isVisFn() != 0
  }
}

@MainActor
final class CatAgent: NSObject, NSApplicationDelegate, WKNavigationDelegate, NSWindowDelegate {
  let model = CatSharedModel.instance
  let panel = NSPanel(
    contentRect: NSRect(x: 0, y: 0, width: 480, height: 480),
    styleMask: [.borderless, .nonactivatingPanel], backing: .buffered, defer: false)
  let web = WKWebView(frame: NSRect(x: 0, y: 0, width: 480, height: 480), configuration: .drawing)
  private let thumbWeb = WKWebView(frame: NSRect(x: 0, y: 0, width: 160, height: 160), configuration: .drawing)
  private var thumbReady = false
  private var thumbQueue: [(CatStyle, Int, CatPicture, @MainActor (NSImage?) -> Void)] = []

  let status = NSStatusBar.system.statusItem(withLength: NSStatusItem.variableLength)
  let draggingLevel = RoamingPet.draggingLevel
  lazy var clickDot = ClickDotOverlayController(
    level: NSWindow.Level(rawValue: draggingLevel.rawValue + 1))
  lazy var clicks = ClickEffectController(above: draggingLevel)
  let powerTrail = PowerTrailOverlayController()
  let yarnBall = ScreenYarnBallController()
  let furniture = CatFurniture.standing.map { FurnitureController($0) }
  let wind = WindController()
  let toys = LooseToysController()

  var follower = CatFollower()
  /// Whether roam.js leads it: it then goes where it likes, though it may well take an interest in the pointer.
  var roaming: Bool { model.manner != .follow }
  /// An animal that goes its own way does not stand in for the pointer, but a pointer from a pack does.
  var wantsHiddenCursor: Bool {
    UserDefaults.standard.bool(forKey: CatPrefs.hideCursor) && (!roaming || model.pointerStyle != .none && PointerPacks.pack(model.pointerPack) != nil)
  }
  private var hideDepth = 0
  private var lastCursorCheckTime = 0.0
  private var backgroundCursorEnabled = false
  private var termSignalSource: DispatchSourceSignal?
  private var intSignalSource: DispatchSourceSignal?
  var timer: Timer?
  var ready = false, hiding = false, busy = false, menuOpen = false
  var lastPaint = 0.0, buttons = 0, hit = 0
  var now: Double { ProcessInfo.processInfo.systemUptime }

  var settingsWindow: NSWindow?
  private lazy var appMenu = AppMenu(model: model)
  var popoverPanel: CatMenuPopoverPanel?
  var scrollTokens: [Any] = []
  var scrollX = 0.0, scrollY = 0.0
  var drag = DragGestureState()
  var volume = OutputVolume()
  var action = ""
  private var lastAnimState = ""
  private var catTrailOffset: CGPoint = .zero
  private var catPawOffset: CGPoint = .zero
  /// The page has just found nothing to draw; and for how many ticks it has not been asked since.
  private var atRest = false, restTicks = 0, restSpot: CGPoint = .zero
  private var lastKeyCounter: UInt32 = 0
  private var typingHidden = false
  private var typingFade: CGFloat = 1.0
  private var lastPointerSample: CGPoint = .zero
  private var idleSeconds = 0.0
  /// The animal of this window while it goes its own way, and those that keep it company then.
  lazy var lead = RoamingPet(number: 0, style: model.currentStyle, panel: panel, web: web, trail: powerTrail)
  private(set) var friends: [RoamingPet] = []
  private var friendCount = 0
  var pets: [RoamingPet] { [lead] + friends }
  private var order: [Int] = []  // the windows of the animal and its things, from the back to the front
  private var hotKeyRef: EventHotKeyRef?
  private var hotKeyHandler: EventHandlerRef?

  var settingsVisible: Bool {
    let mouse = NSEvent.mouseLocation
    if popoverPanel?.isVisible == true && popoverPanel?.frame.contains(mouse) == true {
      return true
    }
    guard settingsWindow != nil || popoverPanel != nil else { return false }
    let topWinNum = NSWindow.windowNumber(at: mouse, belowWindowWithWindowNumber: 0)
    if topWinNum > 0,
      topWinNum != yarnBall.windowNumber,
      let win = NSApp.window(withWindowNumber: topWinNum),
      win.isVisible,
      !win.ignoresMouseEvents
    {
      return true
    }
    return false
  }

  func makeMenu() {
    refreshStatusIcon()
    status.button?.toolTip = "Cat Cursor (⌃⌥⌘C)"
    status.button?.target = self
    status.button?.action = #selector(togglePopover)
    status.button?.sendAction(on: [.leftMouseDown, .rightMouseDown])
    buildApplicationMenu()
  }

  func refreshStatusIcon() {
    if model.coloredMenuIcon {
      status.button?.image = CatThumbStore.shared.statusBarIcon(for: model.currentStyle)
    } else {
      status.button?.image = CatThumbStore.menuBarCatFace(
        style: model.currentStyle,
        colored: false)
    }
  }

  @objc func togglePopover() {
    if let existing = popoverPanel {
      existing.close()
      return
    }
    guard let button = status.button else {
      showSettings()
      return
    }
    menuOpen = true
    restoreCursor()

    let view = CatMenuPopoverView(
      model: model,
      isYarnActive: yarnBall.isPresent,
      onThrowYarn: { [weak self] in
        guard let self else { return }
        self.popoverPanel?.close()
        self.toggleYarnBall()
      },
      onCustomize: { [weak self] in
        guard let self else { return }
        self.popoverPanel?.close()
        self.showSettings()
      },
      onAbout: { [weak self] in
        guard let self else { return }
        self.popoverPanel?.close()
        self.showSettings()
        // a sheet needs its window to be there first
        DispatchQueue.main.async { self.model.showAbout = true }
      },
      onQuit: { [weak self] in
        self?.quit()
      }
    )
    let pop = CatMenuPopoverPanel(rootView: view, below: button) { [weak self] in
      guard let self else { return }
      self.popoverPanel = nil
      self.menuOpen = false
      self.status.button?.highlight(false)
    }
    popoverPanel = pop
    pop.makeKeyAndOrderFront(nil)
    DispatchQueue.main.async {
      pop.makeFirstResponder(nil)
      button.highlight(self.popoverPanel != nil)
    }
  }

  func toggleYarnBall() {
    if yarnBall.isPresent {
      yarnBall.remove()
    } else {
      yarnBall.toss(
        from: NSEvent.mouseLocation,
        accentHex: model.look.accentHex,
        onBounceSound: { [weak self] in self?.model.playSound(.yarn) })
    }
  }

  @objc func showSettings() {
    popoverPanel?.close()
    if settingsWindow == nil {
      let win = NSWindow(
        contentRect: NSRect(x: 0, y: 0, width: 1000, height: 780),
        styleMask: [.titled, .closable, .miniaturizable, .resizable, .fullSizeContentView],
        backing: .buffered,
        defer: false)
      win.title = "Cat Cursor"
      win.titlebarAppearsTransparent = true
      win.titleVisibility = .hidden
      win.backgroundColor = NSColor(catHex: model.look.pageHex)
      win.isReleasedWhenClosed = false
      win.delegate = self
      win.contentView = NSHostingView(rootView: CatSettings(model: model))
      win.center()
      settingsWindow = win
    }
    if !roaming { stop() }
    NSApp.setActivationPolicy(.regular)
    NSApp.activate(ignoringOtherApps: true)
    settingsWindow?.makeKeyAndOrderFront(nil)
  }

  func windowWillClose(_ notification: Notification) {
    guard (notification.object as? NSWindow) === settingsWindow else { return }
    model.showAbout = false
    settingsWindow?.contentView = nil
    settingsWindow = nil
    NSApp.setActivationPolicy(.accessory)
    if !roaming { stop() }
  }

  @objc func launched() {
    if active && !roaming && !drag.dragging && model.reactLaunch {
      action = "loading"
    }
  }

  func receiveScroll(_ event: NSEvent) {
    guard active && !drag.dragging && !event.modifierFlags.contains(.control) else { return }
    let k = event.hasPreciseScrollingDeltas ? 1.0 : 16.0
    scrollX += event.scrollingDeltaX * k
    scrollY += event.scrollingDeltaY * k
  }

  func applicationDidFinishLaunching(_ notification: Notification) {
    installTerminationSignalHandlers()
    lastKeyCounter = CGEventSource.counterForEventType(.combinedSessionState, eventType: .keyDown)

    model.openAtLoginAtFirst()
    model.onStateChange = { [weak self] in
      guard let self else { return }
      if !self.model.enabled {
        self.yarnBall.remove()
        self.stop()
      }
    }
    model.onStyleChange = { [weak self] in
      guard let self else { return }
      self.lead.style = self.model.currentStyle
      self.refreshStatusIcon()
    }
    model.onConfigChange = { [weak self] in
      guard let self else { return }
      for pet in self.pets { pet.configDirty = true }
      self.lastCursorCheckTime = 0
      self.syncCursor()
    }
    model.onMannerChange = { [weak self] in
      guard let self else { return }
      self.stop()
      self.lead.reset()
      if !self.roaming { self.web.evaluateJavaScript("CatRoam.end()") }
    }
    model.onLookChange = { [weak self] in
      guard let self else { return }
      self.settingsWindow?.backgroundColor = NSColor(catHex: self.model.look.pageHex)
      self.yarnBall.updateAccent(self.model.look.accentHex)
    }
    model.onLanguageChange = { [weak self] in
      self?.buildApplicationMenu()
    }

    CatThumbStore.shared.renderer = { [weak self] style, px, picture, completion in
      self?.enqueueThumbnailRender(style: style, px: px, picture: picture, completion: completion)
    }
    CatThumbStore.shared.onHeadIconReady = { [weak self] renderedStyle, img in
      guard let self, self.model.coloredMenuIcon else { return }
      if renderedStyle.visualCacheKey == self.model.currentStyle.visualCacheKey {
        self.status.button?.image = img
      }
    }

    makeMenu()
    registerGlobalHotKey()

    if CommandLine.arguments.contains("--settings") {
      showSettings()
    }
    if let token = NSEvent.addGlobalMonitorForEvents(
      matching: .scrollWheel, handler: { [weak self] e in self?.receiveScroll(e) })
    {
      scrollTokens.append(token)
    }
    if let token = NSEvent.addLocalMonitorForEvents(
      matching: .scrollWheel,
      handler: { [weak self] e in
        self?.receiveScroll(e)
        return e
      })
    {
      scrollTokens.append(token)
    }
    NSWorkspace.shared.notificationCenter.addObserver(
      self, selector: #selector(launched), name: NSWorkspace.didLaunchApplicationNotification,
      object: nil)

    welcome(lead)
    lead.onFail = { [weak self] error in self?.animationFailed(error) }
    let draw: WindController.Render = { [weak self] script, done in
      guard let self, self.thumbReady else { return done(nil) }
      self.thumbWeb.evaluateJavaScript(script) { result, _ in done(result) }
    }
    wind.render = draw
    toys.render = draw
    toys.onDismiss = { [weak self] in self?.model.furniture.remove($0) }
    toys.onThrow = { [weak self] in self?.model.playSound(.yarn) }
    for piece in furniture {
      piece.render = draw
      piece.onDismiss = { [weak self, weak piece] in
        guard let piece else { return }
        self?.model.furniture.remove(piece.kind)
      }
    }

    NSWorkspace.shared.notificationCenter.addObserver(
      self, selector: #selector(switched), name: NSWorkspace.didActivateApplicationNotification,
      object: nil)

    web.navigationDelegate = self
    thumbWeb.navigationDelegate = self
    thumbWeb.setValue(false, forKey: "drawsBackground")

    guard let url = Bundle.main.url(forResource: "overlay", withExtension: "html") else {
      NSLog("Missing animation resources")
      return
    }
    web.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
    thumbWeb.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())

    NSWorkspace.shared.notificationCenter.addObserver(
      self, selector: #selector(sleeping), name: NSWorkspace.willSleepNotification, object: nil)
    NSWorkspace.shared.notificationCenter.addObserver(
      self, selector: #selector(sleeping), name: NSWorkspace.sessionDidResignActiveNotification,
      object: nil)
    NSWorkspace.shared.notificationCenter.addObserver(
      self, selector: #selector(waking), name: NSWorkspace.didWakeNotification, object: nil)
    NSWorkspace.shared.notificationCenter.addObserver(
      self, selector: #selector(waking), name: NSWorkspace.sessionDidBecomeActiveNotification,
      object: nil)
  }

  func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
    showSettings()
    return true
  }

  var asleep = false

  @objc func switched() {
    guard active && panel.isVisible else { return }
    restoreCursor()
    syncCursor()
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.08) { [weak self] in
      guard let self, self.active, self.panel.isVisible else { return }
      self.lastCursorCheckTime = 0
      self.syncCursor()
    }
  }

  @objc func sleeping() {
    asleep = true
    stop()
  }

  @objc func waking() {
    asleep = false
    stop()
  }

  func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
    if webView === thumbWeb {
      thumbReady = true
      drainThumbnailQueue()
      CatThumbStore.shared.warmUp(styles: model.allDisplayStyles)
      refreshStatusIcon()
      return
    }
    ready = true
    lead.restart()
    stop()
    timer?.invalidate()
    let t = Timer(
      timeInterval: 1 / 60.0, target: self, selector: #selector(tick), userInfo: nil, repeats: true)
    RunLoop.main.add(t, forMode: .common)
    timer = t
  }

  func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
    if webView === thumbWeb {
      thumbReady = false
      webView.reload()
      return
    }
    ready = false
    lead.ready = false
    stop()
    webView.reload()
  }

  @objc func quit() {
    yarnBall.remove()
    popoverPanel?.close()
    stop()
    NSApp.terminate(nil)
  }

  func applicationWillTerminate(_ n: Notification) {
    yarnBall.remove()
    stop()
  }

  func stop() {
    drag = DragGestureState()
    for pet in pets { pet.hide() }
    hit = 0
    scrollX = 0
    scrollY = 0
    typingHidden = false
    typingFade = 1.0
    clickDot.hide()
    restoreCursor()
    follower = CatFollower()
  }

  func restoreCursor() {
    lastCursorCheckTime = 0
    guard hiding || hideDepth > 0 || backgroundCursorEnabled else { return }
    while hideDepth > 0 {
      _ = CGDisplayShowCursor(CGMainDisplayID())
      hideDepth -= 1
    }
    if backgroundCursorEnabled {
      _ = CGSBackgroundCursor.setAllowed(false)
      backgroundCursorEnabled = false
    }
    hiding = false
  }

  func syncCursor() {
    guard wantsHiddenCursor && panel.isVisible && !typingHidden && active else {
      restoreCursor()
      return
    }
    let t = now
    if !hiding {
      guard t - lastCursorCheckTime >= 0.04 else { return }
      lastCursorCheckTime = t
      backgroundCursorEnabled = CGSBackgroundCursor.setAllowed(true)
      if CGDisplayHideCursor(CGMainDisplayID()) == .success {
        hideDepth += 1
        hiding = true
      } else {
        NSLog("The system declined to hide the cursor.")
      }
    } else if t - lastCursorCheckTime >= 0.25 {
      lastCursorCheckTime = t
      if CGSBackgroundCursor.isSystemCursorVisible {
        backgroundCursorEnabled = CGSBackgroundCursor.setAllowed(true)
        while hideDepth > 0 {
          _ = CGDisplayShowCursor(CGMainDisplayID())
          hideDepth -= 1
        }
        if CGDisplayHideCursor(CGMainDisplayID()) == .success {
          hideDepth = 1
          hiding = true
        } else {
          hiding = false
        }
      }
    }
  }

  private func installTerminationSignalHandlers() {
    signal(SIGTERM, SIG_IGN)
    let term = DispatchSource.makeSignalSource(signal: SIGTERM, queue: .main)
    term.setEventHandler { [weak self] in
      self?.restoreCursor()
      exit(0)
    }
    term.resume()
    termSignalSource = term

    signal(SIGINT, SIG_IGN)
    let intr = DispatchSource.makeSignalSource(signal: SIGINT, queue: .main)
    intr.setEventHandler { [weak self] in
      self?.restoreCursor()
      exit(0)
    }
    intr.resume()
    intSignalSource = intr
  }

  var active: Bool {
    // an animal of its own mind stays about while its owner is busy with a menu
    ready && model.enabled && !asleep && (roaming || (!settingsVisible && !menuOpen))
  }

  @objc func tick() {
    let mouse = NSEvent.mouseLocation
    let pressedButtons = NSEvent.pressedMouseButtons
    yarnBall.step(
      dt: 1.0 / 60.0,
      pointer: mouse,
      leftButtonDown: pressedButtons & 1 != 0,
      onBump: { [weak self] in self?.model.playSound(.yarn) })

    clicks.step(now)
    gather()
    furnish()
    guard active else {
      if hiding || panel.isVisible { stop() }
      return
    }
    if roaming {
      updateRoaming(at: mouse, buttons: pressedButtons, time: now)
    } else {
      updateOverlay(at: mouse, buttons: pressedButtons, time: now)
    }
  }

  /// The house and the post are there as long as somebody might use them.
  func furnish() {
    let shown = active && roaming
    yarnBall.mingle(shown)
    yarnBall.alpha = model.opacity
    yarnBall.through = shown && model.clickThrough
    toys.through = model.clickThrough
    yarnBall.shelf = shown && model.shelf
    toys.shelf = model.shelf
    wind.shelf = model.shelf
    if !shown { order = [] }
    for piece in furniture {
      if shown && thumbReady && model.furniture.contains(piece.kind) {
        piece.through = model.clickThrough
        piece.shelf = model.shelf
        let others = furniture.filter { $0 !== piece && $0.isPresent }.map(\.foot)
        piece.show(scale: catScale, accentHex: model.look.accentHex, alpha: model.opacity, others: others, ground: ground(near:))
      } else {
        piece.hide()
      }
    }
    guard shown && thumbReady else {
      wind.hide()
      return toys.hide()
    }
    let pointer = NSEvent.mouseLocation
    toys.step(
      time: now, scale: catScale, accentHex: model.look.accentHex, alpha: model.opacity, wanted: model.furniture, pointer: pointer,
      buttonDown: NSEvent.pressedMouseButtons & 1 != 0, ground: ground(near:))
    let threats = pets.filter(\.panel.isVisible).map { CGPoint(x: $0.frame.center.x, y: $0.frame.front) } + [CGPoint(x: pointer.x, y: pointer.y - 12)]
    wind.step(
      time: now, scale: catScale, butterfly: model.furniture.contains(.butterfly), leaves: model.furniture.contains(.heap),
      alpha: model.opacity, threats: threats, ground: ground(near:))
  }

  var catScale: Double { min(1.5, max(0.2, UserDefaults.standard.double(forKey: CatPrefs.size) / 100)) }

  /// Who stands lower on the screen stands in front. The windows are only touched when that changes.
  private func stack() {
    var all: [(y: Double, window: NSPanel)] = furniture.filter(\.isPresent).map { (Double($0.foot.y) + ($0.kind.isFlat ? 1e5 : 0), $0.panel) }
    if let ball = yarnBall.state, let window = yarnBall.window { all.append((Double(ball.center.y) - 13, window)) }
    all += wind.windows + toys.windows
    for pet in pets where pet.panel.isVisible && pet.panel.level == .statusBar { all.append((pet.frame.front, pet.panel)) }
    all.sort { $0.y > $1.y }
    let numbers = all.map(\.window.windowNumber)
    guard numbers != order else { return }
    order = numbers
    for (below, above) in zip(all, all.dropFirst()) { above.window.order(.above, relativeTo: below.window.windowNumber) }
  }

  private func welcome(_ pet: RoamingPet) {
    pet.play = { [weak self, weak pet] effect in self?.model.playSound(effect, of: pet?.style.species) }
    pet.murmur = { [weak self, weak pet] effect in
      if let species = pet?.style.species { self?.model.playMurmur(effect, of: species) }
    }
    pet.onKick = { [weak self] v in
      self?.yarnBall.kick(v)
      if hypot(v.dx, v.dy) > 200 { self?.model.playSound(.yarn) }
    }
    let number = pet.number
    pet.onTouch = { [weak self] touch in
      guard let self else { return }
      self.wind.hear(touch, ground: self.ground(near:))
      self.toys.hear(touch, from: number)
      if case .topple = touch { self.model.playSound(.tapLeft) }
      if case .use(let i, let on) = touch, CatFurniture.moving.indices.contains(i) { self.furniture.first { $0.kind == CatFurniture.moving[i] }?.use(on) }
    }
  }

  /// As many animals as the model wants. One that trades its look with another stays where it is.
  func gather() {
    let wanted = roaming && model.enabled ? model.friends : []
    var free = friends.filter { pet in !wanted.contains { $0.id == pet.style.id } }
    for style in wanted {
      if let pet = friends.first(where: { $0.style.id == style.id }) {
        pet.style = style
      } else if let pet = free.popLast() {
        pet.style = style
      } else {
        friendCount += 1
        guard let pet = RoamingPet(number: friendCount, style: style) else { return }
        welcome(pet)
        pet.onFail = { [weak self, weak pet] error in
          NSLog("An animal stopped: %@", String(describing: error))
          guard let pet else { return }
          self?.model.pack.removeAll { $0 == pet.style.id }
        }
        pet.onDismiss = { [weak self, weak pet] in
          guard let pet else { return }
          self?.model.pack.removeAll { $0 == pet.style.id }
        }
        friends.append(pet)
      }
    }
    for pet in free {
      pet.leave()
      friends.removeAll { $0 === pet }
    }
  }

  /// The animals go their own way: roam.js decides where, this side moves their windows there and minds the hand that picks them up.
  func updateRoaming(at pointer: CGPoint, buttons b: Int, time: Double) {
    model.syncFromUserDefaultsIfNeeded()
    var scene = RoamScene(
      pointer: pointer, buttons: b, time: time, scale: catScale, opacity: model.opacity, near: model.manner == .near, through: model.clickThrough,
      naps: model.allowNaps, toy: model.idleToy)
    scene.shelf = model.shelf
    scene.shown = { [weak self] in self.map { $0.active && $0.roaming } ?? false }
    scene.ground = { [weak self] in self?.ground(near: $0) ?? .zero }
    let pressed = b & ~buttons & 7
    if scene.near && pressed != 0 { scene.hit = pressed & 4 != 0 ? 3 : (pressed & 2 != 0 ? 2 : 1) }
    buttons = b
    let busyHere = settingsVisible || menuOpen
    if pressed != 0 && !busyHere { playClick(at: pointer, time: time) }
    if wantsHiddenCursor && !busyHere {
      syncCursor()
      showPointer(at: pointer, visible: hiding)
    } else {
      restoreCursor()
      clickDot.hide()
    }
    if model.reactVolume && volume.changed(at: time) && !pets.contains(where: \.isHeld) {
      scene.action = "meow"
      model.playSound(.meow)
    }
    if let ball = yarnBall.state {
      let q = PageSpace.point(ball.center)
      scene.things += ",ball:[\(q.x),\(q.y),\(ball.velocity.dx),\(-ball.velocity.dy),\(ball.held)]"
    }
    for piece in furniture where piece.isPresent { scene.things += piece.words }
    scene.things += wind.words + toys.words
    // nobody is to be seen through a thing it stands behind
    if model.opacity < 0.995 { scene.things += ",covers:[" + furniture.map(\.cover).joined() + toys.cover + yarnBall.cover + "]" }

    let all = pets
    // of two that lie over each other the hand gets the one in front
    let touched = all.filter { $0.panel.isVisible && $0.frame.touches(pointer) }.min { $0.frame.front < $1.frame.front }
    for pet in all {
      let others = all.filter { $0 !== pet && $0.panel.isVisible && !$0.frame.card.isEmpty }.map(\.frame.card)
      pet.update(scene, inFront: pet === touched, others: others, temper: model.tempers[pet.style.id])
    }
    stack()
  }

  /// The screen a point is on, or the nearest one, without the menu bar and the Dock.
  private func ground(near p: CGPoint) -> CGRect {
    func away(_ r: CGRect) -> CGFloat {
      hypot(max(r.minX - p.x, 0, p.x - r.maxX), max(r.minY - p.y, 0, p.y - r.maxY))
    }
    return NSScreen.screens.min { away($0.frame) < away($1.frame) }?.visibleFrame ?? CGRect(x: 0, y: 0, width: 1280, height: 800)
  }

  private func animationFailed(_ error: Error?) {
    stop()
    ready = false
    status.button?.toolTip = String(localized: "Animation stopped. Reopen Cat Cursor.")
    NSLog("%@", String(describing: error))
  }

  private func playClick(at pointer: CGPoint, time: Double) {
    clicks.click(model.clickEffect, at: pointer, hex: model.clickHex, size: model.clickSize, opacity: model.clickOpacity, time: time)
  }

  private func showPointer(at pointer: CGPoint, visible: Bool) {
    clickDot.update(
      at: pointer,
      visible: visible,
      style: model.pointerStyle,
      fillHex: model.pointerColor,
      borderHex: model.pointerBorderColor,
      pointerSize: model.pointerSize,
      opacity: model.pointerOpacity,
      pack: PointerPacks.pack(model.pointerPack),
      packColor: model.pointerPackColor,
      packScale: model.pointerPackScale)
  }

  func updateOverlay(at pointer: CGPoint, buttons b: Int, time: Double) {
    model.syncFromUserDefaultsIfNeeded()

    let movedDist = hypot(pointer.x - lastPointerSample.x, pointer.y - lastPointerSample.y)
    lastPointerSample = pointer
    if movedDist > 1.5 {
      idleSeconds = 0
      typingHidden = false
    } else {
      idleSeconds += 1.0 / 60.0
    }

    let keyCounter = CGEventSource.counterForEventType(.combinedSessionState, eventType: .keyDown)
    if keyCounter != lastKeyCounter {
      lastKeyCounter = keyCounter
      if model.hideTyping && idleSeconds > 0.25 && (b & 7 == 0) {
        typingHidden = true
      }
    }
    typingFade += ((typingHidden ? 0.0 : 1.0) - typingFade) * 0.18
    panel.alphaValue = typingFade * CGFloat(model.opacity)

    let wasDragging = panel.level == draggingLevel
    let prefs = UserDefaults.standard
    let gap = CatGap.clamp(prefs.double(forKey: CatPrefs.gap))
    let held = drag.sample(pointer, down: b & 1 != 0, at: time) && gap <= CatGap.near
    if held != wasDragging { panel.level = held ? draggingLevel : .statusBar }
    let p = follower.advance(
      to: pointer, at: time, speed: prefs.double(forKey: CatPrefs.speed), dragging: held)
    let half = CatGap.halfPanel(gap)
    if panel.frame.width != 2 * half {
      panel.setContentSize(NSSize(width: 2 * half, height: 2 * half))
    }
    panel.setFrameOrigin(NSPoint(x: p.x - half, y: p.y - half))
    if panel.isVisible { syncCursor() }

    let pressed = b & ~buttons & 7
    if pressed != 0 {
      hit =
        pressed & 4 != 0
        ? 3 : (pressed & 2 != 0 || NSEvent.modifierFlags.contains(.control) ? 2 : 1)
      if !asleep {
        model.playSound(hit == 2 ? .tapRight : .tapLeft)
      }
    }

    if model.reactVolume && volume.changed(at: now) && !held {
      action = "meow"
      if !asleep { model.playSound(.meow) }
    }
    buttons = b

    if pressed != 0 { playClick(at: pointer, time: time) }
    showPointer(at: pointer, visible: wantsHiddenCursor && !typingHidden && !asleep)

    if busy {
      if now - lastPaint > 0.35 && panel.isVisible { stop() }
      return
    }
    let reset = !panel.isVisible
    busy = true

    let prefixJS = lead.pendingSetup(naps: model.allowNaps, toy: model.idleToy)

    let scale = catScale
    let orange = prefs.bool(forKey: CatPrefs.coat)

    // Anchor trail power strictly to the CAT's rendered hind paws & striking front paws (never the mouse pointer!)
    let catRearWorld = CGPoint(x: p.x + catTrailOffset.x, y: p.y - catTrailOffset.y)
    let catPawWorld = CGPoint(x: p.x + catPawOffset.x, y: p.y - catPawOffset.y)
    powerTrail.step(
      at: catRearWorld,
      pawPoint: catPawWorld,
      time: time,
      dt: 1.0 / 60.0,
      clicked: pressed != 0,
      catScale: CGFloat(scale),
      masterAlpha: asleep ? 0 : panel.alphaValue,
      style: model.currentStyle)
    // Nothing moves, neither here nor there: ask again a little later, and at once when something happens.
    let quiet = atRest && !reset && !held && b == 0 && hit == 0 && scrollX == 0 && scrollY == 0 && action.isEmpty && prefixJS.isEmpty && p == restSpot
    restSpot = p
    restTicks = quiet ? restTicks + 1 : 0
    if restTicks % 3 != 0 {
      busy = false
      return
    }
    var edge = 0
    if let screen = NSScreen.screens.first(where: { $0.frame.contains(p) }) {
      if p.x - screen.frame.minX < 100 * scale { edge = -1 }
      if screen.frame.maxX - p.x < 100 * scale { edge = 1 }
    }
    let script =
      "\(prefixJS)[paint(\(p.x+100000),\(100000-p.y),\(hit),\(reset),\(orange),\(scale),\(gap),\(held),\(scrollX),\(scrollY),'\(action)',\(edge)),globalThis._catTrailX||0,globalThis._catTrailY||0,globalThis._catPawX||0,globalThis._catPawY||0,lens.drawn]"
    hit = 0
    scrollX = 0
    scrollY = 0
    action = ""
    web.evaluateJavaScript(script) { [self] result, error in
      busy = false
      let stateStr: String?
      if let arr = result as? [Any], let st = arr.first as? String {
        stateStr = st
        if arr.count >= 5 {
          let tx = (arr[1] as? NSNumber)?.doubleValue ?? 0
          let ty = (arr[2] as? NSNumber)?.doubleValue ?? 0
          let px2 = (arr[3] as? NSNumber)?.doubleValue ?? 0
          let py2 = (arr[4] as? NSNumber)?.doubleValue ?? 0
          catTrailOffset = CGPoint(x: tx, y: ty)
          catPawOffset = CGPoint(x: px2, y: py2)
          atRest = arr.count > 5 && (arr[5] as? NSNumber)?.boolValue == false
        }
      } else {
        stateStr = result as? String
      }
      guard !roaming else { return }
      guard error == nil, let stateStr else {
        animationFailed(error)
        return
      }
      if stateStr != lastAnimState {
        if !asleep {
          switch stateStr {
          case "purr360": model.playSound(.purr)
          case "spinFall": model.playSound(.fall)
          case "roll": model.playSound(.roll)
          default: break
          }
        }
        lastAnimState = stateStr
      } else if stateStr == "roll" && !asleep {
        model.playSound(.roll)
      }
      guard active else {
        stop()
        return
      }
      lastPaint = now
      if reset {
        panel.orderFrontRegardless()
        syncCursor()
      }
    }
  }

  // MARK: - Offscreen WebKit Thumbnail Generation

  private func enqueueThumbnailRender(
    style: CatStyle, px: Int, picture: CatPicture, completion: @escaping @MainActor (NSImage?) -> Void
  ) {
    thumbQueue.append((style, px, picture, completion))
    drainThumbnailQueue()
  }

  private func drainThumbnailQueue() {
    guard thumbReady, !thumbQueue.isEmpty else { return }
    let batch = thumbQueue
    thumbQueue.removeAll()
    for (style, px, picture, completion) in batch {
      let js: String
      switch picture {
      case .body: js = "renderThumbnail(\(style.toJSONString()), \(px))"
      case .head: js = "renderStatusHeadIcon(\(style.toJSONString()), \(px))"
      case .power(let power): js = "renderPower(\(style.toJSONString()), \(px), '\(power.rawValue)')"
      case .furniture(let kind, let accent): js = "renderHomeIcon(\(px), '\(kind.rawValue)', '#\(accent)')"
      case .toy(let toy): js = "renderToy(\(style.toJSONString()), \(px), '\(toy.rawValue)')"
      }
      thumbWeb.evaluateJavaScript(js) { result, _ in
        var decodedImage: NSImage?
        if let dataURL = result as? String,
          let comma = dataURL.firstIndex(of: ",")
        {
          let base64 = String(dataURL[dataURL.index(after: comma)...])
          if let data = Data(base64Encoded: base64) {
            decodedImage = NSImage(data: data)
          }
        }
        completion(decodedImage)
      }
    }
  }

  // MARK: - Global HotKey (⌃⌥⌘C) & Edit Menu

  private func registerGlobalHotKey() {
    var eventType = EventTypeSpec(
      eventClass: OSType(kEventClassKeyboard),
      eventKind: UInt32(kEventHotKeyPressed))
    let selfPtr = Unmanaged.passUnretained(self).toOpaque()
    InstallEventHandler(
      GetApplicationEventTarget(),
      { _, _, userData in
        guard let userData else { return noErr }
        let agent = Unmanaged<CatAgent>.fromOpaque(userData).takeUnretainedValue()
        Task { @MainActor in
          agent.model.enabled.toggle()
        }
        return noErr
      },
      1, &eventType, selfPtr, &hotKeyHandler)

    let hotKeyID = EventHotKeyID(signature: 0x4341_5443, id: 1)
    RegisterEventHotKey(
      UInt32(kVK_ANSI_C),
      UInt32(controlKey | optionKey | cmdKey),
      hotKeyID,
      GetApplicationEventTarget(),
      0,
      &hotKeyRef)
  }

  private func buildApplicationMenu() {
    appMenu.onCustomize = { [weak self] in self?.showSettings() }
    appMenu.onYarn = { [weak self] in self?.toggleYarnBall() }
    appMenu.onQuit = { [weak self] in self?.quit() }
    appMenu.yarnIsOut = { [weak self] in self?.yarnBall.isPresent ?? false }
    appMenu.install()
  }
}
