import AppKit

/// The menu bar while the studio is open: whatever the popover at the icon can do, as menus. They are filled anew each time one is opened.
@MainActor
final class AppMenu: NSObject, NSMenuDelegate {
  private enum Part { case app, animal, life }

  private let model: CatModel
  var onCustomize: () -> Void = {}
  var onYarn: () -> Void = {}
  var onQuit: () -> Void = {}
  var yarnIsOut: () -> Bool = { false }
  private var parts: [ObjectIdentifier: Part] = [:]

  init(model: CatModel) { self.model = model }

  func install() {
    let main = NSMenu()
    parts = [:]
    for (part, title) in [(Part.app, "Cat Cursor"), (.animal, CatLang.tr("page.animal")), (.life, CatLang.tr("tab.life"))] {
      let menu = NSMenu(title: title)
      menu.autoenablesItems = false
      menu.delegate = self
      parts[ObjectIdentifier(menu)] = part
      fill(menu, part)  // the shortcuts work before it has ever been opened
      add(menu, to: main)
    }

    let edit = NSMenu(title: "Edit")
    for (title, action, key) in [
      ("Undo", Selector(("undo:")), "z"), ("Cut", #selector(NSText.cut(_:)), "x"), ("Copy", #selector(NSText.copy(_:)), "c"),
      ("Paste", #selector(NSText.paste(_:)), "v"), ("Select All", #selector(NSText.selectAll(_:)), "a"),
    ] { edit.addItem(withTitle: title, action: action, keyEquivalent: key) }
    add(edit, to: main)

    let window = NSMenu(title: "Window")
    window.addItem(withTitle: "Close", action: #selector(NSWindow.performClose(_:)), keyEquivalent: "w")
    window.addItem(withTitle: "Minimize", action: #selector(NSWindow.performMiniaturize(_:)), keyEquivalent: "m")
    add(window, to: main)
    NSApp.mainMenu = main
  }

  private func add(_ menu: NSMenu, to main: NSMenu) {
    let item = NSMenuItem(title: menu.title, action: nil, keyEquivalent: "")
    item.submenu = menu
    main.addItem(item)
  }

  func menuNeedsUpdate(_ menu: NSMenu) {
    guard let part = parts[ObjectIdentifier(menu)] else { return }
    menu.removeAllItems()
    fill(menu, part)
  }

  // MARK: What is in them

  private func fill(_ menu: NSMenu, _ part: Part) {
    switch part {
    case .app:
      entry(menu, "about.title") { [self] in
        onCustomize()
        DispatchQueue.main.async { self.model.showAbout = true }
      }
      menu.addItem(.separator())
      entry(menu, "menu.show", on: model.enabled) { [self] in model.enabled.toggle() }
      entry(menu, "menu.customize", key: ",") { [self] in onCustomize() }
      menu.addItem(.separator())
      entry(menu, "cursor.sounds", on: model.sounds) { [self] in
        model.sounds.toggle()
        if model.sounds { model.playSound(.meow) }
      }
      entry(menu, "cursor.login", on: model.launchAtLogin) { [self] in model.launchAtLogin.toggle() }
      entry(menu, "cursor.menuColor", on: model.coloredMenuIcon) { [self] in model.coloredMenuIcon.toggle() }
      let looks = submenu(menu, "look.title")
      for look in ThemeLook.allCases { entry(looks, "look.\(look.rawValue)", on: model.look == look) { [self] in model.look = look } }
      let languages = submenu(menu, "language.title")
      for (id, name) in [("", CatLang.tr("language.auto"))] + CatLang.packs.map({ ($0.id, $0.name) }) {
        item(languages, name, on: model.language == id) { [self] in model.language = id }
      }
      menu.addItem(.separator())
      entry(menu, "menu.quit", key: "q") { [self] in onQuit() }

    case .animal:
      steps(submenu(menu, "cursor.size"), [20, 35, 50, 75, 100, 125, 150], model.size) { [self] in model.size = $0 }
      steps(submenu(menu, "cursor.opacity"), [30, 50, 70, 85, 100], model.opacity * 100) { [self] in model.opacity = $0 / 100 }
      let free = model.enabled && model.manner != .follow
      let together = submenu(menu, "pack.title", enabled: free)
      for style in model.allDisplayStyles where style.id != model.selectedStyleId {
        let out = model.isOut(style.id)
        item(together, style.displayTitle, icon: face(style), on: out, enabled: out || model.friends.count < CatModel.packLimit) { [self] in model.invite(style.id, !out) }
      }
      let tempers = submenu(menu, "temper.title", enabled: free)
      for style in model.company {
        let own = NSMenu(title: style.displayTitle)
        own.autoenablesItems = false
        let line = NSMenuItem(title: style.displayTitle, action: nil, keyEquivalent: "")
        line.image = face(style)
        line.submenu = own
        tempers.addItem(line)
        for temper in CatTemper.allCases { entry(own, "temper.\(temper.rawValue)", on: model.tempers[style.id] == temper) { [self] in model.setTemper(temper, of: style.id) } }
      }
      menu.addItem(.separator())
      for style in model.allDisplayStyles {
        item(menu, style.displayTitle, icon: face(style), on: style.id == model.selectedStyleId) { [self] in model.selectedStyleId = style.id }
      }

    case .life:
      let free = model.enabled && model.manner != .follow
      for manner in CatManner.allCases { item(menu, manner.label, on: model.manner == manner, enabled: model.enabled) { [self] in model.manner = manner } }
      menu.addItem(.separator())
      for shelf in [false, true] { entry(menu, shelf ? "floor.dock" : "floor.all", on: model.shelf == shelf, enabled: free) { [self] in model.shelf = shelf } }
      menu.addItem(.separator())
      entry(menu, "through.title", on: model.clickThrough, enabled: free) { [self] in model.clickThrough.toggle() }
      entry(menu, yarnIsOut() ? "menu.yarnAway" : "menu.yarnThrow", enabled: model.enabled) { [self] in onYarn() }
      menu.addItem(.separator())
      for kind in CatFurniture.offered where model.furniture.contains(kind) || model.company.contains(where: { kind.suits($0.species) }) {
        let there = model.furniture.contains(kind)
        item(
          menu, kind.label(for: model.currentStyle.species),
          icon: small(CatThumbStore.shared.furnitureImage(kind, for: model.currentStyle, accentHex: model.look.accentHex)), on: there, enabled: free
        ) { [self] in
          if there { model.furniture.remove(kind) } else { model.furniture.insert(kind) }
        }
      }
    }
  }

  private func steps(_ menu: NSMenu, _ all: [Double], _ now: Double, set: @escaping (Double) -> Void) {
    let nearest = all.min { abs($0 - now) < abs($1 - now) }
    for step in all { item(menu, "\(Int(step)) %", on: step == nearest) { set(step) } }
  }

  // MARK: Lines

  private func entry(_ menu: NSMenu, _ key: String, key shortcut: String = "", on: Bool = false, enabled: Bool = true, run: @escaping () -> Void) {
    item(menu, CatLang.tr(key), key: shortcut, on: on, enabled: enabled, run: run)
  }

  private func item(
    _ menu: NSMenu, _ title: String, key: String = "", icon: NSImage? = nil, on: Bool = false, enabled: Bool = true, run: @escaping () -> Void
  ) {
    let line = MenuLine(title: title, key: key, run: run)
    line.image = icon
    line.state = on ? .on : .off
    line.isEnabled = enabled
    menu.addItem(line)
  }

  private func submenu(_ menu: NSMenu, _ key: String, enabled: Bool = true) -> NSMenu {
    let inner = NSMenu(title: CatLang.tr(key))
    inner.autoenablesItems = false
    let line = NSMenuItem(title: inner.title, action: nil, keyEquivalent: "")
    line.submenu = inner
    line.isEnabled = enabled
    menu.addItem(line)
    return inner
  }

  private func face(_ style: CatStyle) -> NSImage? { small(CatThumbStore.shared.image(for: style, side: 72)) }

  private func small(_ image: NSImage?) -> NSImage? {
    guard let copy = image?.copy() as? NSImage else { return nil }
    copy.size = NSSize(width: 20, height: 20)
    return copy
  }
}

/// A line that knows itself what it does.
private final class MenuLine: NSMenuItem {
  private let run: () -> Void

  init(title: String, key: String, run: @escaping () -> Void) {
    self.run = run
    super.init(title: title, action: #selector(press), keyEquivalent: key)
    target = self
  }

  required init(coder: NSCoder) { fatalError("not from a file") }

  @objc private func press() { run() }
}
