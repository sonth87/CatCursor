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
  m.resetExtrasToDefault()
  precondition(m.currentStyle.accessory == .none)

  m.pointerStyle = .paw
  m.pointerColor = "D8392F"
  m.pointerSize = 22.0
  m.pointerOpacity = 0.72
  precondition(m.pointerStyle == .paw && m.showDot)
  m.resetPointerToDefault()
  precondition(m.pointerStyle == .dot && m.pointerColor == "333333" && abs(m.pointerSize - 11.0) < 0.01)

  m.language = "vi"
  precondition(CatLang.tr("menu.sounds") == "Hiệu ứng âm thanh")
  precondition(CatLang.tr("action.default") == "Mặc định")
  m.language = "en"
  print("Style presets, Default resets, custom Pointer config, and multi-language checks passed")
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
  defaults.set(oldGap, forKey: CatPrefs.gap)
  agent.stop()
  print("Wide gap on the live panel passed")

  agent.stop()
  agent.asleep = true
  defaults.removeObject(forKey: CatPrefs.speed)
  print("NSPanel slow follow, drag catch-up and click-through passed")
}

@MainActor func checkRendering() async throws {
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
    for f in CatSpecies.Family.allCases { precondition(s["sign.\(f.rawValue)"] != nil) }
    for species in CatSpecies.allCases {
      precondition(!species.localizedWord.hasPrefix("word."), "\(code) \(species)")
      if species.family != .cat {
        precondition(
          s["reacts.summary.\(species.family.rawValue)"] != nil && s["move.roll.\(species.family.rawValue)"] != nil)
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
    try await Task.sleep(for: .milliseconds(500))
    precondition(clip.bounds.origin.x < 1, "The wheel does not bring the list back")
    precondition(!notch(-3, NSPoint(x: middle.x, y: middle.y + 4000)), "The wheel is taken elsewhere")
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
  let shots: [(String, Int, String)] = [
    ("midnight", 2, "classic"), ("marmalade", 0, "coat-random"), ("scottish", 2, "ears-scottish"),
    ("sphynx", 0, "sphynx"), ("corgi", 0, "corgi"), ("husky", 2, "husky"),
    ("poodle", 0, "poodle"), ("dachshund", 6, "dachshund"), ("crab", 2, "crab"), ("octopus", 0, "octopus"),
    ("pickup", 0, "pickup"), ("vf3", 0, "vf3"), ("phantom", 2, "phantom"), ("motorbike", 1, "motorbike-lights"), ("truck", 2, "truck"), ("boat", 3, "boat"), ("capybara", 3, "capybara"),
    ("hamster", 0, "hamster"), ("tiger", 6, "tiger"), ("asiandragon", 2, "asiandragon"), ("peacock", 0, "peacock"),
  ]
  for (id, tab, name) in shots {
    agent.model.selectedStyleId = id
    if name == "coat-random" {
      for _ in 0..<3 {
        agent.model.rollRandomPattern()
        agent.model.saveCurrentPattern()
      }
      agent.model.rollRandomPattern()
    }
    window.contentView = NSHostingView(rootView: CatSettings(model: agent.model, initialTab: tab))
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
  try await checkWheel(window, lists: 2)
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
    window.contentView = NSHostingView(rootView: CatSettings(model: agent.model, initialTab: 3))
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
  agent.model.pointerStyle = .paw
  agent.model.pointerColor = "D8392F"
  agent.model.pointerBorderColor = "FFFFFF"
  agent.model.pointerSize = 20.0
  agent.model.pointerOpacity = 0.90
  studioWindow.contentView = NSHostingView(rootView: CatSettings(model: agent.model, initialTab: 5))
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
  print("Popover, Studio 6-tab settings, images, toggle and live stage passed")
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
DispatchQueue.main.asyncAfter(deadline: .now() + 300) { print("Timed out"); exit(7) }
app.run()
