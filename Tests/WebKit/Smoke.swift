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
  let suiteName = "io.github.0xlau.CatCursorModelProbe.\(UUID().uuidString)"
  let defs = UserDefaults(suiteName: suiteName)!
  defer { defs.removePersistentDomain(forName: suiteName) }

  CatLang.setLanguage("en")
  let m = CatModel(defaults: defs)
  precondition(
    CatStyle.builtins.map(\.id) == [
      "midnight", "marmalade", "siamese", "scottish", "sphynx", "corgi", "husky", "poodle",
      "dachshund", "crab",
    ])
  m.selectedStyleId = "marmalade"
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
  try await Task.sleep(for: .milliseconds(25))
  precondition(agent.hiding && !CGSBackgroundCursor.isSystemCursorVisible)
  defaults.set(false, forKey: CatPrefs.hideCursor)
  agent.syncCursor()
  try await Task.sleep(for: .milliseconds(25))
  precondition(!agent.hiding && (!wasInitiallyVisible || CGSBackgroundCursor.isSystemCursorVisible))
  print("Background cursor hide & restore verified (wasInitiallyVisible=\(wasInitiallyVisible))")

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
        states.add(paint(10000+i*3,10000,0,i===0,true,1.15,42,i>=26,0,0,'',0));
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
  let suiteName = "io.github.0xlau.CatCursorCompanionProbe.\(UUID().uuidString)"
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
  }
  CatLang.setLanguage("en")
  print("Random coats persist, saved patterns and old styles passed")
}

/// Every new animal on the live panel and in the studio.
@MainActor func checkCompanionStudio() async throws {
  let window = NSWindow(
    contentRect: NSRect(x: 0, y: 0, width: 944, height: 710),
    styleMask: [.titled, .closable, .resizable], backing: .buffered, defer: false)
  window.isReleasedWhenClosed = false
  window.ignoresMouseEvents = true
  if let code = ProcessInfo.processInfo.environment["CAT_STUDIO_LANG"] { agent.model.language = code }
  let shots: [(String, Int, String)] = [
    ("midnight", 2, "classic"), ("marmalade", 0, "coat-random"), ("scottish", 2, "ears-scottish"),
    ("sphynx", 0, "sphynx"), ("corgi", 0, "corgi"), ("husky", 2, "husky"),
    ("poodle", 0, "poodle"), ("dachshund", 6, "dachshund"), ("crab", 2, "crab"),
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
    let shown = try await stage.evaluateJavaScript("ctx.getImageData(0,0,canvas.width,canvas.height).data.some(v=>v)")
    precondition(shown as? Bool == true, "\(id) is missing on the stage")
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
      (()=>{ const run=(n)=>{ for(let i=0;i<n;i++) paint(4000+i*9,4000,0,i===0,false,1,42,false,0,0,'',0); };
        run(60); const a=performance.now(); run(60); const ms=(performance.now()-a)/60;
        return ctx.getImageData(0,0,canvas.width,canvas.height).data.some(v=>v) ? ms : -1; })()
      """) as? Double ?? -1
    precondition(ms >= 0, "\(id) is missing on the panel")
    print("\(id): \(String(format: "%.1f", ms)) ms per frame")
  }
  let popHost = NSHostingView(
    rootView: CatMenuPopoverView(
      model: agent.model, isYarnActive: false, onThrowYarn: {}, onCustomize: {}, onQuit: {}))
  popHost.frame = NSRect(origin: .zero, size: popHost.fittingSize)
  popHost.layoutSubtreeIfNeeded()
  try captureView(popHost, suffix: "-new-popover")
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
  let js = "ctx.getImageData(0,0,canvas.width,canvas.height).data.some(v=>v)"
  let pixels = try await preview.evaluateJavaScript(js)
  precondition(pixels as? Bool == true)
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
  let after = try await preview.evaluateJavaScript("canvas.toDataURL()") as? String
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
    contentRect: NSRect(x: 0, y: 0, width: 944, height: 710),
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
precondition(suite.hasPrefix("io.github.0xlau.CatCursorProbe."))
UserDefaults.standard.set(false, forKey: CatPrefs.hideCursor)
Task { @MainActor in
  do {
    while !agent.ready { try await Task.sleep(for: .milliseconds(10)) }
    agent.timer?.invalidate()
    try await checkPanel()
    try await checkRendering()
    try await checkSettings()
    try await checkCompanionStudio()
    UserDefaults.standard.removePersistentDomain(forName: suite)
    exit(0)
  } catch {
    print(error)
    exit(1)
  }
}
DispatchQueue.main.asyncAfter(deadline: .now() + 75) { exit(7) }
app.run()
