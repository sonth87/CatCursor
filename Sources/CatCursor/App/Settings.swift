import AppKit
import SwiftUI
import WebKit

/// Centered wrapping flow layout for the 17 animation preview pills.
struct WrappingFlowLayout: Layout {
  var spacing: CGFloat = 6

  private func computeLayout(maxWidth: CGFloat, subviews: Subviews) -> (CGSize, [CGRect]) {
    var rows: [[(Int, CGSize)]] = [[]]
    var currentX: CGFloat = 0
    for (idx, sub) in subviews.enumerated() {
      let sz = sub.sizeThatFits(.unspecified)
      if currentX + sz.width > maxWidth, currentX > 0 {
        rows.append([])
        currentX = 0
      }
      rows[rows.count - 1].append((idx, sz))
      currentX += sz.width + spacing
    }
    var frames = [CGRect](repeating: .zero, count: subviews.count)
    var y: CGFloat = 0
    for row in rows where !row.isEmpty {
      let rowWidth = row.reduce(0) { $0 + $1.1.width } + spacing * CGFloat(max(0, row.count - 1))
      var x = max(0, (maxWidth - rowWidth) / 2)
      let rowHeight = row.map(\.1.height).max() ?? 0
      for (idx, sz) in row {
        frames[idx] = CGRect(x: x, y: y, width: sz.width, height: sz.height)
        x += sz.width + spacing
      }
      y += rowHeight + spacing
    }
    return (CGSize(width: maxWidth, height: max(0, y - spacing)), frames)
  }

  func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
    computeLayout(maxWidth: proposal.width ?? 460, subviews: subviews).0
  }

  func placeSubviews(
    in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()
  ) {
    let frames = computeLayout(maxWidth: bounds.width, subviews: subviews).1
    for (idx, rect) in frames.enumerated() {
      subviews[idx].place(
        at: CGPoint(x: bounds.minX + rect.minX, y: bounds.minY + rect.minY),
        proposal: ProposedViewSize(rect.size))
    }
  }
}

/// Interactive WebKit stage where the user can drag to rotate 360°, show bones, and test all 17 animations.
struct StagePreviewWebView: NSViewRepresentable {
  let style: CatStyle
  let act: CatPreviewAct
  let actTrigger: Int
  let showBones: Bool
  let toy: CatIdleToy
  @Binding var heading: Double

  func makeCoordinator() -> Coordinator { Coordinator(heading: $heading) }

  func makeNSView(context: Context) -> StageHostView {
    let host = StageHostView()
    host.onRotate = { delta in
      context.coordinator.rotate(by: delta)
    }
    host.web.navigationDelegate = context.coordinator
    if let url = Bundle.main.url(forResource: "overlay", withExtension: "html") {
      host.web.loadFileURL(url, allowingReadAccessTo: url.deletingLastPathComponent())
    }
    return host
  }

  func updateNSView(_ host: StageHostView, context: Context) {
    context.coordinator.sync(
      web: host.web, style: style, act: act, actTrigger: actTrigger,
      heading: heading, showBones: showBones, toy: toy)
  }

  final class StageHostView: NSView {
    let web = WKWebView(frame: .zero, configuration: .drawing)
    var onRotate: ((Double) -> Void)?

    override init(frame frameRect: NSRect) {
      super.init(frame: frameRect)
      web.setValue(false, forKey: "drawsBackground")
      addSubview(web)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { fatalError() }

    override func layout() {
      super.layout()
      web.frame = bounds
    }

    override func hitTest(_ point: NSPoint) -> NSView? {
      bounds.contains(point) ? self : nil
    }

    override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }
    override var mouseDownCanMoveWindow: Bool { false }

    override func mouseDragged(with event: NSEvent) {
      onRotate?(Double(event.deltaX) * 0.015)
    }
  }

  @MainActor
  final class Coordinator: NSObject, WKNavigationDelegate {
    @Binding var heading: Double
    var ready = false
    var pendingJS = ""
    var lastTrigger = -1

    init(heading: Binding<Double>) {
      self._heading = heading
    }

    func rotate(by delta: Double) {
      var next = heading + delta
      while next > .pi { next -= 2 * .pi }
      while next < -.pi { next += 2 * .pi }
      heading = next
    }

    func sync(
      web: WKWebView, style: CatStyle, act: CatPreviewAct, actTrigger: Int,
      heading: Double, showBones: Bool, toy: CatIdleToy
    ) {
      let restart = actTrigger != lastTrigger
      lastTrigger = actTrigger
      let js = """
        stageConfigure({
          style: \(style.toJSONString()),
          act: '\(act.rawValue)',
          restart: \(restart ? "true" : "false"),
          heading: \(String(format: "%.4f", heading)),
          bones: \(showBones ? "true" : "false"),
          toy: '\(toy.rawValue)'
        });
        startStageLoop();
        """
      pendingJS = js
      if ready {
        web.evaluateJavaScript(js, completionHandler: nil)
      }
    }

    func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
      ready = true
      if !pendingJS.isEmpty {
        webView.evaluateJavaScript(pendingJS, completionHandler: nil)
      }
    }
  }
}

/// Language picker popover where every language greets with its own cat meow bubble.
struct CatLanguagePopoverView: View {
  @ObservedObject var model: CatModel
  var onClose: () -> Void

  var body: some View {
    let look = model.look
    VStack(alignment: .leading, spacing: 12) {
      Text(CatLang.tr("language.title"))
        .font(.system(size: 15, weight: .bold))

      LazyVGrid(columns: [GridItem(.flexible(), spacing: 10), GridItem(.flexible(), spacing: 10)], spacing: 10) {
        languageCard(
          code: "",
          meow: (CatLang.matchSystemLanguage() ?? CatLang.english).meow,
          name: CatLang.tr("language.auto"))
        ForEach(CatLang.packs) { pack in
          languageCard(code: pack.id, meow: pack.meow, name: pack.name)
        }
      }
    }
    .padding(16)
    .frame(width: 310)
    .background(look.card)
    .foregroundStyle(.black)
    .preferredColorScheme(.light)
  }

  private func languageCard(code: String, meow: String, name: String) -> some View {
    let selected = model.language == code
    let look = model.look
    return Button {
      model.language = code
      onClose()
    } label: {
      VStack(alignment: .leading, spacing: 4) {
        Text(meow)
          .font(.system(size: 16, weight: .black, design: .rounded))
          .lineLimit(1)
          .minimumScaleFactor(0.65)
          .padding(.horizontal, 10)
          .padding(.bottom, 6)
          .frame(maxWidth: .infinity)
          .frame(height: 42)
          .background(SpeechBubbleShape().fill(selected ? look.accent : .white))
          .overlay(SpeechBubbleShape().stroke(.black.opacity(0.14), lineWidth: 1))
          .foregroundStyle(selected ? look.onAccentInk : .black)

        HStack(spacing: 5) {
          MiniCatFaceView(style: model.currentStyle, side: 20)
          Text(name)
            .font(.system(size: 12, weight: selected ? .bold : .medium))
            .lineLimit(1)
            .minimumScaleFactor(0.75)
        }
      }
      .contentShape(Rectangle())
    }
    .buttonStyle(.plain)
  }
}

/// Full Customize & Settings Studio Window (compatible with legacy `CatSettings()` initializer).
struct CatSettings: View {
  @ObservedObject var model: CatModel
  @ObservedObject var thumbs = CatThumbStore.shared

  @State private var selectedTab: Int = 6  // Start on Cursor tab or switch freely across all 7 tabs
  @State private var stageAct: CatPreviewAct = .idle
  @State private var actTrigger: Int = 0
  @State private var stageHeading: Double = -0.78
  @State private var showBones: Bool = false
  @State private var showLanguagePopover: Bool = false
  @State private var stylePendingDelete: CatStyle?

  init(model: CatModel? = nil, initialTab: Int = 6) {
    self.model = model ?? CatSharedModel.instance
    self._selectedTab = State(initialValue: initialTab)
  }

  private static let tabs: [(key: String, icon: CatPartIconKind)] = [
    ("tab.coat", .coat),
    ("tab.face", .pupilSize),
    ("tab.shape", .ears),
    ("tab.extras", .extras),
    ("tab.sticker", .sticker),
    ("tab.pointer", .pointer),
    ("tab.cursor", .size),
  ]

  private func resetSelectedTabToDefault() {
    switch selectedTab {
    case 0: model.resetCoatToDefault()
    case 1: model.resetFaceToDefault()
    case 2: model.resetShapeToDefault()
    case 3: model.resetExtrasToDefault()
    case 4: model.resetStickerToDefault()
    case 5: model.resetPointerToDefault()
    default: model.resetCursorToDefault()
    }
  }

  var body: some View {
    let look = model.look
    let style = model.currentStyle
    let _ = model.language  // Re-render live when language changes

    VStack(spacing: 0) {
      // Top studio bar
      HStack(spacing: 10) {
        Image(nsImage: thumbs.statusBarIcon(for: style))
          .resizable()
          .interpolation(.high)
          .scaledToFit()
          .frame(width: 28, height: 28)
          .padding(4)
          .background(Circle().fill(look.accent.opacity(0.22)))
          .accessibilityHidden(true)

        Text("Cat Cursor")
          .font(.system(size: 17, weight: .bold, design: .rounded))

        Spacer()

        themeLookSwitcher
        languageButton

        Toggle(isOn: $model.enabled) {
          Text(CatLang.tr(model.enabled ? "state.on" : "state.off"))
            .font(.system(size: 13, weight: .semibold))
        }
        .toggleStyle(PlayfulToggleStyle(look: look, style: style, compact: true))
      }
      .padding(.horizontal, 20)
      .padding(.top, 14)
      .padding(.bottom, 8)

      // Center split: Left live stage + Right 6-tab settings inspector
      HStack(alignment: .top, spacing: 18) {
        // Left Stage + 17 Action Clips
        VStack(spacing: 10) {
          ZStack(alignment: .bottomTrailing) {
            StagePreviewWebView(
              style: style,
              act: stageAct,
              actTrigger: actTrigger,
              showBones: showBones,
              toy: model.idleToy,
              heading: $stageHeading
            )
            .frame(maxWidth: .infinity)
            .frame(height: 312)
            .accessibilityLabel("Cat and pointer preview")

            HStack(spacing: 6) {
              Text(CatLang.tr("stage.turn"))
                .font(.system(size: 11, weight: .medium))
                .foregroundStyle(look.softText)

              Button(CatLang.tr("stage.bones")) {
                showBones.toggle()
              }
              .buttonStyle(PlayfulPillButtonStyle(look: look, isSelected: showBones))
            }
            .padding(.trailing, 4)
            .padding(.bottom, 4)
          }

          WrappingFlowLayout(spacing: 6) {
            ForEach(CatPreviewAct.choices(for: style.species)) { clip in
              Button(clip.label(for: style.species)) {
                stageAct = clip
                actTrigger += 1
                if let sfx = clip.soundEffect {
                  model.playSound(sfx)
                }
              }
              .buttonStyle(PlayfulPillButtonStyle(look: look, isSelected: stageAct == clip))
            }
          }
        }
        .frame(maxWidth: .infinity)

        // Right 7-Tab Configuration Card
        VStack(alignment: .leading, spacing: 8) {
          HStack(spacing: 5) {
            ForEach(Array(Self.tabs.enumerated()), id: \.offset) { idx, tab in
              let active = selectedTab == idx
              Button {
                selectedTab = idx
              } label: {
                CatPartIconView(kind: tab.icon, progress: 0.62, style: style, side: 30)
                  .frame(maxWidth: .infinity)
                  .frame(height: 42)
                  .background(
                    RoundedRectangle(cornerRadius: 13)
                      .fill(active ? look.accent : look.card)
                  )
                  .contentShape(Rectangle())
              }
              .buttonStyle(.plain)
              .help(CatLang.tr(tab.key, for: style.species))
              .accessibilityLabel(CatLang.tr(tab.key, for: style.species))
              .accessibilityAddTraits(active ? .isSelected : [])
            }
          }

          VStack(alignment: .leading, spacing: 0) {
            HStack(alignment: .center, spacing: 8) {
              Text(CatLang.tr(Self.tabs[selectedTab].key, for: style.species))
                .font(.system(size: 15, weight: .bold))
              Spacer()
              Button {
                resetSelectedTabToDefault()
              } label: {
                HStack(spacing: 4) {
                  Image(systemName: "arrow.counterclockwise")
                    .font(.system(size: 10.5, weight: .semibold))
                  Text(CatLang.tr("action.default"))
                }
              }
              .buttonStyle(PlayfulPillButtonStyle(look: look, customFill: look.tile))
              .help(CatLang.tr("action.default"))
            }
            .padding(.horizontal, 14)
            .padding(.top, 10)
            .padding(.bottom, 4)

            ScrollView {
              Group {
                if selectedTab == 5 {
                  CatPointerTabView(model: model)
                } else if selectedTab == 6 {
                  CatCursorTabView(
                    model: model,
                    onPreviewToy: {
                      stageAct = .play
                      actTrigger += 1
                    })
                } else {
                  CatStyleEditorTabView(
                    model: model,
                    tab: selectedTab,
                    onPreviewTalk: {
                      stageAct = .meow
                      actTrigger += 1
                      model.playSound(.meow)
                    },
                    onPreviewPower: {
                      if stageAct != .run {
                        stageAct = .run
                        actTrigger += 1
                      }
                    })
                }
              }
              .padding(14)
            }
            .id(selectedTab)
          }
          .frame(maxHeight: .infinity)
          .background(RoundedRectangle(cornerRadius: 16).fill(look.card))
        }
        .frame(width: 368)
      }
      .padding(.horizontal, 20)

      // Bottom Styles Gallery
      stylesGallerySection
        .padding(.top, 12)
    }
    .frame(minWidth: 910, minHeight: 713)
    .background(look.page)
    .foregroundStyle(.black)
    .preferredColorScheme(.light)
    .tint(look.accent)
    .confirmationDialog(
      CatLang.tr("delete.ask", ["name": stylePendingDelete?.displayTitle ?? ""]),
      isPresented: Binding(
        get: { stylePendingDelete != nil },
        set: { if !$0 { stylePendingDelete = nil } }
      )
    ) {
      Button(CatLang.tr("delete.title"), role: .destructive) {
        if let target = stylePendingDelete {
          model.deleteStyle(target)
        }
        stylePendingDelete = nil
      }
    } message: {
      Text(CatLang.tr("delete.warning"))
    }
  }

  private var themeLookSwitcher: some View {
    HStack(spacing: 2) {
      ForEach(ThemeLook.allCases) { item in
        let active = model.look == item
        Button {
          withAnimation(.easeOut(duration: 0.16)) {
            model.look = item
          }
        } label: {
          Group {
            if item == .yarn {
              YarnBallIcon(side: 22)
            } else {
              CatPartIconView(kind: .ears, progress: 0.8, style: model.currentStyle, side: 24)
            }
          }
          .frame(width: 36, height: 28)
          .background(
            Capsule()
              .fill(active ? .white : .clear)
              .shadow(color: .black.opacity(active ? 0.18 : 0), radius: 1.5, y: 0.5)
          )
          .contentShape(Capsule())
        }
        .buttonStyle(.plain)
        .help("\(CatLang.tr("look.title")): \(CatLang.tr("look.\(item.rawValue)"))")
      }
    }
    .padding(2)
    .background(Capsule().fill(.black.opacity(0.08)))
  }

  private var languageButton: some View {
    let pack = CatLang.currentPack
    return Button {
      showLanguagePopover.toggle()
    } label: {
      HStack(spacing: 6) {
        Text(pack.meow)
          .font(.system(size: 11.5, weight: .black, design: .rounded))
          .lineLimit(1)
          .padding(.horizontal, 9)
          .padding(.bottom, 6)
          .frame(height: 28)
          .background(SpeechBubbleShape().fill(.white))
          .overlay(SpeechBubbleShape().stroke(.black.opacity(0.14), lineWidth: 1))
          .offset(y: 2)

        Text(pack.name)
          .font(.system(size: 13, weight: .semibold))
          .lineLimit(1)
      }
      .fixedSize()
      .contentShape(Rectangle())
    }
    .buttonStyle(.plain)
    .padding(.horizontal, 4)
    .popover(isPresented: $showLanguagePopover, arrowEdge: .bottom) {
      CatLanguagePopoverView(model: model) {
        showLanguagePopover = false
      }
    }
  }

  private var stylesGallerySection: some View {
    let look = model.look
    let current = model.currentStyle
    return VStack(alignment: .leading, spacing: 6) {
      HStack(spacing: 8) {
        Text(CatLang.tr("gallery.title"))
          .font(.system(size: 13, weight: .bold))
        Spacer()
        Button(CatLang.tr("gallery.surprise")) {
          model.addStyle(.random(species: current.species))
        }
        .buttonStyle(PlayfulPillButtonStyle(look: look))

        Button(CatLang.tr("gallery.copy")) {
          model.duplicateCurrentStyle()
        }
        .buttonStyle(PlayfulPillButtonStyle(look: look))

        if !current.isBuiltin {
          Button(CatLang.tr("gallery.delete")) {
            stylePendingDelete = current
          }
          .buttonStyle(PlayfulPillButtonStyle(look: look))
        }
      }
      .padding(.horizontal, 20)

      ScrollViewReader { proxy in
        // The signs of the zodiac: a press brings that kind of animal into view
        ScrollView(.horizontal, showsIndicators: false) {
          HStack(spacing: 4) {
            if let mine = model.customStyles.last {
              signChip(CatLang.tr("sign.mine"), active: !current.isBuiltin) {
                withAnimation { proxy.scrollTo(mine.id, anchor: .leading) }
              }
            }
            ForEach(CatSpecies.Family.allCases, id: \.order) { sign in  // not by name: "tiger" is a style, too
              signChip(sign.label, active: current.isBuiltin && current.species.family == sign) {
                guard let first = CatStyle.zodiac.first(where: { $0.species.family == sign }) else { return }
                withAnimation { proxy.scrollTo(first.id, anchor: .leading) }
              }
            }
          }
          .padding(.horizontal, 20)
          .background(WheelAcross())
        }

        ScrollView(.horizontal, showsIndicators: false) {
          HStack(spacing: 8) {
            ForEach(model.allDisplayStyles) { item in
              let selected = item.id == model.selectedStyleId
              Button {
                model.selectedStyleId = item.id
              } label: {
                VStack(spacing: 3) {
                  Image(nsImage: thumbs.image(for: item, side: 76))
                    .resizable()
                    .interpolation(.high)
                    .scaledToFit()
                    .frame(width: 74, height: 68)
                  Text(item.displayTitle)
                    .font(.system(size: 11, weight: selected ? .bold : .medium))
                    .lineLimit(1)
                    .frame(width: 78)
                    .foregroundStyle(selected ? look.onAccentInk : .black)
                }
                .padding(.vertical, 6)
                .padding(.horizontal, 4)
                .background(
                  RoundedRectangle(cornerRadius: 12)
                    .fill(selected ? look.accent : look.card)
                )
                .contentShape(Rectangle())
              }
              .buttonStyle(.plain)
              .accessibilityLabel(item.displayTitle)
              .accessibilityAddTraits(selected ? .isSelected : [])
              .overlay(alignment: .topTrailing) { InviteBadge(model: model, style: item) }
              .id(item.id)
            }
          }
          .padding(.horizontal, 20)
          .padding(.bottom, 16)
          .background(WheelAcross())
        }
        .onAppear {
          DispatchQueue.main.async {
            proxy.scrollTo(model.selectedStyleId, anchor: .center)
          }
        }
        .onChange(of: model.selectedStyleId) { _, newId in
          withAnimation {
            proxy.scrollTo(newId, anchor: .center)
          }
        }
      }
    }
  }
}

extension CatSettings {
  fileprivate func signChip(_ title: String, active: Bool, action: @escaping () -> Void) -> some View {
    Button(action: action) {
      Text(title)
        .font(.system(size: 11.5, weight: active ? .bold : .medium))
        .lineLimit(1)
        .fixedSize()
        .padding(.horizontal, 10)
        .frame(height: 22)
        .background(Capsule().fill(active ? model.look.accent : model.look.card))
        .foregroundStyle(active ? model.look.onAccentInk : .black)
        .contentShape(Capsule())
    }
    .buttonStyle(.plain)
    .accessibilityAddTraits(active ? .isSelected : [])
  }
}

// MARK: - Tabs 0..4: Appearance, Face, Shape, Extras, Sticker

private struct CatStyleEditorTabView: View {
  @ObservedObject var model: CatModel
  @ObservedObject var thumbs = CatThumbStore.shared
  let tab: Int
  var onPreviewTalk: () -> Void
  var onPreviewPower: () -> Void

  private func styleBinding<T>(_ keyPath: WritableKeyPath<CatStyle, T>) -> Binding<T> {
    Binding(
      get: { model.currentStyle[keyPath: keyPath] },
      set: { newVal in model.editCurrentStyle { $0[keyPath: keyPath] = newVal } }
    )
  }

  private func slider(
    _ titleKey: String, _ icon: CatPartIconKind, _ keyPath: WritableKeyPath<CatStyle, Double>,
    _ range: ClosedRange<Double>
  ) -> some View {
    PlayfulSlider(
      label: CatLang.tr(titleKey, for: model.currentStyle.species),
      iconKind: icon,
      look: model.look,
      style: model.currentStyle,
      range: range,
      value: styleBinding(keyPath)
    )
  }

  private func swatch(_ titleKey: String, _ keyPath: WritableKeyPath<CatStyle, String>) -> some View {
    ColorSwatchBar(
      label: CatLang.tr(titleKey, for: model.currentStyle.species), look: model.look, hex: styleBinding(keyPath))
  }

  private func pictureTile(
    _ picture: CatStyle, title: String, active: Bool, action: @escaping () -> Void
  ) -> some View {
    let look = model.look
    return Button(action: action) {
      VStack(spacing: 2) {
        Image(nsImage: thumbs.image(for: picture, side: 56))
          .resizable()
          .interpolation(.high)
          .scaledToFit()
          .frame(width: 48, height: 48)
        Text(title)
          .font(.system(size: 10.5, weight: active ? .bold : .medium))
          .lineLimit(2)
          .multilineTextAlignment(.center)
          .minimumScaleFactor(0.8)
          .foregroundStyle(active ? look.onAccentInk : .black)
      }
      .padding(5)
      .frame(maxWidth: .infinity, minHeight: 74)
      .background(RoundedRectangle(cornerRadius: 10).fill(active ? look.accent : look.tile))
      .contentShape(Rectangle())
    }
    .buttonStyle(.plain)
    .accessibilityAddTraits(active ? .isSelected : [])
  }

  /// Random coats the user kept: press to wear one again.
  private var savedPatternGrid: some View {
    let s = model.currentStyle
    return VStack(alignment: .leading, spacing: 6) {
      Text(CatLang.tr("pattern.savedTitle"))
        .font(.system(size: 12.5, weight: .semibold))
      LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 6), count: 3), spacing: 6) {
        ForEach(model.savedPatterns) { kept in
          var picture = s
          let _ = {
            picture.id = kept.id
            picture.pattern = .random
            picture.patternSeed = kept.seed
            picture.fur = kept.fur
            picture.fur2 = kept.fur2
            picture.inner = kept.inner
          }()
          pictureTile(picture, title: kept.name, active: model.isShowing(kept)) {
            model.applyPattern(kept)
          }
          .overlay(alignment: .topTrailing) {
            Button {
              model.deletePattern(kept)
            } label: {
              Image(systemName: "xmark.circle.fill")
                .font(.system(size: 13))
                .symbolRenderingMode(.palette)
                .foregroundStyle(.white, .black.opacity(0.5))
                .padding(3)
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            .help(CatLang.tr("pattern.forget"))
            .accessibilityLabel(CatLang.tr("pattern.forget"))
          }
        }
      }
    }
  }

  var body: some View {
    let s = model.currentStyle
    let look = model.look

    VStack(alignment: .leading, spacing: 14) {
      switch tab {
      case 0:  // Coat
        VStack(alignment: .leading, spacing: 5) {
          Text(CatLang.tr("edit.name"))
            .font(.system(size: 12.5, weight: .semibold))
          TextField(
            CatLang.tr("edit.name"),
            text: Binding(
              get: { s.displayTitle },
              set: { val in
                if val != s.displayTitle {
                  model.editCurrentStyle { $0.name = val }
                }
              }
            )
          )
          .textFieldStyle(.plain)
          .font(.system(size: 13))
          .padding(.horizontal, 10)
          .frame(height: 32)
          .background(RoundedRectangle(cornerRadius: 10).fill(.white))
          .overlay(RoundedRectangle(cornerRadius: 10).stroke(.black.opacity(0.16), lineWidth: 1))

          if s.isBuiltin {
            Text(CatLang.tr("edit.copyNote"))
              .font(.system(size: 11))
              .foregroundStyle(.black.opacity(0.6))
          }
        }

        // Visual pattern selector
        VStack(alignment: .leading, spacing: 6) {
          Text(CatLang.tr("edit.pattern", for: s.species))
            .font(.system(size: 12.5, weight: .semibold))
          LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 6), count: 3), spacing: 6) {
            ForEach(s.species.patterns) { pat in
              let active = s.pattern == pat
              var previewStyle = s
              let _ = {
                previewStyle.pattern = pat
                previewStyle.ensureContrast()
              }()
              Button {
                if pat == .random {
                  model.rollRandomPattern()
                } else {
                  model.editCurrentStyle { target in
                    target.pattern = pat
                    if pat != .solid { target.ensureContrast() }
                  }
                }
              } label: {
                VStack(spacing: 2) {
                  Image(nsImage: thumbs.image(for: previewStyle, side: 56))
                    .resizable()
                    .interpolation(.high)
                    .scaledToFit()
                    .frame(width: 48, height: 48)
                  Text(CatLang.tr("pattern.\(pat.rawValue)", for: s.species))
                    .font(.system(size: 10.5, weight: active ? .bold : .medium))
                    .lineLimit(2)
                    .multilineTextAlignment(.center)
                    .minimumScaleFactor(0.8)
                    .foregroundStyle(active ? look.onAccentInk : .black)
                }
                .padding(5)
                .frame(maxWidth: .infinity, minHeight: 74)
                .background(RoundedRectangle(cornerRadius: 10).fill(active ? look.accent : look.tile))
                .overlay(alignment: .topTrailing) {
                  if pat == .random {
                    Image(systemName: "dice.fill")
                      .font(.system(size: 11, weight: .semibold))
                      .foregroundStyle(active ? look.onAccentInk : look.softText)
                      .padding(5)
                  }
                }
                .contentShape(Rectangle())
              }
              .buttonStyle(.plain)
              .help(pat == .random ? CatLang.tr("pattern.randomHelp") : pat.label)
              .accessibilityAddTraits(active ? .isSelected : [])
            }
          }

          if s.pattern == .random {
            HStack(spacing: 6) {
              Button {
                model.rollRandomPattern()
              } label: {
                Label(CatLang.tr("pattern.reroll"), systemImage: "dice.fill")
              }
              .buttonStyle(PlayfulPillButtonStyle(look: look, customFill: look.tile))

              Button {
                model.saveCurrentPattern()
              } label: {
                Label(
                  CatLang.tr(model.currentPatternIsSaved ? "pattern.isSaved" : "pattern.save"),
                  systemImage: model.currentPatternIsSaved ? "checkmark" : "square.and.arrow.down")
              }
              .buttonStyle(PlayfulPillButtonStyle(look: look, isSelected: !model.currentPatternIsSaved))
              .disabled(model.currentPatternIsSaved)
            }
            Text(CatLang.tr("pattern.randomNote"))
              .font(.system(size: 11))
              .foregroundStyle(.black.opacity(0.6))
              .fixedSize(horizontal: false, vertical: true)
          }
        }

        if !model.savedPatterns.isEmpty { savedPatternGrid }

        swatch("edit.mainColour", \.fur)
        if s.pattern != .solid || ![.cat, .dog].contains(s.species.family) {
          swatch("edit.secondColour", \.fur2)
        }
        if s.species != .crab {
          swatch("edit.insideEars", \.inner)
        }

      case 1:  // Face
        slider("edit.eyeSize", .eyeSize, \.eyeSize, 0.6...1.4)
        if s.species.family != .vehicle { slider("edit.pupilSize", .pupilSize, \.pupilSize, 0.3...0.95) }
        swatch("edit.eyeLeft", \.eye)
        if s.species.family != .vehicle { swatch("edit.eyeRight", \.eyeRight) }
        swatch("edit.pupils", \.pupil)
        if s.species == .cat {
          Toggle(isOn: styleBinding(\.nose)) {
            Text(CatLang.tr("edit.nose"))
              .font(.system(size: 12.5, weight: .semibold))
          }
          .toggleStyle(PlayfulToggleStyle(look: look, style: s))
        }

      case 2:  // Shape
        if !s.species.earStyles.isEmpty {
          VStack(alignment: .leading, spacing: 6) {
            Text(CatLang.tr("edit.earStyle"))
              .font(.system(size: 12.5, weight: .semibold))
            LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 6), count: 3), spacing: 6) {
              ForEach(s.species.earStyles) { kind in
                let active = s.earStyle == kind
                var previewStyle = s
                let _ = { previewStyle.earStyle = kind }()
                pictureTile(previewStyle, title: kind.label, active: active) {
                  model.editCurrentStyle { $0.earStyle = kind }
                }
              }
            }
          }
        }
        slider("edit.body", .body, \.chub, 0.8...1.35)
        if s.species == .crab {
          slider("edit.crabEyes", .eyeSize, \.head, 0.8...1.25)
          slider("edit.crabStalks", .pupilSize, \.ears, 0.55...1.45)
          slider("edit.crabClaws", .extras, \.tail, 0.4...1.35)
        } else {
          slider("edit.head", .head, \.head, 0.8...1.25)
          if s.species != .snake { slider("edit.ears", .ears, \.ears, 0.55...1.45) }
          if s.species.hasTail { slider("edit.tail", .tail, \.tail, 0.4...1.35) }
          if s.species.hasFluff { slider("edit.fluff", .fluff, \.fluff, 0.7...2.4) }
        }

      case 3:  // Extras (Accessories & Trail Powers)
        VStack(alignment: .leading, spacing: 6) {
          Text(CatLang.tr("edit.wearing", for: s.species))
            .font(.system(size: 12.5, weight: .semibold))
          LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 6), count: 3), spacing: 6) {
            ForEach(CatAccessory.choices(for: s.species)) { acc in
              let active = s.accessory == acc
              var previewStyle = s
              let _ = { previewStyle.accessory = acc }()
              Button {
                model.editCurrentStyle { $0.accessory = acc }
              } label: {
                VStack(spacing: 2) {
                  Image(nsImage: thumbs.image(for: previewStyle, side: 56))
                    .resizable()
                    .interpolation(.high)
                    .scaledToFit()
                    .frame(width: 48, height: 48)
                  Text(acc.label)
                    .font(.system(size: 10.5, weight: active ? .bold : .medium))
                    .lineLimit(2)
                    .multilineTextAlignment(.center)
                    .foregroundStyle(active ? look.onAccentInk : .black)
                }
                .padding(5)
                .frame(maxWidth: .infinity, minHeight: 74)
                .background(RoundedRectangle(cornerRadius: 10).fill(active ? look.accent : look.tile))
                .contentShape(Rectangle())
              }
              .buttonStyle(.plain)
            }
          }
        }

        if s.accessory.hasColour {
          swatch("edit.itsColour", \.accessoryColor)
        }

        VStack(alignment: .leading, spacing: 6) {
          Text(CatLang.tr("edit.power"))
            .font(.system(size: 12.5, weight: .semibold))
          LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 6), count: 4), spacing: 6) {
            ForEach(CatPower.allCases) { pwr in
              let active = s.power == pwr
              Button {
                model.editCurrentStyle { $0.power = pwr }
                if pwr != .none { onPreviewPower() }
              } label: {
                VStack(spacing: 4) {
                  if let picture = thumbs.powerImage(pwr, for: s) {
                    Image(nsImage: picture)
                      .resizable()
                      .interpolation(.high)
                      .scaledToFit()
                      .frame(width: 50, height: 42)
                  } else {
                    Image(systemName: pwr.symbol)
                      .font(.system(size: 19, weight: .semibold))
                      .foregroundStyle(active ? look.onAccentInk : .black.opacity(0.45))
                      .frame(height: 42)
                  }
                  Text(pwr.label)
                    .font(.system(size: 10, weight: active ? .bold : .medium))
                    .lineLimit(2)
                    .multilineTextAlignment(.center)
                    .minimumScaleFactor(0.75)
                    .foregroundStyle(active ? look.onAccentInk : .black)
                }
                .padding(5)
                .frame(maxWidth: .infinity, minHeight: 64)
                .background(RoundedRectangle(cornerRadius: 10).fill(active ? look.accent : look.tile))
                .contentShape(Rectangle())
              }
              .buttonStyle(.plain)
            }
          }
        }

        if s.power != .none {
          ColorSwatchBar(
            label: CatLang.tr("edit.powerColour"), look: look, hex: styleBinding(\.powerColor),
            natural: CatLang.tr("edit.powerNatural"))
          PlayfulSlider(
            label: CatLang.tr("edit.powerOpacity"),
            iconKind: .opacity,
            look: look,
            style: s,
            range: 0.1...1.0,
            value: Binding(
              get: { s.powerOpacity },
              set: { v in
                model.editCurrentStyle { $0.powerOpacity = v }
                onPreviewPower()
              }
            )
          )
          PlayfulSlider(
            label: CatLang.tr("edit.powerDensity"),
            iconKind: .density,
            look: look,
            style: s,
            range: 0.25...2.0,
            value: Binding(
              get: { s.powerDensity },
              set: { v in
                model.editCurrentStyle { $0.powerDensity = v }
                onPreviewPower()
              }
            )
          )
          PlayfulSlider(
            label: CatLang.tr("edit.powerLength"),
            iconKind: .tail,
            look: look,
            style: s,
            range: 0.4...2.0,
            value: Binding(
              get: { s.powerLength },
              set: { v in
                model.editCurrentStyle { $0.powerLength = v }
                onPreviewPower()
              }
            )
          )
          PlayfulSlider(
            label: CatLang.tr("edit.powerScale"),
            iconKind: .fluff,
            look: look,
            style: s,
            range: 0.5...1.8,
            value: Binding(
              get: { s.powerScale },
              set: { v in
                model.editCurrentStyle { $0.powerScale = v }
                onPreviewPower()
              }
            )
          )
        }

      default:  // Tab 4: Sticker & Speech Bubble
        slider("edit.edgeWidth", .sticker, \.outlineWidth, 0.0...2.0)
        swatch("edit.edgeColour", \.outline)

        VStack(alignment: .leading, spacing: 5) {
          Text(CatLang.tr("edit.says"))
            .font(.system(size: 12.5, weight: .semibold))
          HStack(spacing: 6) {
            TextField(
              s.species.localizedWord,
              text: Binding(
                get: { s.word },
                set: { val in
                  let trimmed = String(val.prefix(12))
                  if trimmed != s.word {
                    model.editCurrentStyle { $0.word = trimmed }
                  }
                }
              )
            )
            .textFieldStyle(.plain)
            .font(.system(size: 13, weight: .semibold, design: .rounded))
            .padding(.horizontal, 10)
            .frame(height: 32)
            .background(RoundedRectangle(cornerRadius: 10).fill(.white))
            .overlay(RoundedRectangle(cornerRadius: 10).stroke(.black.opacity(0.16), lineWidth: 1))
            .onSubmit { onPreviewTalk() }

            Button {
              onPreviewTalk()
            } label: {
              Image(systemName: "bubble.left.and.bubble.right.fill")
                .font(.system(size: 12, weight: .semibold))
                .frame(width: 32, height: 32)
                .background(RoundedRectangle(cornerRadius: 10).fill(look.tile))
            }
            .buttonStyle(.plain)
            .help(CatLang.tr("move.meow", for: s.species))
          }
        }

        swatch("edit.hearts", \.accent)
      }
    }
    .frame(maxWidth: .infinity, alignment: .leading)
  }
}

// MARK: - Tab 5: Pointer (simple shapes, packs from Fletch) and click effects

private struct CatPointerTabView: View {
  @ObservedObject var model: CatModel
  @State private var clicks = 0

  private var pack: PointerPack? { PointerPacks.pack(model.pointerPack) }

  var body: some View {
    let look = model.look

    VStack(alignment: .leading, spacing: 13) {
      Toggle(isOn: $model.hideCursor) {
        Text(CatLang.tr("cursor.hideArrow"))
          .font(.system(size: 12.5, weight: .semibold))
      }
      .toggleStyle(PlayfulToggleStyle(look: look, style: model.currentStyle))

      preview

      VStack(alignment: .leading, spacing: 13) {
        shapes
        PointerPackGallery(model: model)
        fineTuning
      }
      .opacity(model.hideCursor ? 1.0 : 0.55)

      Divider()

      effects
    }
    .frame(maxWidth: .infinity, alignment: .leading)
  }

  /// Half light, half dark. A click plays the effect.
  private var preview: some View {
    VStack(alignment: .leading, spacing: 5) {
      Text(CatLang.tr("pointer.preview"))
        .font(.system(size: 11.5, weight: .medium))
        .foregroundStyle(.black.opacity(0.62))

      ZStack {
        HStack(spacing: 0) {
          Color.white
          Color(white: 0.16)
        }
        ClickEffectPreview(effect: model.clickEffect, hex: model.clickHex, size: model.clickSize * 0.62, trigger: clicks)
        pointer
          .allowsHitTesting(false)
      }
      .frame(height: 150)
      .clipShape(RoundedRectangle(cornerRadius: 12))
      .overlay(
        RoundedRectangle(cornerRadius: 12)
          .stroke(.black.opacity(0.12), lineWidth: 1)
      )
      .contentShape(RoundedRectangle(cornerRadius: 12))
      .onTapGesture { clicks += 1 }
    }
  }

  @ViewBuilder private var pointer: some View {
    if model.pointerStyle != .none, let pack,
      let sprite = PointerPacks.sprite(pack, .arrow, color: model.pointerPackColor, scale: model.pointerPackScale, still: true)
    {
      // the hotspot is where the effect starts
      Image(nsImage: NSImage(cgImage: sprite.images[0], size: sprite.size))
        .offset(x: sprite.size.width / 2 - sprite.hotspot.x, y: sprite.size.height / 2 - sprite.hotspot.y)
        .opacity(model.pointerOpacity)
    } else {
      Image(
        nsImage: CatPointerArtwork.previewImage(
          style: model.pointerStyle,
          fillHex: model.pointerColor,
          borderHex: model.pointerBorderColor,
          pointerSize: model.pointerSize,
          opacity: model.pointerOpacity,
          canvasSide: 68)
      )
    }
  }

  private var shapes: some View {
    VStack(alignment: .leading, spacing: 6) {
      Text(CatLang.tr("pack.pointer.shapes"))
        .font(.system(size: 12.5, weight: .semibold))

      LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 6), count: 3), spacing: 6) {
        ForEach(CatPointerStyle.allCases) { item in
          let active = model.pointerStyle == item && (item == .none || pack == nil)
          PictureTile(
            title: item.label, look: model.look, active: active,
            image: CatPointerArtwork.previewImage(
              style: item,
              fillHex: active ? "FFFFFF" : model.pointerColor,
              borderHex: active ? "222222" : model.pointerBorderColor,
              pointerSize: 16,
              opacity: 1.0,
              canvasSide: 38)
          ) {
            model.pointerPack = ""
            model.pointerStyle = item
          }
        }
      }
    }
  }

  @ViewBuilder private var fineTuning: some View {
    let look = model.look
    if model.pointerStyle != .none {
      if let pack {
        if pack.color != nil {
          ColorSwatchBar(
            label: CatLang.tr("pack.pointer.color"), look: look, hex: $model.pointerPackColor, natural: CatLang.tr("pack.pointer.natural"))
        }
        PlayfulSlider(
          label: CatLang.tr("pointer.size"), iconKind: .pointer, look: look, style: model.currentStyle,
          range: CatModel.packScales, value: $model.pointerPackScale)
      } else {
        ColorSwatchBar(label: CatLang.tr("pointer.fill"), look: look, hex: $model.pointerColor)
        ColorSwatchBar(label: CatLang.tr("pointer.border"), look: look, hex: $model.pointerBorderColor)
        PlayfulSlider(
          label: CatLang.tr("pointer.size"), iconKind: .pointer, look: look, style: model.currentStyle,
          range: 6.0...32.0, value: $model.pointerSize)
      }
      PlayfulSlider(
        label: CatLang.tr("pointer.opacity"), iconKind: .opacity, look: look, style: model.currentStyle,
        range: 0.15...1.0, value: $model.pointerOpacity)
    }
  }

  @ViewBuilder private var effects: some View {
    let look = model.look
    VStack(alignment: .leading, spacing: 6) {
      Text(CatLang.tr("click.title"))
        .font(.system(size: 12.5, weight: .semibold))

      LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 6), count: 3), spacing: 6) {
        ForEach(CatClickEffect.allCases) { item in
          PictureTile(
            title: item.label, look: look, active: model.clickEffect == item,
            // on a light ground, so that the colours can be told
            image: ClickEffectArtwork.portrait(item, hex: item == .ring && model.clickColor.isEmpty ? look.accentHex : model.clickColor, side: 50),
            plate: true
          ) {
            model.clickEffect = item
            clicks += 1
          }
        }
      }
    }
    if model.clickEffect != .none {
      ColorSwatchBar(label: CatLang.tr("click.color"), look: look, hex: $model.clickColor, natural: CatLang.tr("click.natural"))
      PlayfulSlider(
        label: CatLang.tr("click.size"), iconKind: .size, look: look, style: model.currentStyle,
        range: CatModel.clickSizes, value: $model.clickSize, onEnded: { clicks += 1 })
    }
  }
}

/// A picture with its name below, to choose one of several.
private struct PictureTile: View {
  let title: String
  let look: ThemeLook
  let active: Bool
  let image: NSImage
  /// Whether the picture lies on white instead of on the colour of the tile.
  var plate = false
  let choose: () -> Void

  var body: some View {
    Button(action: choose) {
      VStack(spacing: 2) {
        Image(nsImage: image)
          .background(RoundedRectangle(cornerRadius: 7).fill(.white.opacity(plate ? 0.9 : 0)))
        Text(title)
          .font(.system(size: 10.5, weight: active ? .bold : .medium))
          .lineLimit(1)
          .minimumScaleFactor(0.75)
          .foregroundStyle(active ? look.onAccentInk : .black)
      }
      .padding(5)
      .frame(maxWidth: .infinity, minHeight: 68)
      .background(RoundedRectangle(cornerRadius: 10).fill(active ? look.accent : look.tile))
      .contentShape(Rectangle())
    }
    .buttonStyle(.plain)
    .accessibilityAddTraits(active ? .isSelected : [])
  }
}

/// All pointers from Fletch, by kind and by name.
private struct PointerPackGallery: View {
  @ObservedObject var model: CatModel
  @State private var category: PointerPack.Category?
  @State private var search = ""

  private var found: [PointerPack] {
    let words = search.trimmingCharacters(in: .whitespaces)
    return PointerPacks.all.filter {
      (category == nil || $0.category == category) && (words.isEmpty || $0.name.localizedStandardContains(words))
    }
  }

  var body: some View {
    let look = model.look
    let found = found
    let chosen = model.pointerStyle == .none ? nil : PointerPacks.pack(model.pointerPack)

    VStack(alignment: .leading, spacing: 7) {
      Text(CatLang.tr("pack.pointer.title"))
        .font(.system(size: 12.5, weight: .semibold))

      TextField(CatLang.tr("pack.pointer.search", ["n": "\(PointerPacks.all.count)"]), text: $search)
        .textFieldStyle(.plain)
        .font(.system(size: 12))
        .padding(.horizontal, 10)
        .padding(.vertical, 6)
        .background(RoundedRectangle(cornerRadius: 9).fill(look.tile))

      HStack(spacing: 5) {
        chip(CatLang.tr("pack.pointer.all"), nil)
        ForEach(PointerPack.Category.allCases, id: \.self) { chip(CatLang.tr("pack.pointer.\($0.rawValue)"), $0) }
      }

      if found.isEmpty {
        Text(CatLang.tr("pack.pointer.none"))
          .font(.system(size: 11.5))
          .foregroundStyle(.black.opacity(0.62))
          .frame(maxWidth: .infinity, minHeight: 60)
      } else {
        ScrollView {
          LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 6), count: 4), spacing: 6) {
            ForEach(found) { pack in
              tile(pack, active: chosen == pack)
            }
          }
        }
        .frame(height: min(236, CGFloat((found.count + 3) / 4) * 74 - 6))
      }

      Text(chosen.map { CatLang.tr("pack.pointer.credit", ["name": $0.name, "author": $0.author, "license": $0.license]) } ?? CatLang.tr("pack.pointer.note"))
        .font(.system(size: 11))
        .foregroundStyle(.black.opacity(0.62))
        .fixedSize(horizontal: false, vertical: true)
    }
  }

  private func chip(_ title: String, _ value: PointerPack.Category?) -> some View {
    Button(title) { category = value }
      .buttonStyle(PlayfulPillButtonStyle(look: model.look, isSelected: category == value, customFill: category == value ? nil : model.look.tile))
      .accessibilityAddTraits(category == value ? .isSelected : [])
  }

  private func tile(_ pack: PointerPack, active: Bool) -> some View {
    let look = model.look
    return Button {
      if model.pointerPack != pack.id { model.pointerPackColor = "" }
      model.pointerPack = pack.id
      model.hideCursor = true
    } label: {
      VStack(spacing: 2) {
        Group {
          if let image = PointerPacks.tile(pack) { Image(nsImage: image) } else { Color.clear }
        }
        .frame(width: 44, height: 44)
        Text(pack.name)
          .font(.system(size: 9.5, weight: active ? .bold : .medium))
          .lineLimit(1)
          .minimumScaleFactor(0.75)
          .foregroundStyle(active ? look.onAccentInk : .black)
      }
      .padding(4)
      .frame(maxWidth: .infinity, minHeight: 68)
      .background(RoundedRectangle(cornerRadius: 10).fill(active ? look.accent : look.tile))
      .contentShape(Rectangle())
    }
    .buttonStyle(.plain)
    .help(pack.name)
    .accessibilityAddTraits(active ? .isSelected : [])
  }
}

// MARK: - Tab 6: Cursor, Follow Physics, Idle Toys, Audio, & System

private struct CatCursorTabView: View {
  @ObservedObject var model: CatModel
  @ObservedObject var thumbs = CatThumbStore.shared
  var onPreviewToy: () -> Void

  private func toggle(_ key: String, _ binding: Binding<Bool>) -> some View {
    Toggle(isOn: binding) {
      Text(CatLang.tr(key))
        .font(.system(size: 12.5, weight: .medium))
    }
    .toggleStyle(PlayfulToggleStyle(look: model.look, style: model.currentStyle))
  }

  var body: some View {
    let look = model.look
    let style = model.currentStyle

    VStack(alignment: .leading, spacing: 11) {
      PlayfulSlider(
        label: CatLang.tr("cursor.size"),
        iconKind: .size, look: look, style: style,
        range: 20...150, value: $model.size)

      PlayfulSlider(
        label: CatLang.tr("cursor.opacity"),
        iconKind: .opacity, look: look, style: style,
        range: 0.3...1.0, value: $model.opacity)

      PlayfulSlider(
        label: CatLang.tr("cursor.gap"),
        iconKind: .gap, look: look, style: style,
        range: CatGap.range, value: $model.gap)

      PlayfulSlider(
        label: CatLang.tr("cursor.speed"),
        iconKind: .speed, look: look, style: style,
        range: CatFollower.speeds, value: $model.speed
      )
      .help(CatLang.tr("cursor.speedHelp"))

      Divider()

      if model.currentStyle.species.family != .vehicle {
        // Idle Toys 6-tile visual picker
        VStack(alignment: .leading, spacing: 6) {
          Text(CatLang.tr("toy.title", for: model.currentStyle.species))
            .font(.system(size: 12.5, weight: .semibold))

          LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 6), count: 3), spacing: 6) {
            ForEach(CatIdleToy.allCases) { item in
              let active = model.idleToy == item
              Button {
                model.idleToy = item
                if item != .none { onPreviewToy() }
              } label: {
                VStack(spacing: 2) {
                  Image(nsImage: thumbs.toyImage(item, for: model.currentStyle, accentHex: look.accentHex))
                    .resizable()
                    .interpolation(.high)
                    .frame(width: 44, height: 44)
                  Text(item.label(for: model.currentStyle.species))
                    .font(.system(size: 10.5, weight: active ? .bold : .medium))
                    .lineLimit(2)
                    .multilineTextAlignment(.center)
                    .minimumScaleFactor(0.8)
                    .foregroundStyle(active ? look.onAccentInk : .black)
                }
                .padding(5)
                .frame(maxWidth: .infinity, minHeight: 74)
                .background(RoundedRectangle(cornerRadius: 10).fill(active ? look.accent : look.tile))
                .contentShape(Rectangle())
              }
              .buttonStyle(.plain)
            }
          }

          Text(CatLang.tr("toy.note", for: model.currentStyle.species))
            .font(.system(size: 11.5))
            .foregroundStyle(.black.opacity(0.62))
            .fixedSize(horizontal: false, vertical: true)
        }

        Divider()
      }

      VStack(alignment: .leading, spacing: 8) {
        Text(CatLang.tr("manner.title"))
          .font(.system(size: 12.5, weight: .semibold))
        MannerPicker(model: model, tile: look.tile)
        Text(model.manner.note)
          .font(.system(size: 11.5))
          .foregroundStyle(.black.opacity(0.62))
          .fixedSize(horizontal: false, vertical: true)
        if model.manner != .follow {
          ClickThroughRow(model: model)
          Text(CatLang.tr("through.note"))
            .font(.system(size: 11.5))
            .foregroundStyle(.black.opacity(0.62))
            .fixedSize(horizontal: false, vertical: true)
          PackRow(model: model, tile: look.tile)
          Text(CatLang.tr("pack.note"))
            .font(.system(size: 11.5))
            .foregroundStyle(.black.opacity(0.62))
            .fixedSize(horizontal: false, vertical: true)
          Text(CatLang.tr("temper.title"))
            .font(.system(size: 12.5, weight: .semibold))
          TemperList(model: model, tile: look.tile)
          FurnitureButtons(model: model, tile: look.tile)
          Text(CatLang.tr("furniture.note"))
            .font(.system(size: 11.5))
            .foregroundStyle(.black.opacity(0.62))
            .fixedSize(horizontal: false, vertical: true)
        }
      }

      Divider()

      toggle("cursor.hideArrow", $model.hideCursor)
      toggle("cursor.dot", $model.showDot)
        .disabled(!model.hideCursor)
      toggle("cursor.typing", $model.hideTyping)
      toggle("cursor.naps", $model.allowNaps)
      toggle("cursor.reactVolume", $model.reactVolume)
      toggle("cursor.reactLaunch", $model.reactLaunch)
      toggle("cursor.menuColor", $model.coloredMenuIcon)

      Divider()

      Toggle(
        isOn: Binding(
          get: { model.sounds },
          set: { val in
            model.sounds = val
            if val { model.playSound(.meow) }
          }
        )
      ) {
        Text(CatLang.tr("cursor.sounds"))
          .font(.system(size: 12.5, weight: .medium))
      }
      .toggleStyle(PlayfulToggleStyle(look: look, style: style))

      PlayfulSlider(
        label: CatLang.tr("cursor.volume"),
        iconKind: .volume, look: look, style: style,
        range: 0.05...1.0, value: $model.soundVolume,
        onEnded: { model.playSound(.meow) }
      )
      .disabled(!model.sounds)
      .opacity(model.sounds ? 1.0 : 0.45)

      Divider()

      toggle(
        "cursor.login",
        Binding(
          get: { model.launchAtLogin },
          set: { model.launchAtLogin = $0 }
        ))
      if let err = model.loginError {
        Text(err)
          .font(.system(size: 11))
          .foregroundStyle(.red)
      }

      Divider()

      Text(CatLang.tr("cursor.reactsTitle"))
        .font(.system(size: 12.5, weight: .bold))
      Text(CatLang.tr("reacts.summary", for: model.currentStyle.species))
        .font(.system(size: 11.5))
        .lineSpacing(3.5)
        .foregroundStyle(.black.opacity(0.66))
        .fixedSize(horizontal: false, vertical: true)

      Text(CatLang.tr("cursor.shortcut"))
        .font(.system(size: 11.5, weight: .medium))
        .foregroundStyle(.black.opacity(0.68))
        .padding(.top, 2)
    }
    .frame(maxWidth: .infinity, alignment: .leading)
  }
}

/// Shared singleton holder so standalone `CatSettings()` instantiations share the agent's model.
@MainActor
enum CatSharedModel {
  static let instance = CatModel()
}
