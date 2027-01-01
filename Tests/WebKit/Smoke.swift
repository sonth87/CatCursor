import AppKit
// Compiled only for the local app smoke test.
import SwiftUI
import WebKit

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let agent = CatAgent()
app.delegate = agent
@MainActor func findWeb(_ v: NSView) -> WKWebView? {
  if let w = v as? WKWebView { return w }
  for s in v.subviews { if let w = findWeb(s) { return w } }
  return nil
}

func checkInput() {
  var d = DragGestureState()
  precondition(!d.sample(.zero, down: true, at: 0))
  precondition(!d.sample(.zero, down: true, at: 0.15))
  precondition(d.sample(.zero, down: true, at: 0.23))
  precondition(d.sample(CGPoint(x: 5, y: 0), down: true, at: 0.5))
  precondition(!d.sample(.zero, down: false, at: 0.6))
  precondition(!d.sample(.zero, down: true, at: 1))
  precondition(d.sample(CGPoint(x: 20, y: 0), down: true, at: 1.02))
  for hz in [30, 60, 120] {
    for speed in [300.0, 600, 1200, 2400] {
      var f = CatFollower()
      let target = CGPoint(x: 720, y: -960)
      var p = f.advance(to: .zero, at: 0, speed: speed, dragging: false)
      for i in 1...Int(1200 / speed * Double(hz) + 1) {
        let t = Double(i) / Double(hz)
        p = f.advance(to: target, at: t, speed: speed, dragging: false)
        precondition(abs(hypot(p.x, p.y) - min(t * speed, 1200)) < 0.00001)
      }
      precondition(p == target)
      let reverse = f.advance(to: .zero, at: 8, speed: speed, dragging: false)
      precondition(reverse != .zero)
      precondition(f.advance(to: .zero, at: 8.01, speed: speed, dragging: true) == .zero)
      precondition(f.advance(to: target, at: 8.02, speed: speed, dragging: false) != target)
      precondition(
        f.advance(to: target, at: 8.03, speed: CatFollower.instant, dragging: false) == target)
    }
  }
  print("Long hold, drag release and 12 follow-speed trajectories passed")
}

@MainActor func checkModelAndLocalization() {
  let suiteName = "io.github.sonth87.CatCursorModelProbe.\(UUID().uuidString)"
  let defs = UserDefaults(suiteName: suiteName)!
  defer { defs.removePersistentDomain(forName: suiteName) }

  CatLang.setLanguage("en")
  let m = CatModel(defaults: defs)
  precondition(
    CatStyle.builtins.map(\.id).starts(with: [
      "midnight", "marmalade", "siamese", "scottish", "sphynx", "corgi", "husky", "poodle",
      "dachshund", "crab",
    ]))
  // Every animal has a style, every sign of the zodiac an animal, and the gallery shows each style once
  precondition(Set(CatStyle.builtins.map(\.species)) == Set(CatSpecies.allCases))
  precondition(Set(CatStyle.builtins.map(\.species.family)).count == CatSpecies.Family.allCases.count)
  precondition(Set(CatStyle.builtins.map(\.id)).count == CatStyle.builtins.count)
  precondition(CatStyle.zodiac.map(\.id).sorted() == CatStyle.builtins.map(\.id).sorted())
  m.selectedStyleId = "marmalade"
  m.language = "en"  // the names below are the English ones, whatever the system speaks
  precondition(m.currentStyle.isBuiltin && m.currentStyle.displayTitle == "Marmalade")

  // Editing built-in forks "My Marmalade"
  m.editCurrentStyle {
    $0.accessory = .collar
    $0.power = .fire
    $0.powerOpacity = 0.7
  }
  precondition(!m.currentStyle.isBuiltin && m.currentStyle.name == "My Marmalade")
  precondition(m.customStyles.count == 1 && abs(m.currentStyle.powerOpacity - 0.7) < 0.001)

  m.duplicateCurrentStyle()
  precondition(m.customStyles.count == 2)
  m.deleteStyle(m.currentStyle)
  precondition(m.customStyles.count == 1)

  // Verify Default reset buttons and custom Pointer settings
  m.editCurrentStyle { $0.head = 1.3; $0.accessory = .santa }
  m.resetShapeToDefault()
  precondition(abs(m.currentStyle.head - 1.0) < 0.001)
  m.editCurrentStyle { $0.power = .fire }
  m.resetAccessoryToDefault()
  precondition(m.currentStyle.power == .fire)
  m.resetTrailToDefault()
  precondition(m.currentStyle.power == .none)
  precondition(m.currentStyle.accessory == .none)

  m.pointerStyle = .ring
  m.pointerColor = "D8392F"
  m.pointerSize = 22.0
  m.pointerOpacity = 0.72
  precondition(m.pointerStyle == .ring && m.showDot)
  m.resetPointerToDefault()
  precondition(m.pointerStyle == .dot && m.pointerColor == "333333" && abs(m.pointerSize - 11.0) < 0.01)

  m.language = "vi"
  precondition(CatLang.tr("menu.sounds") == "Hiệu ứng âm thanh")
  precondition(CatLang.tr("action.default") == "Mặc định")
  m.language = "en"
  print("Style presets, Default resets, custom Pointer config, and multi-language checks passed")
}

/// Every pointer from Fletch can be drawn, and every click effect plays and ends.
@MainActor func checkPointers() async throws {
  // found in every language, also without the accents
  precondition(PointerPacks.all.count > 100)
  for pack in PointerPacks.all {
    precondition(StudioSearch.words(for: pack).unicodeScalars.contains { (0x4E00...0x9FFF).contains($0.value) }, "\(pack.id) has no words")
  }
  for (query, id) in [("dâu tây", "strawberry"), ("dau tay", "strawberry"), ("草莓", "strawberry"), ("cá mập", "shark"), ("Pizza", "pizza")] {
    let found = StudioSearch.filter(PointerPacks.all, by: query) { StudioSearch.words(for: $0) }.map(\.id)
    precondition(found.contains(id) && found.count < 5, "\(query): \(found)")
  }
  precondition(PointerPacks.all.count > 150 && Set(PointerPacks.all.map(\.id)).count == PointerPacks.all.count)
  for pack in PointerPacks.all {
    for role in PointerRole.allCases {
      guard let s = PointerPacks.sprite(pack, role, density: 1) else { fatalError("\(pack.id) has no \(role)") }
      precondition(s.hotspot.x >= 0 && s.hotspot.x <= s.size.width && s.hotspot.y >= 0 && s.hotspot.y <= s.size.height, pack.id)
    }
  }
  precondition(PointerPacks.all.prefix(3).map(\.id) == ["kitty", "toe-beans", "boop"])
  for own in PointerPacks.all.prefix(3) {
    let kinds = Set(PointerRole.allCases.map { PointerPacks.sprite(own, $0, frame: 0)!.images[0].dataProvider!.data! as Data })
    precondition(kinds.count == PointerRole.allCases.count, "\(own.id) has a picture of its own for everything")
    for role in [PointerRole.arrow, .busy, .wait] { precondition(PointerPacks.frameCount(own, role) > 1) }
  }
  for id in ["kitty", "toe-beans", "boop", "foil", "paws", "neon"] {
    let pack = PointerPacks.pack(id)!, fit = PointerPacks.fit(pack, .arrow, length: 84)!
    let drawn = PointerPacks.sprite(pack, .arrow, scale: fit.scale, frame: 0)!
    precondition(drawn.images[0].width == Int((drawn.size.width * 2).rounded()) && max(drawn.size.width, drawn.size.height) >= 84, id)
    precondition(PointerPacks.tile(pack) != nil)
  }
  for effect in CatClickEffect.allCases where effect != .none {
    func portrait(_ hex: String) -> Data? { ClickEffectArtwork.portrait(effect, hex: hex, side: 56).tiffRepresentation }
    precondition(portrait(ClickEffectArtwork.colorful) != portrait("3E86D0"), effect.rawValue)
  }
  let plain = PointerPacks.pack("dot")!
  func bytes(_ color: String) -> Data? { PointerPacks.sprite(plain, .arrow, color: color)?.images[0].dataProvider?.data as Data? }
  precondition(plain.color != nil && bytes("") != nil && bytes("") != bytes("D8392F"))

  let watcher = SystemPointerWatcher()
  precondition(watcher.role(of: .iBeam) == .text && watcher.role(of: .pointingHand) == .link && watcher.role(of: .arrow) == .arrow)

  let m = agent.model
  m.pointerStyle = .none
  m.pointerPack = "paws"
  precondition(m.pointerStyle != .none && m.showDot)
  // a pack also stands in for the arrow while the animals go their own way
  UserDefaults.standard.set(true, forKey: CatPrefs.hideCursor)
  m.manner = .near
  precondition(agent.wantsHiddenCursor)
  m.pointerPack = ""
  precondition(!agent.wantsHiddenCursor)
  m.manner = .follow
  UserDefaults.standard.set(false, forKey: CatPrefs.hideCursor)

  (m.clickSize, m.clickOpacity, m.clickColor) = (0.15, 0.3, ClickEffectArtwork.colorful)
  let again = CatModel()
  precondition(again.clickSize == 0.15 && again.clickOpacity == 0.3 && again.clickColor == ClickEffectArtwork.colorful)
  m.resetClickToDefault()
  precondition(m.clickSize == 1 && m.clickOpacity == 1 && m.clickColor.isEmpty)

  // whoever had the simple paw gets the set that took its place, in the same colour
  m.resetPointerToDefault()
  m.pointerColor = "D8392F"
  UserDefaults.standard.set("paw", forKey: CatPrefs.pointerStyle)
  let moved = CatModel()
  precondition(moved.pointerStyle == .dot && moved.pointerPack == "toe-beans" && moved.pointerPackColor == "D8392F")
  m.pointerPack = ""
  m.pointerPackColor = ""
  precondition(CatModel().pointerPack.isEmpty, "only once")

  let clicks = ClickEffectController(above: .statusBar)
  for effect in CatClickEffect.allCases {
    clicks.click(effect, at: CGPoint(x: 300, y: 300), hex: "", size: 1, time: 0)
    precondition(clicks.playing == (effect == .none ? 0 : 1))
    clicks.step(effect.duration / 2)
    precondition(clicks.playing == (effect == .none ? 0 : 1))
    clicks.step(effect.duration + 0.01)
    precondition(clicks.playing == 0)
  }
  for i in 0..<20 { clicks.click(.crack, at: .zero, hex: "", size: 1, time: Double(i) / 100) }
  precondition(clicks.playing <= 6)
  clicks.step(10)
  m.resetPointerToDefault()
  print("Pointer packs and click effects passed")
}

/// Waits for something to become true, so that a busy machine does not fail the run.
@MainActor func eventually(_ seconds: Double = 12, _ test: @MainActor () async -> Bool) async throws -> Bool {
  let end = Date().addingTimeInterval(seconds)
  while Date() < end {
    if await test() { return true }
    try await Task.sleep(for: .milliseconds(40))
  }
  return await test()
}

/// The page has loaded and something is drawn on it.
@MainActor func drawn(_ web: WKWebView) async throws -> Bool {
  try await eventually {
    // WebKit rests the animation of a covered window or a locked screen, so the stage is moved on by hand
    let js = "typeof ctx !== 'undefined' && (document.hidden && stageStep(1/60), true) && ctx.getImageData(0,0,canvas.width,canvas.height).data.some(v=>v)"
    return (try? await web.evaluateJavaScript(js)) as? Bool == true
  }
}

@MainActor func checkPanel() async throws {
  let defaults = UserDefaults.standard
  precondition(!agent.hiding)
  agent.stop()
  agent.asleep = false
  defaults.set(300.0, forKey: CatPrefs.speed)
  let first = CGPoint(x: 450, y: 450)
  let destination = CGPoint(x: 1050, y: 450)
  for i in 0...28 {
    let p = i == 0 ? first : destination
    let button = i >= 4 && i < 28 ? 1 : 0
    agent.updateOverlay(at: p, buttons: button, time: Double(i) / 60)
    while agent.busy { try await Task.sleep(for: .milliseconds(2)) }
    let center = CGPoint(x: agent.panel.frame.midX, y: agent.panel.frame.midY)
    if i == 1 { precondition(abs(center.x - 455) < 1) }
    if i == 20 {
      precondition(agent.drag.dragging && agent.panel.level == agent.draggingLevel)
      precondition(hypot(center.x - destination.x, center.y - destination.y) < 1)
    }
    if i == 28 { precondition(!agent.drag.dragging && agent.panel.level == .statusBar) }
  }
  precondition(agent.ready && agent.panel.ignoresMouseEvents && !agent.hiding)

  // Verify background cursor hiding actually hides the system cursor on macOS even for a non-active .accessory app!
  let wasInitiallyVisible = CGSBackgroundCursor.isSystemCursorVisible
  defaults.set(true, forKey: CatPrefs.hideCursor)
  agent.syncCursor()
  // another copy of the app may be showing and hiding the same system cursor meanwhile
  let hid = try await eventually(3) { agent.hiding && !CGSBackgroundCursor.isSystemCursorVisible }
  precondition(hid)
  defaults.set(false, forKey: CatPrefs.hideCursor)
  agent.syncCursor()
  let back = try await eventually(3) {
    !agent.hiding && (!wasInitiallyVisible || CGSBackgroundCursor.isSystemCursorVisible)
  }
  precondition(back)
  print("Background cursor hide & restore verified (wasInitiallyVisible=\(wasInitiallyVisible))")

  // A wide gap: the panel grows around the pointer, and a held button does not bring the animal over.
  let oldGap = defaults.double(forKey: CatPrefs.gap)
  defaults.set(CatGap.range.upperBound, forKey: CatPrefs.gap)
  agent.stop()
  for i in 0...40 {
    agent.updateOverlay(at: first, buttons: i >= 10 && i < 35 ? 1 : 0, time: 10 + Double(i) / 60)
    while agent.busy { try await Task.sleep(for: .milliseconds(2)) }
    precondition(agent.panel.level == .statusBar)
    precondition(hypot(agent.panel.frame.midX - first.x, agent.panel.frame.midY - first.y) < 1)
  }
  precondition(agent.panel.frame.width == 560)
  let wide = try await agent.web.evaluateJavaScript("[canvas.width, Math.hypot(_catPawX, _catPawY)]") as? [Double]
  precondition(wide?[0] == 1120 && (wide?[1] ?? 0) > 70, "The animal should keep its distance: \(wide ?? [])")
  let shot = try await agent.web.takeSnapshot(configuration: nil)
  if let name = ProcessInfo.processInfo.environment["CAT_GAP_CAPTURE"], let tiff = shot.tiffRepresentation {
    try NSBitmapImageRep(data: tiff)?.representation(using: .png, properties: [:])?.write(to: URL(fileURLWithPath: name))
  }
  // On its own it gets the usual window and canvas again, in its first frame, or it would be drawn beside its place.
  agent.model.manner = .roam
  for i in 0..<3 {
    agent.updateRoaming(at: first, buttons: 0, time: 20 + Double(i) / 60)
    while agent.waiting { try await Task.sleep(for: .milliseconds(2)) }
  }
  let own = try await agent.web.evaluateJavaScript("canvas.width") as? Double
  precondition(agent.panel.isVisible && agent.panel.frame.width == RoamingPet.side && own == 960, "\(agent.panel.frame) \(own ?? 0)")
  agent.model.manner = .follow
  defaults.set(oldGap, forKey: CatPrefs.gap)
  agent.stop()
  print("Wide gap on the live panel passed")

  agent.stop()
  agent.asleep = true
  defaults.removeObject(forKey: CatPrefs.speed)
  print("NSPanel slow follow, drag catch-up and click-through passed")
}

/// The pointer close by, the ball of yarn, the house and the post.
extension CatAgent {
  /// The one that is there in any case, and whether a page has yet to answer.
  var roam: RoamFrame { lead.frame }
  var waiting: Bool { busy || pets.contains(where: \.busy) }
}

@MainActor func checkNearAndHome() async throws {
  let model = agent.model
  agent.stop()
  agent.asleep = false
  model.selectedStyleId = "marmalade"
  model.manner = .near
  let screen = NSScreen.main!.visibleFrame
  let away = CGPoint(x: screen.minX + 12, y: screen.maxY - 12)
  var clock = 0.0
  func frame(_ p: CGPoint, buttons: Int = 0) async throws {
    clock += 1 / 60.0
    for pet in agent.pets { pet.lastPaint = clock }
    agent.furnish()
    agent.yarnBall.step(dt: 1 / 60.0, pointer: p, leftButtonDown: buttons & 1 != 0)
    agent.updateRoaming(at: p, buttons: buttons, time: clock)
    while agent.waiting { try await Task.sleep(for: .milliseconds(1)) }
    try await Task.sleep(for: .milliseconds(12))
  }
  func js(_ code: String) async throws -> Any? { try await agent.web.evaluateJavaScript(code) }
  func doing() async throws -> String { try await js("(CatRoam.state.task||{}).name||''") as? String ?? "" }
  func chest() -> CGPoint { CGPoint(x: agent.roam.center.x + agent.roam.body[1].x, y: agent.roam.center.y + agent.roam.body[1].y) }
  /// Windows of this app from the front to the back.

  // it comes to a pointer that moves near it, is never in the way of a click, and gives up one that runs off
  try await frame(CGPoint(x: screen.midX, y: screen.midY))
  for _ in 0..<110 { try await frame(away) }
  let side: CGFloat = chest().x < screen.midX ? 1 : -1
  var p = CGPoint(x: chest().x + side * 110, y: chest().y)
  var chased = 0
  for i in 0..<900 where i < 120 || chased <= 40 || hypot(chest().x - p.x, chest().y - p.y) > 170 {  // it may take its time and creep up to it
    p.x += side * (i < 90 ? 2.6 : 0)
    try await frame(p, buttons: i == 100 ? 1 : 0)
    precondition(agent.panel.ignoresMouseEvents && !agent.roam.held)
    if ["chase", "prowl"].contains(try await doing()) { chased += 1 }
  }
  precondition(chased > 40 && hypot(chest().x - p.x, chest().y - p.y) < 170, "It came for \(chased) frames, now \(chest()), pointer \(p)")
  for _ in 0..<40 { try await frame(away) }
  let after = try await doing()
  precondition(after != "chase" && after != "prowl", "It still runs after it")

  // the ball: off it goes when it is hit
  agent.yarnBall.toss(from: CGPoint(x: screen.midX, y: screen.midY), accentHex: model.look.accentHex)
  var kicks = 0
  for _ in 0..<600 where kicks < 2 {
    try await frame(away)
    if agent.roam.kick != .zero {
      kicks += 1
      precondition(agent.yarnBall.state!.velocity == agent.roam.kick)
    }
  }
  precondition(kicks == 2 && agent.yarnBall.window!.level == .statusBar)
  agent.yarnBall.remove()

  // the furniture: drawn, on the screen, behind whoever stands in front of it, and it can be moved and put away
  model.manner = .roam
  model.furniture = [.house, .carton, .bowls, .post]
  let pieces = agent.furniture.filter { model.furniture.contains($0.kind) }
  model.setTemper(.lazy, of: model.selectedStyleId)
  _ = try await js("CatRoam.TEMPERS.lazy.bed = { house: 1, carton: 0, open: 0 }")  // the one it is to sleep in
  _ = try await js("CatRoam.state.energy = 0.3")
  var standing = false
  for _ in 0..<200 where !standing {
    try await frame(away)
    standing = pieces.allSatisfy(\.isPresent)
  }
  precondition(standing, "No furniture")
  let house = agent.furniture.first { $0.kind == .house }!, post = agent.furniture.first { $0.kind == .post }!, carton = agent.furniture.first { $0.kind == .carton }!, bowls = agent.furniture.first { $0.kind == .bowls }!
  precondition(screen.contains(house.panel.frame) && screen.contains(post.panel.frame) && house.panel.frame.width == 184, "\(house.panel.frame) \(post.panel.frame)")
  precondition(!house.panel.ignoresMouseEvents && house.panel.contentView!.hitTest(NSPoint(x: 90, y: 60)) != nil)
  var slept = 0
  for _ in 0..<6000 where slept < 20 {  // it finishes what it is at, first
    try await frame(away)
    if agent.roam.state == "sleep" && agent.roam.front < Double(house.foot.y) { slept += 1 }
  }
  precondition(slept == 20, "It does not sleep in its house")
  precondition(ahead(agent.panel, of: house.panel), "The house hides it")
  precondition(abs(agent.roam.center.x - house.foot.x) < 40)
  agent.yarnBall.toss(from: CGPoint(x: house.foot.x, y: house.foot.y - 14), accentHex: model.look.accentHex)
  agent.yarnBall.kick(.zero)
  try await frame(away)
  precondition(ahead(agent.yarnBall.window!, of: house.panel) && ahead(agent.yarnBall.window!, of: agent.panel), "The ball lies in front")
  agent.yarnBall.remove()
  let temper = try await js("CatRoam.state.temper") as? String
  precondition(temper == "lazy", "The page does not know what it is like")
  // the butterfly and the heap: what flies is in windows of its own that let every click through, and a paw moves it
  model.furniture.formUnion([.butterfly, .heap])
  for _ in 0..<1500 where agent.wind.windows.count < 2 { try await frame(away) }
  let heap = agent.furniture.first { $0.kind == .heap }!
  precondition(agent.wind.windows.count == 2 && heap.isPresent, "No butterfly, or no heap: \(agent.wind.windows.count)")
  agent.lead.onTouch?(.burst(6, heap.foot))
  for _ in 0..<40 { try await frame(away) }
  precondition(agent.wind.leaves.count == 6 && agent.wind.windows.count == 8, "\(agent.wind.leaves.count) leaves fly, \(agent.wind.windows.count) windows")
  precondition(agent.wind.windows.allSatisfy { $0.window.ignoresMouseEvents && $0.window.frame.width < 60 && $0.window.contentView?.layer?.sublayers?.first?.contents != nil })
  let leaf = agent.wind.leaves[0], was = leaf.height
  agent.lead.onTouch?(.bat(leaf.id, CGVector(dx: 120, dy: 0), 300))
  for _ in 0..<12 { try await frame(away) }
  precondition(agent.wind.leaves.first { $0.id == leaf.id }!.height > min(15, was), "The leaf does not fly up")
  for _ in 0..<900 where !agent.wind.leaves.isEmpty { try await frame(away) }
  model.furniture.subtract([.butterfly, .heap])
  try await frame(away)
  precondition(agent.wind.windows.isEmpty && agent.wind.butterfly == nil && agent.wind.leaves.isEmpty && !heap.isPresent)

  // toys and cones: they fall in, can be taken hold of and thrown, go away in a mouth and into the ground
  model.furniture.formUnion([.ball, .bone, .disc, .cones, .ramp, .garage, .kennel, .board])
  for _ in 0..<400 where !(agent.toys.toys.count == 3 && agent.toys.toys.values.allSatisfy(\.isResting) && agent.toys.windows.count == 10) { try await frame(away) }
  precondition(agent.toys.windows.count == 10, "3 toys with a shadow each and 4 cones, not \(agent.toys.windows.count)")
  precondition(agent.toys.windows.allSatisfy { screen.insetBy(dx: -8, dy: -8).contains($0.window.frame) && $0.window.isVisible })
  precondition([.ramp, .garage, .kennel, .board].allSatisfy { kind in agent.furniture.contains { $0.kind == kind && $0.isPresent && screen.contains($0.panel.frame) } })
  let bone = agent.toys.toys[.bone]!.spot
  agent.lead.onTouch?(.carry(1, CGPoint(x: bone.x + 30, y: bone.y)))
  try await frame(away)
  precondition(agent.toys.windows.count == 8 && agent.toys.toys[.bone]!.hold == .mouth(0), "The bone is drawn twice")
  agent.lead.onTouch?(.bury(1, bone))
  for _ in 0..<30 { try await frame(away) }
  precondition(agent.toys.windows.count == 9 && agent.toys.toys[.bone]!.hold == .buried, "No mound")
  agent.lead.onTouch?(.topple(2, CGVector(dx: 200, dy: 0)))
  for _ in 0..<40 { try await frame(away) }
  precondition(agent.toys.row.cones[2].tilt > 0.9)
  let start = ProcessInfo.processInfo.systemUptime  // even steps: a slow machine must not make it a slow hand
  func toss(_ button: Bool, _ p: CGPoint, _ i: Int) {
    agent.toys.step(time: start + Double(i) / 60, scale: agent.catScale, accentHex: model.look.accentHex, wanted: model.furniture, pointer: p, buttonDown: button, ground: { _ in screen })
  }
  let ball = agent.toys.toys[.ball]!.middle(agent.catScale)
  agent.toys.grab(.ball, at: ball)
  for i in 0..<8 {
    toss(true, CGPoint(x: ball.x + Double(i) * 12, y: ball.y + Double(i) * 6), i)
    try await Task.sleep(nanoseconds: 16_000_000)
  }
  precondition(agent.toys.toys[.ball]!.hold == .hand)
  toss(false, CGPoint(x: ball.x + 84, y: ball.y + 42), 8)
  precondition(agent.toys.toys[.ball]!.hold == .free && agent.toys.toys[.ball]!.velocity.dx > 200, "It is not thrown: \(agent.toys.toys[.ball]!)")
  let known = try await js("CatRoam.step(100100,99900,0,100000,99100,101400,100000,1,'',{fly:[100700,99600,120,0]\(agent.toys.words)}).length") as? Int
  precondition(known == 25)
  agent.toys.onDismiss?(.cones)
  model.furniture.subtract([.ball, .bone, .disc, .ramp, .garage, .kennel, .board])
  try await frame(away)
  precondition(agent.toys.windows.isEmpty && agent.toys.toys.isEmpty && agent.toys.rowAt == nil)
  house.onDismiss?()
  carton.onDismiss?()
  bowls.onDismiss?()
  post.onDismiss?()
  try await frame(away)
  precondition(model.furniture.isEmpty && !house.isPresent && !post.isPresent && !carton.isPresent && !bowls.isPresent)
  model.furniture = [.post]
  try await frame(away)
  precondition(post.isPresent)
  model.manner = .follow
  agent.furnish()
  precondition(!post.isPresent, "Nobody uses it while the animal is on its leash")
  model.furniture = []
  agent.stop()
  agent.asleep = true
  model.selectedStyleId = "midnight"
  print("Chasing a near pointer, batting the ball, the house, the post, the butterfly, the heap, the toys and the cones passed")
}

/// Off the leash: the panel goes where the animal wants, takes clicks only on the animal, and hangs from the pointer when it is picked up.
@MainActor func checkRoaming() async throws {
  let model = agent.model
  agent.stop()
  agent.asleep = false
  model.selectedStyleId = "marmalade"
  model.manner = .roam
  model.setTemper(.sweet, of: "marmalade")  // a grumpy one may hit the hand that strokes it
  let screen = NSScreen.main!.visibleFrame
  let away = CGPoint(x: screen.minX + 12, y: screen.maxY - 12)  // it never gets that far up
  var clock = 0.0
  func frame(_ p: CGPoint, buttons: Int = 0) async throws {
    clock += 1 / 60.0
    for pet in agent.pets { pet.lastPaint = clock }
    agent.updateRoaming(at: p, buttons: buttons, time: clock)
    while agent.waiting { try await Task.sleep(for: .milliseconds(1)) }
    try await Task.sleep(for: .milliseconds(12))
  }
  // a click the way AppKit hands it to the panel, so that the view which has to take it is found by AppKit as well
  func mouse(_ type: NSEvent.EventType, at p: CGPoint) {
    let event = NSEvent.mouseEvent(
      with: type, location: agent.panel.convertPoint(fromScreen: p), modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime,
      windowNumber: agent.panel.windowNumber, context: nil, eventNumber: 0, clickCount: 1, pressure: type == .leftMouseDown ? 1 : 0)!
    agent.panel.sendEvent(event)
  }
  func middle() -> CGPoint { CGPoint(x: agent.panel.frame.midX, y: agent.panel.frame.midY) }
  func chest() -> CGPoint { CGPoint(x: agent.roam.center.x + agent.roam.body[1].x, y: agent.roam.center.y + agent.roam.body[1].y) }

  try await frame(CGPoint(x: screen.midX, y: screen.midY))  // it is set down where the pointer is
  for _ in 0..<120 { try await frame(away) }
  precondition(agent.panel.isVisible && agent.panel.ignoresMouseEvents && !agent.hiding && !agent.wantsHiddenCursor)
  precondition(agent.roam.pace >= 1 && agent.roam.body.count == 3 && screen.insetBy(dx: -40, dy: -40).contains(chest()))
  let pixels = try await agent.web.evaluateJavaScript(
    "ctx.getImageData(0,0,canvas.width,canvas.height).data.some(v=>v)") as? Bool
  precondition(pixels == true)

  // over the animal clicks land on it, beside it they go through, and so does anything that is being dragged past
  try await frame(chest())
  precondition(!agent.panel.ignoresMouseEvents)
  try await frame(CGPoint(x: chest().x, y: chest().y + 200))
  precondition(agent.panel.ignoresMouseEvents)
  try await frame(chest(), buttons: 1)
  precondition(agent.panel.ignoresMouseEvents, "A drag from elsewhere must not be caught")

  // picked up and carried
  var hand = chest()
  try await frame(hand)
  mouse(.leftMouseDown, at: hand)
  for i in 0..<60 {
    if i > 20 { hand.x += hand.x < screen.midX ? 7 : -7 }
    try await frame(hand, buttons: 1)
  }
  precondition(agent.roam.held && agent.roam.state == "hand" && agent.panel.level == agent.draggingLevel)
  precondition(hypot(middle().x - hand.x, middle().y - hand.y) < 60)
  agent.updateRoaming(at: CGPoint(x: hand.x + 30, y: hand.y), buttons: 1, time: clock + 0.01)
  precondition(abs(middle().x - (hand.x + 30 + agent.roam.center.x)) < 1, "It must not wait for the page to follow the hand")
  while agent.waiting { try await Task.sleep(for: .milliseconds(1)) }

  // let go: down on the floor, and on its way again
  mouse(.leftMouseUp, at: hand)
  var seen = Set<String>()
  for _ in 0..<90 {
    try await frame(away)
    seen.insert(agent.roam.state)
  }
  precondition(seen.isSuperset(of: ["air", "land"]) && !agent.roam.held && agent.panel.level == .statusBar, "\(seen)")

  // a short click is a stroke
  try await frame(chest())
  mouse(.leftMouseDown, at: chest())
  mouse(.leftMouseUp, at: chest())
  seen = []
  for _ in 0..<30 {
    try await frame(away)
    seen.insert(agent.roam.state)
  }
  precondition(seen.contains("purr360"), "\(seen)")

  // flung to one side: it lands well away from the hand
  for _ in 0..<200 { try await frame(away) }
  hand = chest()
  try await frame(hand)
  mouse(.leftMouseDown, at: hand)
  let side: CGFloat = hand.x < screen.midX ? 1 : -1
  var moved = ProcessInfo.processInfo.systemUptime
  for i in 0..<48 {
    let now = ProcessInfo.processInfo.systemUptime
    if i > 40 { hand.x += side * 960 * min(0.05, now - moved) }  // as fast on a slow machine, which has fewer frames a second
    moved = now
    try await frame(hand, buttons: 1)
  }
  precondition(agent.roam.held)
  mouse(.leftMouseUp, at: hand)
  let thrown = hand.x
  for _ in 0..<70 { try await frame(away) }
  precondition((chest().x - thrown) * side > 60, "Thrown \(side), from \(thrown) to \(chest().x)")

  // an open menu does not send it away
  agent.menuOpen = true
  precondition(agent.active)
  agent.menuOpen = false
  model.manner = .follow
  precondition(!agent.panel.isVisible && agent.panel.ignoresMouseEvents)
  for i in 0..<20 {
    agent.updateOverlay(at: CGPoint(x: 500 + i, y: 500), buttons: 0, time: Double(i) / 60)
    while agent.waiting { try await Task.sleep(for: .milliseconds(1)) }
  }
  precondition(agent.panel.isVisible && agent.panel.ignoresMouseEvents && hypot(middle().x - 519, middle().y - 500) < 1)
  agent.stop()
  agent.asleep = true
  model.selectedStyleId = "midnight"
  print("Roaming, picking up, letting go, petting and going back to the pointer passed")
}

/// Whether a lies over b.
@MainActor func ahead(_ a: NSWindow, of b: NSWindow) -> Bool {
  let all = NSWindow.windowNumbers(options: []) ?? []
  guard let i = all.firstIndex(of: NSNumber(value: a.windowNumber)), let j = all.firstIndex(of: NSNumber(value: b.windowNumber)) else { return false }
  return i < j
}

/// Several of them: a window for each, told of one another by way of the app.
@MainActor func checkPack() async throws {
  let model = agent.model
  agent.stop()
  agent.asleep = false
  model.selectedStyleId = "marmalade"
  model.manner = .roam
  let screen = NSScreen.main!.visibleFrame
  let away = CGPoint(x: screen.minX + 12, y: screen.maxY - 12)
  var clock = 0.0
  func frame(_ p: CGPoint, buttons: Int = 0) async throws {
    clock += 1 / 60.0
    for pet in agent.pets { pet.lastPaint = clock }
    agent.updateRoaming(at: p, buttons: buttons, time: clock)
    while agent.waiting { try await Task.sleep(for: .milliseconds(1)) }
    try await Task.sleep(for: .milliseconds(12))
  }
  func chest(_ pet: RoamingPet) -> CGPoint { CGPoint(x: pet.frame.center.x + pet.frame.body[1].x, y: pet.frame.center.y + pet.frame.body[1].y) }
  func ready() async throws {
    agent.gather()
    for _ in 0..<600 where !agent.pets.allSatisfy(\.ready) { try await Task.sleep(for: .milliseconds(10)) }
    precondition(agent.pets.allSatisfy(\.ready), "A page does not load")
  }

  for id in ["husky", "truck", "marmalade", "siamese", "mouse", "corgi", "midnight"] { model.invite(id, true) }
  precondition(model.pack == ["husky", "truck", "siamese", "mouse", "corgi"], "\(model.pack)")
  for id in ["siamese", "mouse", "corgi"] { model.invite(id, false) }
  try await ready()
  precondition(agent.friends.map(\.style.id) == ["husky", "truck"] && Set(agent.pets.map(\.number)).count == 3)
  for _ in 0..<120 { try await frame(away) }
  for pet in agent.pets {
    precondition(pet.panel.isVisible && screen.insetBy(dx: -40, dy: -40).contains(chest(pet)), "\(pet.style.id) at \(chest(pet)) of \(screen)")
    let heard = try await pet.web.evaluateJavaScript("Object.keys(CatRoam.state.seen).length") as? Int
    precondition(heard == 2, "\(pet.style.id) knows of \(heard ?? -1)")
    let looks = try await pet.web.evaluateJavaScript("critterOf(activeStyle) || 'cat'") as? String
    precondition(looks == (pet === agent.lead ? "cat" : pet.style.id), "\(looks ?? "-")")
  }
  // the one farther down the floor is in front, unless they have just drawn level
  for a in agent.pets {
    for b in agent.pets where a.frame.front < b.frame.front - 6 {
      precondition(ahead(a.panel, of: b.panel), "\(a.style.id) at \(a.frame.front) is not before \(b.style.id) at \(b.frame.front)")
    }
  }

  // clicks: on whichever is there, and only on that one
  let husky = agent.friends[0]
  for _ in 0..<400 where !agent.pets.allSatisfy({ $0 === husky || !$0.frame.touches(chest(husky)) }) { try await frame(away) }
  try await frame(chest(husky))
  precondition(!husky.panel.ignoresMouseEvents && agent.lead.panel.ignoresMouseEvents && agent.friends[1].panel.ignoresMouseEvents)
  try await frame(away)
  precondition(agent.pets.allSatisfy(\.panel.ignoresMouseEvents))

  // the chosen one changes places with one that is out already, and nobody comes or goes
  let windows = agent.friends.map { ObjectIdentifier($0) }
  model.selectedStyleId = "husky"
  try await ready()
  precondition(model.pack == ["marmalade", "truck"] && agent.lead.style.id == "husky")
  precondition(agent.friends.map { ObjectIdentifier($0) } == windows && husky.style.id == "marmalade")

  // a right click sends it home
  for _ in 0..<30 { try await frame(away) }
  let at = husky.panel.convertPoint(fromScreen: chest(husky))
  husky.panel.sendEvent(
    NSEvent.mouseEvent(
      with: .rightMouseDown, location: at, modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime,
      windowNumber: husky.panel.windowNumber, context: nil, eventNumber: 0, clickCount: 1, pressure: 1)!)
  try await ready()
  precondition(model.pack == ["truck"] && agent.friends.count == 1 && !husky.panel.isVisible, "\(model.pack)")

  // only along the Dock: from wherever they are they fall down onto it, and are picked up and let go above it
  model.shelf = true
  model.furniture = [.tower, .ball]
  agent.yarnBall.toss(from: CGPoint(x: screen.midX, y: screen.midY), accentHex: model.look.accentHex)
  let edge = screen.minY + 60 * agent.catScale
  for _ in 0..<420 {
    agent.furnish()
    agent.yarnBall.step(dt: 1 / 60.0, pointer: away, leftButtonDown: false)
    try await frame(away)
  }
  for pet in agent.pets { precondition(pet.panel.isVisible && pet.frame.front < edge, "\(pet.style.id) at \(pet.frame.front) of \(screen)") }
  let tower = agent.furniture.first { $0.kind == .tower }!, ball = agent.toys.toys[.ball]!
  precondition(tower.isPresent && tower.foot.y < edge && ball.spot.y == Shelf.line(screen, Shelf.toy, scale: agent.catScale) && agent.yarnBall.state!.center.y < edge, "\(tower.foot) \(ball.spot) \(agent.yarnBall.state!)")
  agent.yarnBall.remove()
  let shelfHand = chest(agent.lead), press = { (type: NSEvent.EventType, p: CGPoint) in
    agent.lead.panel.sendEvent(
      NSEvent.mouseEvent(
        with: type, location: agent.lead.panel.convertPoint(fromScreen: p), modifierFlags: [], timestamp: ProcessInfo.processInfo.systemUptime,
        windowNumber: agent.lead.panel.windowNumber, context: nil, eventNumber: 0, clickCount: 1, pressure: 1)!)
  }
  try await frame(shelfHand)
  press(.leftMouseDown, shelfHand)
  for i in 0..<60 { try await frame(CGPoint(x: shelfHand.x, y: shelfHand.y + CGFloat(i) * 6), buttons: 1) }
  precondition(agent.lead.frame.held, "Not in the hand")
  press(.leftMouseUp, CGPoint(x: shelfHand.x, y: shelfHand.y + 354))
  for _ in 0..<240 { try await frame(away) }
  precondition(!agent.lead.frame.held && agent.lead.frame.front < edge, "Let go, it stays at \(agent.lead.frame.front)")
  model.shelf = false
  model.furniture = []
  agent.furnish()
  print("Living on the edge of the Dock passed")

  // tied to the pointer again there is only the one
  let truck = agent.friends[0]
  model.manner = .follow
  agent.gather()
  precondition(agent.friends.isEmpty && !truck.panel.isVisible && model.pack == ["truck"])
  model.pack = []
  agent.stop()
  agent.asleep = true
  model.selectedStyleId = "midnight"
  print("Several animals, each in its window, passed")
}

@MainActor func checkRendering() async throws {
  // while things can be seen through, what a thing covers is left out of whoever stands behind it, and only that
  let left = try await agent.web.evaluateJavaScript("""
    (() => { const k = document.createElement('canvas'), c = k.getContext('2d'); k.width = k.height = 300; c.fillRect(0, 0, 300, 300);
      CatHome.hide(c, [['tunnel', 150, 150, 1, 0, 0], ['*ball', 40, 250, 0.4], ['*yarn', 250, 260]], 1);
      return [[150, 110], [40, 250], [250, 260], [10, 10], [150, 280]].map(([x, y]) => c.getImageData(x, y, 1, 1).data[3]); })()
    """) as? [Int]
  precondition(left == [0, 0, 0, 255, 255], "\(left ?? [])")
  let sheet = NSPanel.sheet()
  sheet.fade(to: 0.5)
  precondition(sheet.renewed(through: true).alphaValue == 0.5)

  let result = try await agent.web.evaluateJavaScript(
    """
    (()=>{
      const states = new Set(), heights=[], pixels=new Set();
      for (let i=0; i<105; i++) {
        last=performance.now()-16.67;
        states.add(paint(10000+i*3,10000,0,i===0,true,1.15,30,i>=26,0,0,'',0));
        if(i<40)continue;
        const data=ctx.getImageData(468,468,24,24).data;
        if (!data.some(v=>v)) throw Error('Paws missed pointer');
        heights.push(catFrame.pose.legBL.y);
        // Compare silhouettes left of the paws to rule out a moving flat sticker.
        const image=ctx.getImageData(200,320,220,200).data;
        let n=0;
        for (let a=3;a<image.length;a+=16) n+=image[a];
        pixels.add(n);
      }
      if (pixels.size<12 || Math.max(...heights)<3 || !states.has("stretch")) throw Error('Drag stopped');
      return pixels.size;
    })()
    """)
  print("WebKit distinct moving drag samples", result as? Int ?? 0)
}

/// Random coats survive a restart, can be kept, and old saved styles still open.
@MainActor func checkCompanionModel() {
  let suiteName = "io.github.sonth87.CatCursorCompanionProbe.\(UUID().uuidString)"
  let defs = UserDefaults(suiteName: suiteName)!
  defer { defs.removePersistentDomain(forName: suiteName) }
  CatLang.setLanguage("en")
  let m = CatModel(defaults: defs)
  m.selectedStyleId = "marmalade"
  m.rollRandomPattern()
  let first = m.currentStyle.patternSeed
  m.rollRandomPattern()
  precondition(m.currentStyle.pattern == .random && m.currentStyle.patternSeed != first)
  precondition(m.customStyles.count == 1, "Rolling again must not pile up copies")
  let seed = m.currentStyle.patternSeed
  m.saveCurrentPattern()
  m.saveCurrentPattern()
  precondition(m.savedPatterns.count == 1 && m.currentPatternIsSaved)
  m.rollRandomPattern()
  let unsaved = m.currentStyle
  precondition(!m.currentPatternIsSaved && unsaved.patternSeed != seed)

  let reopened = CatModel(defaults: defs)
  precondition(reopened.currentStyle == unsaved, "An unsaved coat must survive a restart")
  precondition(reopened.savedPatterns == m.savedPatterns)
  reopened.selectedStyleId = "sphynx"
  reopened.applyPattern(reopened.savedPatterns[0])
  precondition(reopened.currentStyle.patternSeed == seed && reopened.currentStyle.species == .sphynx)
  reopened.deletePattern(reopened.savedPatterns[0])
  precondition(CatModel(defaults: defs).savedPatterns.isEmpty)

  let old = try! JSONDecoder().decode(
    CatStyle.self, from: Data(#"{"id":"x","name":"Old","pattern":"tabby","fur":"E8954A"}"#.utf8))
  precondition(old.species == .cat && old.earStyle == .upright && old.word == "MEOW!")

  for code in ["en", "vi", "zh-Hans"] {
    CatLang.setLanguage(code)
    let s = CatLang.currentPack.strings
    for species in CatSpecies.allCases {
      for p in species.patterns { precondition(s["pattern.\(p.rawValue)"] != nil) }
      for e in species.earStyles { precondition(s["ears.\(e.rawValue)"] != nil) }
    }
    for b in CatStyle.builtins { precondition(s["style.\(b.id)"] != nil, "\(code) \(b.id)") }
    for species in CatSpecies.allCases {
      precondition(!species.localizedWord.hasPrefix("word."), "\(code) \(species)")
      if species.family != .cat {
        precondition(s["move.roll.\(species.family.rawValue)"] != nil)
      }
    }
  }
  CatLang.setLanguage("en")
  print("Random coats persist, saved patterns and old styles passed")
}

/// An ordinary mouse wheel, which only turns up and down, moves the lists that run sideways.
@MainActor func checkWheel(_ window: NSWindow, lists: Int) async throws {
  func find(_ view: NSView) -> [WheelAcrossView] {
    (view as? WheelAcrossView).map { [$0] } ?? view.subviews.flatMap(find)
  }
  let found = find(window.contentView!)
  precondition(found.count == lists, "\(found.count) sideways lists listen to the wheel, not \(lists)")
  for view in found {
    guard let scroll = view.enclosingScrollView else { preconditionFailure("The list does not scroll") }
    let clip = scroll.contentView
    guard scroll.documentView!.frame.width > clip.bounds.width + 1 else { continue }
    let middle = scroll.convert(NSPoint(x: scroll.bounds.midX, y: scroll.bounds.midY), to: nil)
    clip.scroll(to: .zero)
    func notch(_ lines: Int32, _ point: NSPoint) -> Bool {
      let raw = CGEvent(
        scrollWheelEvent2Source: nil, units: .line, wheelCount: 1, wheel1: lines, wheel2: 0, wheel3: 0)!
      return view.turn(NSEvent(cgEvent: raw)!, at: point)
    }
    precondition(notch(-3, middle), "The wheel is not used")
    try await Task.sleep(for: .milliseconds(500))
    let there = clip.bounds.origin.x
    precondition(there > 20, "The wheel does not move the list: \(there)")
    precondition(notch(40, middle))
    for _ in 0..<50 where clip.bounds.origin.x >= 1 { try await Task.sleep(for: .milliseconds(100)) }  // it glides, on a slow machine for longer
    precondition(clip.bounds.origin.x < 1, "The wheel does not bring the list back")
    precondition(!notch(-3, NSPoint(x: middle.x, y: middle.y + 4000)), "The wheel is taken elsewhere")
    // a touch mouse or a trackpad, one finger or two straight down: only a page that runs up and down itself may have that
    let swipe = CGEvent(scrollWheelEvent2Source: nil, units: .pixel, wheelCount: 1, wheel1: -60, wheel2: 0, wheel3: 0)!
    swipe.setIntegerValueField(.scrollWheelEventScrollPhase, value: 2)
    let page = scroll.enclosingScrollView, runs = page.map { $0.documentView!.frame.height > $0.contentView.bounds.height + 1 } ?? false
    precondition(view.turn(NSEvent(cgEvent: swipe)!, at: middle) != runs, "A swipe does not move the list")
    precondition(runs || clip.bounds.origin.x > 20, "A swipe moves the list by \(clip.bounds.origin.x)")
    clip.scroll(to: .zero)
    print("wheel moved a list by \(Int(there)) of \(Int(scroll.documentView!.frame.width - clip.bounds.width))")
  }
}

/// Every new animal on the live panel and in the studio.
@MainActor func checkCompanionStudio() async throws {
  let window = NSWindow(
    contentRect: NSRect(x: 0, y: 0, width: 944, height: 738),
    styleMask: [.titled, .closable, .resizable], backing: .buffered, defer: false)
  window.isReleasedWhenClosed = false
  window.ignoresMouseEvents = true
  if let code = ProcessInfo.processInfo.environment["CAT_STUDIO_LANG"] { agent.model.language = code }
  let shots: [(String, AnimalPart, String)] = [
    ("midnight", .shape, "classic"), ("marmalade", .coat, "coat-random"), ("scottish", .shape, "ears-scottish"),
    ("sphynx", .coat, "sphynx"), ("corgi", .coat, "corgi"), ("husky", .shape, "husky"),
    ("poodle", .coat, "poodle"), ("dachshund", .life, "dachshund"), ("crab", .shape, "crab"), ("octopus", .coat, "octopus"),
    ("pickup", .coat, "pickup"), ("vf3", .coat, "vf3"), ("phantom", .shape, "phantom"), ("motorbike", .face, "motorbike-lights"), ("truck", .shape, "truck"), ("boat", .extras, "boat"), ("capybara", .extras, "capybara"),
    ("hamster", .coat, "hamster"), ("tiger", .life, "tiger"), ("asiandragon", .shape, "asiandragon"), ("peacock", .coat, "peacock"),
  ]
  for (id, part, name) in shots {
    agent.model.selectedStyleId = id
    if name == "coat-random" {
      for _ in 0..<3 {
        agent.model.rollRandomPattern()
        agent.model.saveCurrentPattern()
      }
      agent.model.rollRandomPattern()
    }
    window.contentView = NSHostingView(rootView: CatSettings(model: agent.model, initialPart: part))
    window.contentView?.wantsLayer = true
    window.contentView?.layer?.backgroundColor = NSColor.windowBackgroundColor.cgColor
    window.orderBack(nil)
    try await Task.sleep(for: .milliseconds(2600))
    guard let view = window.contentView, let stage = findWeb(view) else {
      print("\(id): the studio has no stage")
      exit(4)
    }
    let shown = try await drawn(stage)
    precondition(shown, "\(id) is missing on the stage")
    let web = try await stage.takeSnapshot(configuration: nil)
    if let out = ProcessInfo.processInfo.environment["CAT_SETTINGS_CAPTURE"], let tiff = web.tiffRepresentation {
      try NSBitmapImageRep(data: tiff)?.representation(using: .png, properties: [:])?.write(
        to: URL(fileURLWithPath: "\(out)-new-\(name)-stage.png"))
    }
    try captureView(view, suffix: "-new-\(name)")
    // The live panel, in the shipped WebKit: real frame time included.
    let ms = try await agent.web.evaluateJavaScript(
      """
      setStyle(\(agent.model.currentStyle.toJSONString()));
      (()=>{ const run=(n)=>{ for(let i=0;i<n;i++) paint(4000+i*9,4000,0,i===0,false,1,30,false,0,0,'',0); };
        run(60); const a=performance.now(); run(60); const ms=(performance.now()-a)/60;
        return ctx.getImageData(0,0,canvas.width,canvas.height).data.some(v=>v) ? ms : -1; })()
      """) as? Double ?? -1
    precondition(ms >= 0, "\(id) is missing on the panel")
    print("\(id): \(String(format: "%.1f", ms)) ms per frame")
  }
  // Everybody: on the live panel, carried, awake and running, in the gallery and in the menu bar
  for b in CatStyle.builtins {
    let ms = try await agent.web.evaluateJavaScript(
      """
      setStyle(\(b.toJSONString()));
      (()=>{ const run=(n,drag)=>{ for(let i=0;i<n;i++) paint(4000+i*9,4000,i===3&&!drag?1:0,i===0,false,1,30,drag&&i>2,0,0,'',0); };
        run(12,true); run(20,false); const a=performance.now(); run(20,false); const ms=(performance.now()-a)/20;
        return ctx.getImageData(0,0,canvas.width,canvas.height).data.some(v=>v) && renderThumbnail(\(b.toJSONString()),136).length>4000
          && ['yarn', 'fish'].every(t=>renderToy(\(b.toJSONString()),88,t).length>2000) && renderStatusHeadIcon(\(b.toJSONString()),88).length>2000 ? ms : -1; })()
      """) as? Double ?? -1
    precondition(ms >= 0, "\(b.id) is missing on the panel, in the gallery or in the menu bar")
    print("\(b.id) \(String(format: "%.1f", ms))", terminator: ", ")
  }
  print("ms per frame")
  // The Titanic: her whole story to the bottom of the sea on a clock of its own, then the pointer calls her up again
  let ship = CatStyle.builtins.first { $0.id == "titanic" }!
  for still in [48.0, 57.0, 63.0, 131.0] {
    let ink = try await agent.web.evaluateJavaScript(
      """
      setStyle(\(ship.toJSONString()));
      (()=>{ const real=performance.now; let now=real.call(performance), x=9000; performance.now=()=>now;
        const step=(ms,first)=>{ now+=ms; paint(x,9000,0,first,false,1,30,false,0,0,'',0); };
        try { step(16,true); for(let i=0;i<\(still)*20;i++) step(50,false); for(let i=0;i<260;i++) { x+=2; step(16.7,false); } } finally { delete performance.now; }
        const d=ctx.getImageData(0,0,canvas.width,canvas.height).data; let n=0; for(let i=3;i<d.length;i+=4) if(d[i]>200) n++; return n; })()
      """) as? Double ?? 0
    precondition(ink > 5000, "The Titanic does not come back after \(still) s: \(ink)")
  }
  print("The Titanic goes down and comes up again")
  let popHost = NSHostingView(
    rootView: CatMenuPopoverView(
      model: agent.model, isYarnActive: false, onThrowYarn: {}, onCustomize: {}, onQuit: {}))
  popHost.frame = NSRect(origin: .zero, size: popHost.fittingSize)
  popHost.layoutSubtreeIfNeeded()
  window.setContentSize(popHost.frame.size)
  window.contentView = popHost
  try await Task.sleep(for: .milliseconds(900))
  try captureView(popHost, suffix: "-new-popover")
  try await checkWheel(window, lists: 1)
  window.orderOut(nil)
  print("New animals on the panel, in the studio and in the popover passed")
}

@MainActor func captureView(_ view: NSView, suffix: String = "") throws {
  guard let image = view.bitmapImageRepForCachingDisplay(in: view.bounds) else { exit(8) }
  view.cacheDisplay(in: view.bounds, to: image)
  precondition(image.pixelsWide > 200 && image.pixelsHigh > 200)
  if let name = ProcessInfo.processInfo.environment["CAT_SETTINGS_CAPTURE"] {
    try image.representation(using: .png, properties: [:])?.write(
      to: URL(fileURLWithPath: name + suffix + ".png"))
  }
}

/// The effects under the paws: on the desktop with Core Graphics, on the stage, and in the picker.
@MainActor func checkTrails() async throws {
  let out = ProcessInfo.processInfo.environment["CAT_SETTINGS_CAPTURE"]
  let screen = NSScreen.main?.frame ?? CGRect(x: 0, y: 0, width: 1440, height: 900)
  // the density is kept with the look, and looks saved before it existed still open
  let thick = try JSONDecoder().decode(CatStyle.self, from: JSONEncoder().encode(CatStyle(power: .light, powerDensity: 2.5)))
  precondition(thick.power == .light && thick.powerDensity == 2.5)
  let older = try JSONDecoder().decode(CatStyle.self, from: Data(#"{"id":"a","name":"b","power":"stars"}"#.utf8))
  precondition(older.power == .stars && older.powerDensity == 1)
  // every animal has a voice, none of them louder than the others or cut off
  for species in CatSpecies.allCases {
    for effect in [CatSoundEffect.meow, .purr, .roll, .tapLeft] {
      let wav = CatAudio.synthesizeWAV(for: species.voice(effect), size: species.voiceSize)
      let loudest = wav.dropFirst(44).withUnsafeBytes { raw in
        stride(from: 0, to: raw.count - 1, by: 2).map { abs(Int(raw.loadUnaligned(fromByteOffset: $0, as: Int16.self))) }.max() ?? 0
      }
      precondition(wav.count > 4000 && loudest > 1200 && loudest < 32000, "\(species) \(effect): \(loudest)")
    }
  }
  for power in CatPower.allCases where power != .none {
    let trail = PowerTrailOverlayController()
    let style = CatStyle(power: power)
    var spent = 0.0
    var at = CGPoint.zero
    for i in 0..<60 {
      at = CGPoint(x: screen.midX - 260 + CGFloat(i) * 8, y: screen.midY + 30 * sin(CGFloat(i) / 9))
      let start = CACurrentMediaTime()
      trail.step(
        at: at, pawPoint: at, time: Double(i) / 60, dt: 1 / 60, clicked: i == 56, catScale: 1,
        masterAlpha: 1, style: style)
      spent += CACurrentMediaTime() - start
    }
    precondition(trail.orderCount > 100, "\(power) leaves nothing on the desktop")
    guard let view = trail.canvasView else { fatalError("no canvas") }
    let part = CGRect(
      x: screen.midX - 280 - screen.minX, y: screen.midY - 110 - screen.minY, width: 560, height: 300)
    guard let image = view.bitmapImageRepForCachingDisplay(in: part) else { exit(8) }
    let start = CACurrentMediaTime()
    view.cacheDisplay(in: part, to: image)
    let draw = (CACurrentMediaTime() - start) * 1000
    var inked = 0
    for x in stride(from: 0, to: image.pixelsWide, by: 6) {
      for y in stride(from: 0, to: image.pixelsHigh, by: 6)
      where (image.colorAt(x: x, y: y)?.alphaComponent ?? 0) > 0.3 { inked += 1 }
    }
    precondition(inked > 60, "\(power) is not drawn on the desktop")
    print("\(power): \(String(format: "%.2f + %.2f", spent * 1000 / 60, draw)) ms per frame, \(trail.orderCount) numbers")
    if let out {
      try image.representation(using: .png, properties: [:])?.write(
        to: URL(fileURLWithPath: "\(out)-trail-\(power.rawValue).png"))
    }
    trail.hide()
    precondition(trail.orderCount == 0)
  }

  let window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 944, height: 738),
    styleMask: [.titled, .closable, .resizable], backing: .buffered, defer: false)
  window.isReleasedWhenClosed = false
  window.ignoresMouseEvents = true
  let before = agent.model.selectedStyleId
  agent.model.selectedStyleId = "corgi"
  for (i, power) in CatPower.allCases.enumerated() where power != .none {
    agent.model.editCurrentStyle {
      $0.power = power
      $0.powerColor = i == 6 ? "8E4FD0" : ""
    }
    window.contentView = NSHostingView(rootView: CatSettings(model: agent.model, initialPart: .trail))
    window.contentView?.wantsLayer = true
    window.contentView?.layer?.backgroundColor = NSColor.windowBackgroundColor.cgColor
    window.orderBack(nil)
    try await Task.sleep(for: .milliseconds(1200))
    guard let view = window.contentView, let stage = findWeb(view) else { exit(4) }
    let shown = try await drawn(stage)
    precondition(shown)
    _ = try await stage.evaluateJavaScript(
      "stageConfigure({act:'run'}); for(let i=0;i<50;i++) stageStep(1/60); 'ok'")
    let size = try await stage.evaluateJavaScript("stageTrail.size") as? Int ?? 0
    precondition(size > 100, "\(power) leaves nothing on the stage")
    let web = try await stage.takeSnapshot(configuration: nil)
    if let out, let tiff = web.tiffRepresentation {
      try NSBitmapImageRep(data: tiff)?.representation(using: .png, properties: [:])?.write(
        to: URL(fileURLWithPath: "\(out)-trail-\(power.rawValue)-stage.png"))
    }
    if i == 2 || i == 6 { try captureView(view, suffix: "-trail-\(power.rawValue)-studio") }
  }
  let made = agent.model.currentStyle
  if made.id != "corgi" { agent.model.deleteStyle(made) }
  agent.model.selectedStyleId = before
  window.close()
  print("Six effects drawn on the desktop, on the stage and in the picker")
}

@MainActor func checkSettings() async throws {
  let defaults = UserDefaults.standard
  precondition(agent.status.button?.action == #selector(CatAgent.togglePopover))
  precondition(NSImage(named: "black") != nil && NSImage(named: "orange") != nil)

  // Verify Cat-Eared Popover renders cleanly
  let popHost = NSHostingView(
    rootView: CatMenuPopoverView(
      model: agent.model, isYarnActive: false,
      onThrowYarn: {}, onCustomize: {}, onQuit: {}))
  popHost.frame = NSRect(origin: .zero, size: popHost.fittingSize)
  popHost.layoutSubtreeIfNeeded()
  try captureView(popHost, suffix: "-popover")

  // Verify Full Customize Studio window & live WebKit stage
  let window = NSWindow(contentRect: NSRect(x: 0, y: 0, width: 920, height: 710),
    styleMask: [.titled, .closable, .resizable], backing: .buffered, defer: false)
  window.contentView = NSHostingView(rootView: CatSettings(model: agent.model))
  window.contentView?.wantsLayer = true
  window.contentView?.layer?.backgroundColor = NSColor.windowBackgroundColor.cgColor
  window.isReleasedWhenClosed = false
  window.ignoresMouseEvents = true
  window.orderBack(nil)
  try await Task.sleep(for: .milliseconds(800))
  guard let view = window.contentView, let preview = findWeb(view) else { exit(4) }
  let pixels = try await drawn(preview)
  if !pixels {
    print("The stage stays empty:", (try? await preview.evaluateJavaScript("[typeof ctx, typeof stageTrail, document.readyState, innerWidth, document.hidden].join()")) ?? "no page", view.window?.occlusionState.rawValue ?? 0)
    exit(4)
  }
  print("Rendered Studio settings", view.frame, "stage", preview.frame)
  try captureView(view)
  let before = try await preview.evaluateJavaScript("canvas.toDataURL()") as? String
  agent.model.selectedStyleId = "marmalade"
  defaults.set(140.0, forKey: CatPrefs.size)
  defaults.set(25.0, forKey: CatPrefs.gap)
  defaults.set(true, forKey: CatPrefs.hideCursor)
  try await Task.sleep(for: .milliseconds(350))
  precondition(agent.wantsHiddenCursor)
  try captureView(view, suffix: "-marmalade")
  let after = try await preview.evaluateJavaScript("stageStep(1/60); canvas.toDataURL()") as? String
  precondition(before != after)

  // Verify switching to Siamese updates both stage and status bar 3D head icon
  agent.model.selectedStyleId = "siamese"
  try await Task.sleep(for: .milliseconds(350))
  try captureView(view, suffix: "-siamese")
  if let name = ProcessInfo.processInfo.environment["CAT_SETTINGS_CAPTURE"],
    let statusImg = agent.status.button?.image,
    let tiff = statusImg.tiffRepresentation,
    let rep = NSBitmapImageRep(data: tiff)
  {
    try rep.representation(using: .png, properties: [:])?.write(
      to: URL(fileURLWithPath: name + "-status-siamese.png"))
  }

  // Verify new Pointer tab UI + true 3D surface coats & 3D rotating accessories across 360°
  let studioWindow = NSWindow(
    contentRect: NSRect(x: 0, y: 0, width: 944, height: 738),
    styleMask: [.titled, .closable, .resizable], backing: .buffered, defer: false)
  agent.model.pointerStyle = .ring
  agent.model.pointerColor = "D8392F"
  agent.model.pointerBorderColor = "FFFFFF"
  agent.model.pointerSize = 20.0
  agent.model.pointerOpacity = 0.90
  studioWindow.contentView = NSHostingView(rootView: CatSettings(model: agent.model, initialPart: .extras))
  studioWindow.contentView?.wantsLayer = true
  studioWindow.contentView?.layer?.backgroundColor = NSColor.windowBackgroundColor.cgColor
  studioWindow.orderBack(nil)
  try await Task.sleep(for: .milliseconds(500))
  if let pView = studioWindow.contentView, let pWeb = findWeb(pView) {
    for _ in 0..<80 {
      if ((try? await pWeb.evaluateJavaScript("typeof stageConfigure === 'function'")) as? Bool) == true {
        break
      }
      try await Task.sleep(for: .milliseconds(25))
    }
    try captureView(pView, suffix: "-pointer-tab")

    // 1) Patches front (-0.75) & back (2.55) — patches MUST wrap continuously around back & spine!
    agent.model.editCurrentStyle {
      $0.pattern = .patches
      $0.fur = "141416"
      $0.fur2 = "FBF5EA"
      $0.inner = "E9A7A7"
      $0.eye = "7AC44B"
      $0.eyeRight = "7AC44B"
      $0.accessory = .bow
      $0.accessoryColor = "D8392F"
      $0.power = .none
    }
    try await Task.sleep(for: .milliseconds(80))
    _ = try await pWeb.evaluateJavaScript("stageConfigure({heading: -0.75, act: 'idle'}); stageStep(1/60); 'ok'")
    try await Task.sleep(for: .milliseconds(60))
    try captureView(pView, suffix: "-patches-front")

    _ = try await pWeb.evaluateJavaScript("stageConfigure({heading: 2.55, act: 'idle'}); stageStep(1/60); 'ok'")
    try await Task.sleep(for: .milliseconds(60))
    try captureView(pView, suffix: "-patches-back")

    // 2) Dark points + 3D Santa hat: front (-0.45), side (-1.55), and back (2.50) — ZERO banding, hat rotates 360°!
    agent.model.editCurrentStyle {
      $0.pattern = .points
      $0.fur = "141416"
      $0.fur2 = "FAF8F5"
      $0.inner = "E9A7A7"
      $0.eye = "7AC44B"
      $0.eyeRight = "7AC44B"
      $0.nose = true
      $0.accessory = .santa
      $0.accessoryColor = "D8392F"
    }
    try await Task.sleep(for: .milliseconds(80))
    _ = try await pWeb.evaluateJavaScript("stageConfigure({heading: -0.45, act: 'idle'}); stageStep(1/60); 'ok'")
    try await Task.sleep(for: .milliseconds(60))
    try captureView(pView, suffix: "-points-santa-front")

    _ = try await pWeb.evaluateJavaScript("stageConfigure({heading: -1.55, act: 'idle'}); stageStep(1/60); 'ok'")
    try await Task.sleep(for: .milliseconds(60))
    try captureView(pView, suffix: "-points-santa-side")

    _ = try await pWeb.evaluateJavaScript("stageConfigure({heading: 2.50, act: 'idle'}); stageStep(1/60); 'ok'")
    try await Task.sleep(for: .milliseconds(60))
    try captureView(pView, suffix: "-points-santa-back")

    // 3) 3D Cape in side profile (-1.35)
    agent.model.editCurrentStyle {
      $0.pattern = .spots
      $0.accessory = .cape
      $0.accessoryColor = "C23A54"
    }
    try await Task.sleep(for: .milliseconds(80))
    _ = try await pWeb.evaluateJavaScript("stageConfigure({heading: -1.35, act: 'run'}); for(let i=0;i<18;i++) stageStep(1/60); 'ok'")
    try await Task.sleep(for: .milliseconds(60))
    try captureView(pView, suffix: "-cape-side")
  }
  studioWindow.orderOut(nil)
  agent.model.resetPointerToDefault()

  defaults.set(false, forKey: CatPrefs.hideCursor)
  precondition(!agent.wantsHiddenCursor)
  window.orderOut(nil)
  print("Popover, the studio, images, toggle and live stage passed")
}

checkInput()
checkModelAndLocalization()
checkCompanionModel()
agent.asleep = true
let suite = Bundle.main.bundleIdentifier!
precondition(suite.hasPrefix("io.github.sonth87.CatCursorProbe."))
UserDefaults.standard.set(false, forKey: CatPrefs.hideCursor)
Task { @MainActor in
  do {
    while !agent.ready { try await Task.sleep(for: .milliseconds(10)) }
    agent.timer?.invalidate()
    try await checkPanel()
    try await checkPointers()
    try await checkRoaming()
    try await checkPack()
    try await checkNearAndHome()
    try await checkRendering()
    try await checkSettings()
    try await checkTrails()
    try await checkCompanionStudio()
    UserDefaults.standard.removePersistentDomain(forName: suite)
    exit(0)
  } catch {
    print(error)
    exit(1)
  }
}
DispatchQueue.main.asyncAfter(deadline: .now() + 480) { print("Timed out"); exit(7) }
app.run()
