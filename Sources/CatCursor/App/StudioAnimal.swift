import AppKit
import SwiftUI
import WebKit

/// The parts of the animal's settings. The first ones belong to its look, and changing them makes a copy of a built-in animal.
enum AnimalPart: String, CaseIterable {
  case coat, face, shape, extras, trail, sticker
  case follow, life, reacts

  static let look: [AnimalPart] = [.coat, .face, .shape, .extras, .trail, .sticker]
  static let ways: [AnimalPart] = [.follow, .life, .reacts]

  var icon: StudioIcon {
    switch self {
    case .coat: .coat
    case .face: .face
    case .shape: .shape
    case .extras: .extras
    case .trail: .trail
    case .sticker: .sticker
    case .follow: .follow
    case .life: .life
    case .reacts: .reacts
    }
  }
}

struct AnimalPage: View {
  @ObservedObject var model: CatModel
  @Binding var open: Bool
  @Binding var part: AnimalPart

  @State private var act = CatPreviewAct.idle
  @State private var actTrigger = 0
  @State private var heading = -0.78
  @State private var showBones = false
  @State private var pendingDelete: CatStyle?

  private func show(_ next: CatPreviewAct, sound: Bool = false) {
    act = next
    actTrigger += 1
    if sound, let effect = next.soundEffect { model.playSound(effect) }
  }

  var body: some View {
    let look = model.look, style = model.currentStyle
    StudioHero(look: look) {
      about
        .frame(width: 164)
      stage
      MovesGrid(style: style, toy: model.idleToy, look: look, chosen: act) { show($0, sound: true) }
        .frame(width: 366)
    }

    SlidingDesk(look: look, open: $open, listIcon: .animals, listTitle: CatLang.tr("desk.animals")) {
      AnimalGallery(model: model)
    } details: {
      settings
    }
    .confirmationDialog(
      CatLang.tr("delete.ask", ["name": pendingDelete?.displayTitle ?? ""]),
      isPresented: Binding(
        get: { pendingDelete != nil },
        set: { if !$0 { pendingDelete = nil } }
      )
    ) {
      Button(CatLang.tr("delete.title"), role: .destructive) {
        if let target = pendingDelete { model.deleteStyle(target) }
        pendingDelete = nil
      }
    } message: {
      Text(CatLang.tr("delete.warning"))
    }
  }

  private var about: some View {
    let style = model.currentStyle
    return VStack(alignment: .leading, spacing: 4) {
      HStack(alignment: .top, spacing: 8) {
        Text(style.displayTitle)
          .font(.system(size: 22, weight: .bold, design: .rounded))
          .lineLimit(2)
          .minimumScaleFactor(0.7)
        CustomizeButton(look: model.look, open: $open)
      }
      Spacer(minLength: 0)
      action("gallery.surprise", "dice.fill") { model.addStyle(.random(species: style.species)) }
      action("gallery.copy", "plus.square.on.square") { model.duplicateCurrentStyle() }
      if !style.isBuiltin {
        action("gallery.delete", "trash") { pendingDelete = style }
      }
    }
    .padding(6)
    .frame(maxWidth: .infinity, alignment: .leading)
  }

  private func action(_ key: String, _ icon: String, _ run: @escaping () -> Void) -> some View {
    Button(action: run) {
      HStack(spacing: 7) {
        Image(systemName: icon)
          .font(.system(size: 11, weight: .semibold))
          .frame(width: 15)
        Text(CatLang.tr(key))
          .font(.system(size: 12, weight: .medium))
          .lineLimit(1)
          .minimumScaleFactor(0.8)
        Spacer(minLength: 0)
      }
      .padding(.horizontal, 10)
      .frame(height: 26)
      .background(RoundedRectangle(cornerRadius: 9).fill(model.look.tile))
      .contentShape(Rectangle())
    }
    .buttonStyle(.plain)
  }

  private var stage: some View {
    let look = model.look
    return ZStack(alignment: .bottom) {
      StagePreviewWebView(
        style: model.currentStyle, act: act, actTrigger: actTrigger, showBones: showBones, toy: model.idleToy, heading: $heading
      )
      .accessibilityLabel(model.currentStyle.displayTitle)
      .help(CatLang.tr("stage.turn"))

      HStack(spacing: 6) {
        Spacer(minLength: 0)
        Button(CatLang.tr("stage.bones")) { showBones.toggle() }
          .buttonStyle(PlayfulPillButtonStyle(look: look, isSelected: showBones, customFill: showBones ? nil : look.tile))
      }
    }
    .frame(maxWidth: .infinity)
  }

  // MARK: settings

  private func reset() {
    switch part {
    case .coat: model.resetCoatToDefault()
    case .face: model.resetFaceToDefault()
    case .shape: model.resetShapeToDefault()
    case .extras: model.resetAccessoryToDefault()
    case .trail: model.resetTrailToDefault()
    case .sticker: model.resetStickerToDefault()
    case .follow: model.resetFollowToDefault()
    case .life: model.resetLifeToDefault()
    case .reacts: model.resetReactionsToDefault()
    }
  }

  private var settings: some View {
    let style = model.currentStyle
    func items(_ parts: [AnimalPart]) -> [PartedSettings<AnimalPart, AnyView>.Item] {
      parts.map { .init(part: $0, title: CatLang.tr("tab.\($0.rawValue)", for: style.species), icon: $0.icon) }
    }
    return PartedSettings(
      look: model.look, groups: [items(AnimalPart.look), items(AnimalPart.ways)], part: $part,
      reset: reset
    ) {
      AnyView(
        Group {
          if AnimalPart.look.contains(part) {
            CatStyleEditorTabView(
              model: model, part: part,
              onPreviewTalk: { show(.meow, sound: true) },
              onPreviewPower: { if act != .run { show(.run) } })
          } else {
            AnimalWays(model: model, part: part) { show(.play) }
          }
        })
    }
  }
}

// MARK: - All its movements, small

/// Every act going on, small, right on the card. One page draws them all.
private struct MovesGrid: View {
  let style: CatStyle
  let toy: CatIdleToy
  let look: ThemeLook
  let chosen: CatPreviewAct
  let choose: (CatPreviewAct) -> Void

  static let columns = 6
  static let gap: CGFloat = 6
  static let label: CGFloat = 15

  var body: some View {
    let acts = CatPreviewAct.choices(for: style.species)
    ZStack {
      MovesWebView(style: style, acts: acts, toy: toy)
        .accessibilityHidden(true)
      grid(acts) { act in
        let title = act.label(for: style.species)
        Button {
          choose(act)
        } label: {
          Text(title)
            .font(.system(size: 9, weight: act == chosen ? .bold : .medium))
            .foregroundStyle(act == chosen ? look.accentInk : .black.opacity(0.7))
            .lineLimit(1)
            .minimumScaleFactor(0.65)
            .padding(.horizontal, 3)
            .frame(height: Self.label)
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottom)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .help(title)
        .accessibilityLabel(title)
        .accessibilityAddTraits(act == chosen ? .isSelected : [])
      }
    }
  }

  /// The same cells as movesStep in overlay.js.
  private func grid<Cell: View>(_ acts: [CatPreviewAct], @ViewBuilder cell: @escaping (CatPreviewAct) -> Cell) -> some View {
    let rows = (acts.count + Self.columns - 1) / Self.columns
    return VStack(spacing: Self.gap) {
      ForEach(0..<rows, id: \.self) { row in
        HStack(spacing: Self.gap) {
          ForEach(0..<Self.columns, id: \.self) { column in
            let i = row * Self.columns + column
            if acts.indices.contains(i) {
              cell(acts[i])
                .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else {
              Color.clear
            }
          }
        }
      }
    }
  }
}

private struct MovesWebView: NSViewRepresentable {
  let style: CatStyle
  let acts: [CatPreviewAct]
  let toy: CatIdleToy

  @MainActor final class Coordinator: NSObject, WKNavigationDelegate {
    var ready = false
    var script = ""

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
      ready = true
      webView.evaluateJavaScript(script, completionHandler: nil)
    }
  }
  func makeCoordinator() -> Coordinator { Coordinator() }

  func makeNSView(context: Context) -> StagePreviewWebView.StageHostView {
    let host = StagePreviewWebView.StageHostView()
    host.takesClicks = false
    host.web.navigationDelegate = context.coordinator
    if let url = Bundle.main.url(forResource: "overlay", withExtension: "html") {
      host.web.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
    }
    return host
  }

  func updateNSView(_ host: StagePreviewWebView.StageHostView, context: Context) {
    let names = acts.map { "'\($0.rawValue)'" }.joined(separator: ",")
    let script = """
      movesConfigure({style: \(style.toJSONString()), acts: [\(names)], toy: '\(toy.rawValue)',
        cols: \(MovesGrid.columns), gap: \(MovesGrid.gap), label: \(MovesGrid.label)});
      startMovesLoop();
      """
    guard script != context.coordinator.script else { return }
    context.coordinator.script = script
    if context.coordinator.ready { host.web.evaluateJavaScript(script, completionHandler: nil) }
  }
}

// MARK: - All animals

private struct AnimalGallery: View {
  @ObservedObject var model: CatModel
  @ObservedObject var thumbs = CatThumbStore.shared
  @State private var search = ""

  var body: some View {
    let look = model.look, found = StudioSearch.filter(model.allDisplayStyles, by: search) { StudioSearch.words(for: $0) }
    let own = Set(model.customStyles.map(\.id))
    let yours = found.filter { own.contains($0.id) }, given = found.filter { !own.contains($0.id) }
    ChoiceList(
      look: look, prompt: CatLang.tr("gallery.search"), search: $search, isEmpty: found.isEmpty, chosen: model.selectedStyleId
    ) {
      if yours.isEmpty {
        tiles(given)
      } else {
        Section { tiles(yours) } header: { ChoiceHeading(title: CatLang.tr("gallery.yours")) }
        if !given.isEmpty { Section { tiles(given) } header: { ChoiceHeading(title: CatLang.tr("gallery.given")) } }
      }
    }
  }

  private func tiles(_ styles: [CatStyle]) -> some View {
    let look = model.look
    return ForEach(styles) { item in
      ChoiceTile(title: item.displayTitle, look: look, active: item.id == model.selectedStyleId) {
        model.selectedStyleId = item.id
      } picture: {
        Image(nsImage: thumbs.image(for: item, side: 96))
          .resizable()
          .interpolation(.high)
          .scaledToFit()
          .padding(4)
      }
      .overlay(alignment: .topTrailing) { InviteBadge(model: model, style: item).padding(3) }
      .id(item.id)
    }
  }
}

// MARK: - How it behaves, whichever animal it is

private struct AnimalWays: View {
  @ObservedObject var model: CatModel
  @ObservedObject var thumbs = CatThumbStore.shared
  let part: AnimalPart
  let onPreviewToy: () -> Void

  private func toggle(_ key: String, _ binding: Binding<Bool>, info: String) -> some View {
    Toggle(isOn: binding) {
      SettingLabel(title: CatLang.tr(key), info: info, weight: .medium)
    }
    .toggleStyle(PlayfulToggleStyle(look: model.look, style: model.currentStyle))
  }

  private func heading(_ text: String) -> some View {
    Text(text)
      .font(.system(size: 12.5, weight: .semibold))
  }

  private func note(_ text: String) -> some View {
    Text(text)
      .font(.system(size: 11.5))
      .foregroundStyle(.black.opacity(0.62))
      .fixedSize(horizontal: false, vertical: true)
  }

  private func slider(_ key: String, _ icon: CatPartIconKind, _ range: ClosedRange<Double>, _ value: Binding<Double>, info: String? = nil)
    -> some View
  {
    PlayfulSlider(label: CatLang.tr(key), info: info, iconKind: icon, look: model.look, style: model.currentStyle, range: range, value: value)
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 13) {
      switch part {
      case .life: life
      case .reacts: reacts
      default: follow
      }
    }
  }

  @ViewBuilder private var follow: some View {
    PairGrid {
      slider("cursor.size", .size, 20...150, $model.size)
      slider("cursor.opacity", .opacity, 0.3...1.0, $model.opacity)
      slider("cursor.gap", .gap, CatGap.range, $model.gap, info: "info.gap")
      slider("cursor.speed", .speed, CatFollower.speeds, $model.speed, info: "cursor.speedHelp")
    }
    toggle("cursor.typing", $model.hideTyping, info: "info.typing")
  }

  @ViewBuilder private var life: some View {
    let tile = model.look.tile
    heading(CatLang.tr("manner.title"))
    MannerPicker(model: model, tile: tile)
    note(model.manner.note)
    if model.manner != .follow {
      heading(CatLang.tr("floor.title"))
      FloorPicker(model: model, tile: tile)
      note(CatLang.tr(model.shelf ? "floor.dock.note" : "floor.all.note"))
      ClickThroughRow(model: model)
      PackRow(model: model, tile: tile)
      SettingLabel(title: CatLang.tr("temper.title"), info: "info.temper")
      TemperList(model: model, tile: tile)
      FurnitureButtons(model: model, tile: tile)
        .help(CatLang.tr("furniture.note"))
    }
  }

  @ViewBuilder private var reacts: some View {
    let look = model.look, style = model.currentStyle
    if style.species.family != .vehicle {
      heading(CatLang.tr("toy.title", for: style.species))
      LazyVGrid(columns: StudioGrid.tiles, spacing: 6) {
        ForEach(CatIdleToy.allCases) { item in
          PictureTile(
            title: item.label(for: style.species), look: look, active: model.idleToy == item,
            image: thumbs.toyImage(item, for: style, accentHex: look.accentHex), side: 44
          ) {
            model.idleToy = item
            if item != .none { onPreviewToy() }
          }
        }
      }
      Divider()
    }
    toggle("cursor.naps", $model.allowNaps, info: "info.naps")
    toggle("cursor.reactVolume", $model.reactVolume, info: "info.reactVolume")
    toggle("cursor.reactLaunch", $model.reactLaunch, info: "info.reactLaunch")
  }
}
