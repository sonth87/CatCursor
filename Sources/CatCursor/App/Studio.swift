import AppKit
import SwiftUI

/// The window where everything is set: one page for the animal, one for the pointer, and what concerns the whole app behind the gear.
struct CatSettings: View {
  enum Page: String, CaseIterable { case animal, pointer }

  @ObservedObject var model: CatModel
  @ObservedObject var thumbs = CatThumbStore.shared

  @State private var page: Page
  @State private var animalOpen: Bool
  @State private var animalPart: AnimalPart
  @State private var pointerOpen: Bool
  @State private var pointerPart: PointerPart
  @State private var showGeneral = false

  /// `initialPart` and `pointerPart` open the settings of their page at once.
  init(model: CatModel? = nil, page: Page = .animal, initialPart: AnimalPart? = nil, pointerPart: PointerPart? = nil) {
    self.model = model ?? CatSharedModel.instance
    _page = State(initialValue: page)
    _animalOpen = State(initialValue: initialPart != nil)
    _animalPart = State(initialValue: initialPart ?? .coat)
    _pointerOpen = State(initialValue: pointerPart != nil)
    _pointerPart = State(initialValue: pointerPart ?? .pointer)
  }

  var body: some View {
    let look = model.look
    let _ = model.language  // Re-render live when language changes

    VStack(spacing: 10) {
      topBar
      switch page {
      case .animal: AnimalPage(model: model, open: $animalOpen, part: $animalPart)
      case .pointer: PointerPage(model: model, open: $pointerOpen, part: $pointerPart)
      }
    }
    .padding(.horizontal, 18)
    .padding(.bottom, 16)
    .ignoresSafeArea(edges: .top)
    .frame(minWidth: 910, minHeight: 713)
    .background(look.page)
    .foregroundStyle(.black)
    .preferredColorScheme(.light)
    .tint(look.accent)
    .sheet(isPresented: $model.showAbout) { AboutCard(look: look) }
  }

  private var topBar: some View {
    let look = model.look, style = model.currentStyle
    return ZStack {
      HStack(spacing: 8) {
        Button {
          model.showAbout = true
        } label: {
          HStack(spacing: 8) {
            Image(nsImage: thumbs.statusBarIcon(for: style))
              .resizable()
              .interpolation(.high)
              .scaledToFit()
              .frame(width: 24, height: 24)
            Text("Cat Cursor")
              .font(.system(size: 16, weight: .bold, design: .rounded))
            AboutSign(side: 15)
              .foregroundStyle(look.softText)
          }
          .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .help(CatLang.tr("about.title"))
        .accessibilityLabel(CatLang.tr("about.title"))
        Spacer()
        Toggle(isOn: $model.enabled) {
          Text(CatLang.tr(model.enabled ? "state.on" : "state.off"))
            .font(.system(size: 13, weight: .semibold))
        }
        .toggleStyle(PlayfulToggleStyle(look: look, style: style, compact: true))
        .help("⌃⌥⌘C")

        Button {
          model.showAbout = true
        } label: {
          AboutSign(side: 16)
            .frame(width: 32, height: 32)
            .background(Circle().fill(look.card))
            .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .help(CatLang.tr("about.title"))
        .accessibilityLabel(CatLang.tr("about.title"))

        Button {
          showGeneral.toggle()
        } label: {
          Image(systemName: "gearshape")
            .font(.system(size: 14, weight: .semibold))
            .frame(width: 32, height: 32)
            .background(Circle().fill(look.card))
            .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .help(CatLang.tr("general.title"))
        .accessibilityLabel(CatLang.tr("general.title"))
        .popover(isPresented: $showGeneral, arrowEdge: .bottom) {
          GeneralSettings(model: model) {
            showGeneral = false
            model.showAbout = true
          }
        }
      }
      pageSwitch
        .padding(.trailing, 62)
    }
    .padding(.leading, 62)  // beside the buttons of the window
    .padding(.top, 9)
  }

  /// The animal or the pointer.
  private var pageSwitch: some View {
    HStack(spacing: 2) {
      ForEach(Page.allCases, id: \.self) { item in
        let active = page == item
        Button {
          page = item
        } label: {
          StudioFace(page: item)
          .frame(width: 52, height: 30)
          .background(
            Capsule()
              .fill(active ? .white : .clear)
              .shadow(color: .black.opacity(active ? 0.18 : 0), radius: 1.5, y: 0.5)
          )
          .contentShape(Capsule())
        }
        .buttonStyle(.plain)
        .help(CatLang.tr("page.\(item.rawValue)"))
        .accessibilityLabel(CatLang.tr("page.\(item.rawValue)"))
        .accessibilityAddTraits(active ? .isSelected : [])
      }
    }
    .padding(2)
    .background(Capsule().fill(.black.opacity(0.08)))
  }
}

// MARK: - The whole app

private struct GeneralSettings: View {
  @ObservedObject var model: CatModel
  let about: () -> Void

  private func heading(_ key: String) -> some View {
    Text(CatLang.tr(key))
      .font(.system(size: 13, weight: .bold))
  }

  private func toggle(_ key: String, _ binding: Binding<Bool>, info: String? = nil) -> some View {
    Toggle(isOn: binding) {
      SettingLabel(title: CatLang.tr(key), info: info, weight: .medium)
    }
    .toggleStyle(PlayfulToggleStyle(look: model.look, style: model.currentStyle))
  }

  var body: some View {
    let look = model.look
    ScrollView {
      VStack(alignment: .leading, spacing: 12) {
        heading("look.title")
        HStack(spacing: 8) {
          ForEach(ThemeLook.allCases) { themeButton($0) }
        }

        Divider()
        heading("language.title")
        CatLanguageGrid(model: model)

        Divider()
        toggle(
          "cursor.sounds",
          Binding(
            get: { model.sounds },
            set: {
              model.sounds = $0
              if $0 { model.playSound(.meow) }
            }))
        PlayfulSlider(
          label: CatLang.tr("cursor.volume"),
          iconKind: .volume, look: look, style: model.currentStyle,
          range: 0.05...1.0, value: $model.soundVolume,
          onEnded: { model.playSound(.meow) }
        )
        .disabled(!model.sounds)
        .opacity(model.sounds ? 1.0 : 0.45)

        Divider()
        heading("general.mac")
        toggle("cursor.menuColor", $model.coloredMenuIcon, info: "info.menuColor")
        toggle("cursor.login", $model.launchAtLogin)
        if let err = model.loginError {
          Text(err)
            .font(.system(size: 11))
            .foregroundStyle(.red)
        }
        Text(CatLang.tr("cursor.shortcut"))
          .font(.system(size: 11.5))
          .foregroundStyle(look.softText)
          .fixedSize(horizontal: false, vertical: true)

        Divider()
        Button(action: about) {
          HStack {
            heading("about.title")
            Spacer()
            Image(systemName: "chevron.right")
              .font(.system(size: 11, weight: .bold))
              .foregroundStyle(look.softText)
          }
          .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
      }
      .padding(16)
    }
    .frame(width: 330, height: 590)
    .background(look.card)
    .foregroundStyle(.black)
    .preferredColorScheme(.light)
    .tint(look.accent)
  }

  private func themeButton(_ item: ThemeLook) -> some View {
    let look = model.look, active = look == item
    return Button {
      withAnimation(.easeOut(duration: 0.16)) { model.look = item }
    } label: {
      HStack(spacing: 7) {
        if item == .yarn {
          YarnBallIcon(side: 24)
        } else {
          CatPartIconView(kind: .ears, progress: 0.8, style: model.currentStyle, side: 26)
        }
        Text(CatLang.tr("look.\(item.rawValue)"))
          .font(.system(size: 12, weight: active ? .bold : .medium))
          .lineLimit(1)
          .minimumScaleFactor(0.8)
      }
      .frame(maxWidth: .infinity)
      .frame(height: 40)
      .background(RoundedRectangle(cornerRadius: 11).fill(item.page))
      .overlay(RoundedRectangle(cornerRadius: 11).stroke(active ? look.accent : .clear, lineWidth: 2.5))
      .contentShape(Rectangle())
    }
    .buttonStyle(.plain)
    .accessibilityAddTraits(active ? .isSelected : [])
  }

  private var look: ThemeLook { model.look }
}

/// The way to what is told about the app, beside its name or its version.
struct AboutSign: View {
  let side: CGFloat

  var body: some View {
    Text(verbatim: "i")
      .font(.system(size: side * 0.72, weight: .bold, design: .serif))
      .frame(width: side, height: side)
      .overlay(Circle().strokeBorder(lineWidth: side * 0.09))
  }
}

/// Who made the app, and who else is in it.
struct AboutCard: View {
  enum Part: String, CaseIterable { case about, thanks }

  let look: ThemeLook
  @State var part = Part.about
  @Environment(\.dismiss) private var dismiss

  var body: some View {
    VStack(spacing: 14) {
      Image(nsImage: NSApp.applicationIconImage)
        .resizable()
        .interpolation(.high)
        .frame(width: 76, height: 76)
        .accessibilityHidden(true)
      VStack(spacing: 2) {
        Text("Cat Cursor")
          .font(.system(size: 20, weight: .bold, design: .rounded))
        Text(CatLang.tr("about.version", ["version": Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? ""]))
          .font(.system(size: 11.5))
          .foregroundStyle(look.softText)
      }
      HStack(spacing: 18) {
        ForEach(Part.allCases, id: \.self) { item in
          Button {
            part = item
          } label: {
            Text(CatLang.tr("\(item.rawValue).title"))
              .font(.system(size: 12.5, weight: part == item ? .bold : .medium))
              .foregroundStyle(part == item ? look.accentInk : look.softText)
              .padding(.vertical, 4)
              .overlay(alignment: .bottom) { Rectangle().fill(part == item ? look.accent : .clear).frame(height: 1.5) }
              .contentShape(Rectangle())
          }
          .buttonStyle(.plain)
          .accessibilityAddTraits(part == item ? .isSelected : [])
        }
      }
      VStack(alignment: .leading, spacing: 11) {
        switch part {
        case .about:
          entry("Sonth", "https://github.com/sonth87", "about.author")
          entry(CatLang.tr("about.source"), "https://github.com/sonth87/CatCursor", "about.licence")
          entry(CatLang.tr("about.feedback"), "https://github.com/sonth87/CatCursor/issues", "about.feedbackNote")
        case .thanks:
          entry("@bitan_builds", "https://x.com/bitan_builds", "thanks.cats")
          entry("Fletch", "https://github.com/dttdrv/fletch", "thanks.pointers")
        }
      }
      .frame(maxWidth: .infinity, minHeight: 132, alignment: .topLeading)
    }
    .padding(22)
    .frame(width: 340)
    .background(look.card)
    .overlay(alignment: .topTrailing) {
      Button {
        dismiss()
      } label: {
        Image(systemName: "xmark")
          .font(.system(size: 11, weight: .bold))
          .foregroundStyle(look.softText)
          .frame(width: 26, height: 26)
          .background(Circle().fill(look.tile))
          .contentShape(Circle())
      }
      .buttonStyle(.plain)
      .keyboardShortcut(.cancelAction)
      .accessibilityLabel(CatLang.tr("about.close"))
      .padding(12)
    }
    .foregroundStyle(.black)
    .preferredColorScheme(.light)
    .tint(look.accentInk)
  }

  private func entry(_ name: String, _ link: String, _ note: String) -> some View {
    VStack(alignment: .leading, spacing: 1) {
      if let url = URL(string: link) {
        Link(name, destination: url)
          .font(.system(size: 12.5, weight: .semibold))
          .help(link)
      }
      Text(CatLang.tr(note))
        .font(.system(size: 11.5))
        .foregroundStyle(look.softText)
        .fixedSize(horizontal: false, vertical: true)
    }
  }
}

// MARK: - What both pages are made of

/// The card on top of a page: what is chosen now.
struct StudioHero<Content: View>: View {
  static var height: CGFloat { 236 }
  let look: ThemeLook
  @ViewBuilder let content: Content

  var body: some View {
    HStack(spacing: 14) { content }
      .padding(12)
      .frame(height: Self.height)
      .background(RoundedRectangle(cornerRadius: 20).fill(look.card))
  }
}

/// All there is to choose from, and the settings beside it. The one in use has two thirds of the width, the other one the rest, with a
/// button floating over it that lets them change places.
struct SlidingDesk<Choices: View, Details: View>: View {
  let look: ThemeLook
  @Binding var open: Bool
  /// The way back to the list.
  let listIcon: StudioIcon
  let listTitle: String
  @ViewBuilder let choices: Choices
  @ViewBuilder let details: Details
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  var body: some View {
    GeometryReader { geo in
      let gap: CGFloat = 14, wide = ((geo.size.width - gap) * 0.66).rounded(), small = max(0, geo.size.width - gap - wide)
      HStack(spacing: gap) {
        choices
          .environment(\.isNarrow, open)
          .frame(width: open ? small : wide)
          .overlay(alignment: .bottom) {
            if open {
              DeskButton(title: listTitle, look: look, slide: slide) { StudioIconView(icon: listIcon, side: 19) }
                .padding(.bottom, 6)
                .transition(.opacity)
            }
          }
        details
          .environment(\.isNarrow, !open)
          .frame(width: open ? wide : small)
          .overlay(alignment: .bottomTrailing) {
            if !open {
              DeskButton(title: CatLang.tr("desk.customize"), look: look, slide: slide) { SwatchFan(side: 19) }
                .padding(.trailing, 10)
                .padding(.bottom, 6)
                .transition(.opacity)
            }
          }
      }
      .frame(height: geo.size.height)
    }
  }

  private func slide() {
    withAnimation(reduceMotion ? nil : .spring(duration: 0.42, bounce: 0.1)) { open.toggle() }
  }
}

private struct NarrowKey: EnvironmentKey { static let defaultValue = false }

extension EnvironmentValues {
  /// Whether this side of the desk is the one with a third of the width.
  var isNarrow: Bool {
    get { self[NarrowKey.self] }
    set { self[NarrowKey.self] = newValue }
  }
}

/// Sliders and colours side by side, or below each other where there is no room.
struct PairGrid<Content: View>: View {
  @ViewBuilder let content: Content
  @Environment(\.isNarrow) private var narrow

  var body: some View {
    let column = GridItem(.flexible(), spacing: 22, alignment: .topLeading)
    LazyVGrid(columns: narrow ? [column] : [column, column], spacing: 14) { content }
  }
}

/// A small i that tells more about a setting while the mouse is over it.
struct InfoDot: View {
  let text: String
  @State private var hovering = false
  @State private var shown = false

  init(_ key: String) { text = CatLang.tr(key) }

  var body: some View {
    Text(verbatim: "i")
      .font(.system(size: 9, weight: .bold, design: .serif))
      .frame(width: 12.5, height: 12.5)
      .overlay(Circle().strokeBorder(lineWidth: 1.1))
      .foregroundStyle(Color(white: hovering ? 0.15 : 0.5))
      .padding(3)
      .contentShape(Rectangle())
      .onHover { inside in
        hovering = inside
        if !inside { shown = false }
      }
      .task(id: hovering) {
        guard hovering, (try? await Task.sleep(for: .milliseconds(250))) != nil else { return }
        shown = true
      }
      .popover(isPresented: $shown, arrowEdge: .top) {
        Text(text)
          .font(.system(size: 12))
          .foregroundStyle(.black)
          .fixedSize(horizontal: false, vertical: true)
          .frame(width: 230, alignment: .leading)
          .padding(12)
          .preferredColorScheme(.light)
      }
      .accessibilityLabel(text)
  }
}

/// The name of a setting, with an i after it if there is more to tell.
struct SettingLabel: View {
  let title: String
  var info: String? = nil
  var weight = Font.Weight.semibold

  var body: some View {
    HStack(spacing: 2) {
      Text(title)
        .font(.system(size: 12.5, weight: weight))
      if let info { InfoDot(info) }
    }
    .frame(minHeight: 18)
  }
}

/// The same way into the settings, beside the name of what is chosen, for those who do not look down there.
struct CustomizeButton: View {
  let look: ThemeLook
  @Binding var open: Bool
  @State private var hovering = false
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  var body: some View {
    Button {
      withAnimation(reduceMotion ? nil : .spring(duration: 0.42, bounce: 0.1)) { open.toggle() }
    } label: {
      SwatchFan(side: 17)
        .frame(width: 30, height: 30)
        .background(Circle().fill(open || hovering ? look.accent.opacity(0.22) : look.tile))
        .overlay(Circle().strokeBorder(open ? look.accent : .clear, lineWidth: 1.5))
        .contentShape(Circle())
    }
    .buttonStyle(.plain)
    .onHover { hovering = $0 }
    .help(CatLang.tr("desk.customize"))
    .accessibilityLabel(CatLang.tr("desk.customize"))
    .accessibilityAddTraits(open ? .isSelected : [])
  }
}

private struct DeskButton<Icon: View>: View {
  let title: String
  let look: ThemeLook
  let slide: () -> Void
  @ViewBuilder let icon: Icon
  @State private var hovering = false

  var body: some View {
    Button(action: slide) {
      HStack(spacing: 7) {
        icon
        Text(title)
          .font(.system(size: 13, weight: .semibold))
          .lineLimit(1)
          .fixedSize()
      }
      .foregroundStyle(hovering ? .black : look.softText)
      .padding(.horizontal, 16)
      .floating()
    }
    .buttonStyle(.plain)
    .onHover { hovering = $0 }
  }
}

extension View {
  /// Over the list, which shines through.
  fileprivate func floating() -> some View {
    frame(height: 42)
      .background(Capsule().fill(.white.opacity(0.55)))
      .background(.ultraThinMaterial, in: Capsule())
      .overlay(Capsule().strokeBorder(.black.opacity(0.07), lineWidth: 1))
      .shadow(color: .black.opacity(0.08), radius: 8, y: 2)
      .contentShape(Capsule())
  }
}

/// Settings in parts: an icon for each on the left, and the chosen one beside them.
struct PartedSettings<Part: Hashable, Content: View>: View {
  struct Item {
    let part: Part
    let title: String
    let icon: StudioIcon
  }
  let look: ThemeLook
  /// Parts that belong together, with a line between one group and the next.
  let groups: [[Item]]
  @Binding var part: Part
  let reset: () -> Void
  @ViewBuilder let content: Content
  @Environment(\.isNarrow) private var narrow

  var body: some View {
    HStack(spacing: 0) {
      VStack(spacing: 1) {
        ForEach(groups.indices, id: \.self) { i in
          if i > 0 {
            Rectangle()
              .fill(.black.opacity(0.1))
              .frame(width: 26, height: 1)
              .padding(.vertical, 4)
          }
          ForEach(groups[i], id: \.part) { item in
            IconTab(icon: item.icon, title: item.title, look: look, active: item.part == part) { part = item.part }
          }
        }
        Spacer(minLength: 0)
      }
      .padding(.top, 10)
      .frame(width: narrow ? 54 : 66)
      .zIndex(1)  // the names lie over the settings

      Rectangle()
        .fill(.black.opacity(0.08))
        .frame(width: 1)

      VStack(spacing: 0) {
        HStack {
          Text(groups.joined().first { $0.part == part }?.title ?? "")
            .font(.system(size: 15, weight: .bold))
            .lineLimit(1)
            .minimumScaleFactor(0.8)
          Spacer(minLength: 4)
          Button(action: reset) {
            if narrow {
              Image(systemName: "arrow.counterclockwise")
            } else {
              Label(CatLang.tr("action.default"), systemImage: "arrow.counterclockwise")
            }
          }
          .buttonStyle(PlayfulPillButtonStyle(look: look, customFill: look.tile))
          .help(CatLang.tr("action.default"))
          .accessibilityLabel(CatLang.tr("action.default"))
        }
        .padding(.horizontal, narrow ? 12 : 16)
        .padding(.top, 10)
        .padding(.bottom, 6)

        ScrollView {
          content
            .padding(.horizontal, narrow ? 12 : 16)
            .padding(.top, 4)
            .padding(.bottom, 64)  // clear of the button that floats there
            .frame(maxWidth: .infinity, alignment: .leading)
        }
        .id(part)
      }
    }
    .background(RoundedRectangle(cornerRadius: 18).fill(look.card))
    .clipShape(RoundedRectangle(cornerRadius: 18))
  }
}

enum StudioGrid {
  /// Small pictures to choose from.
  static let tiles = [GridItem(.adaptive(minimum: 86, maximum: 130), spacing: 6)]
}

/// The list under the card: as many in a row as there is room for.
enum ChoiceGrid {
  static let columns = [GridItem(.adaptive(minimum: 120), spacing: 14)]
  static let spacing: CGFloat = 14
}

/// A choice in the list under the card: its picture on a plate, its name below.
struct ChoiceTile<Picture: View>: View {
  let title: String
  let look: ThemeLook
  let active: Bool
  let choose: () -> Void
  @ViewBuilder let picture: Picture
  @State private var hovering = false

  var body: some View {
    Button(action: choose) {
      VStack(spacing: 6) {
        picture
          .scaleEffect(hovering ? 1.12 : 1)
          .animation(.spring(duration: 0.35, bounce: 0.1), value: hovering)
          .frame(maxWidth: .infinity)
          .frame(height: 104)
          .background(RoundedRectangle(cornerRadius: 14).fill(active ? look.accent.opacity(0.1) : look.plate))
          .overlay(RoundedRectangle(cornerRadius: 14).strokeBorder(active ? look.accent : .clear, lineWidth: 2))
        Text(title)
          .font(.system(size: 12, weight: active ? .bold : .medium))
          .lineLimit(1)
          .minimumScaleFactor(0.8)
      }
      .contentShape(Rectangle())
    }
    .buttonStyle(.plain)
    .onHover { hovering = $0 }
    .help(title)
    .accessibilityLabel(title)
    .accessibilityAddTraits(active ? .isSelected : [])
  }
}

/// Names a group of the list.
struct ChoiceHeading: View {
  let title: String

  var body: some View {
    Text(title)
      .font(.system(size: 14, weight: .semibold))
      .frame(maxWidth: .infinity, alignment: .leading)
      .padding(.top, 6)
      .accessibilityAddTraits(.isHeader)
  }
}

/// All there is to choose from, fading out towards the top and the bottom, with the field to search in floating over it.
struct ChoiceList<Content: View>: View {
  let look: ThemeLook
  let prompt: String
  @Binding var search: String
  let isEmpty: Bool
  /// What to bring into view when the list appears.
  let chosen: String
  @ViewBuilder let content: Content
  @Environment(\.isNarrow) private var narrow

  var body: some View {
    ScrollViewReader { proxy in
      ZStack(alignment: .bottom) {
        if isEmpty {
          Text(CatLang.tr("gallery.nothing"))
            .font(.system(size: 12.5))
            .foregroundStyle(look.softText)
            .frame(maxWidth: .infinity, maxHeight: .infinity)
        } else {
          ScrollView {
            LazyVGrid(columns: ChoiceGrid.columns, spacing: ChoiceGrid.spacing) { content }
              .padding(.top, 10)
              .padding(.bottom, 62)
          }
          .mask {
            VStack(spacing: 0) {
              LinearGradient(colors: [.clear, .black], startPoint: .top, endPoint: .bottom).frame(height: 12)
              Color.black
              LinearGradient(colors: [.black, .black.opacity(0.12)], startPoint: .top, endPoint: .bottom).frame(height: 74)
            }
          }
          .onAppear {
            DispatchQueue.main.async { proxy.scrollTo(chosen, anchor: .center) }
          }
          .onChange(of: narrow) {
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.45) {
              withAnimation(.easeOut(duration: 0.2)) { proxy.scrollTo(chosen, anchor: .center) }
            }
          }
        }
        // there the way back takes its place, unless something is searched for
        if !narrow || !search.isEmpty { field.padding(.bottom, narrow ? 48 : 0) }
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
  }

  private var field: some View {
    HStack(spacing: 9) {
      Image(systemName: "magnifyingglass")
        .font(.system(size: 13, weight: .medium))
        .foregroundStyle(look.softText)
      TextField(prompt, text: $search)
        .textFieldStyle(.plain)
        .font(.system(size: 13.5))
      if !search.isEmpty {
        Button {
          search = ""
        } label: {
          Image(systemName: "xmark.circle.fill")
            .font(.system(size: 13))
            .foregroundStyle(look.softText)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(CatLang.tr("search.clear"))
      }
    }
    .padding(.horizontal, 17)
    .floating()
    .frame(maxWidth: 460)
    .padding(.horizontal, 6)
    .padding(.bottom, 6)
  }
}
