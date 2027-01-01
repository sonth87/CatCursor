import AppKit
import SwiftUI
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
    var takesClicks = true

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
      takesClicks && frame.contains(point) ? self : nil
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

/// Language picker where every language greets with its own cat meow bubble.
struct CatLanguageGrid: View {
  @ObservedObject var model: CatModel

  var body: some View {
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

  private func languageCard(code: String, meow: String, name: String) -> some View {
    let selected = model.language == code
    let look = model.look
    return Button {
      model.language = code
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

// MARK: - The look of the animal: coat, face, shape, extras, paw effect, sticker

struct CatStyleEditorTabView: View {
  @ObservedObject var model: CatModel
  @ObservedObject var thumbs = CatThumbStore.shared
  let part: AnimalPart
  @Environment(\.isNarrow) private var narrow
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
    _ range: ClosedRange<Double>, info: String? = nil
  ) -> some View {
    PlayfulSlider(
      label: CatLang.tr(titleKey, for: model.currentStyle.species),
      info: info,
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
          .lineLimit(1)  // one that wraps would make its tile taller than the others
          .minimumScaleFactor(0.65)
          .foregroundStyle(active ? look.onAccentInk : .black)
      }
      .padding(5)
      .frame(maxWidth: .infinity, minHeight: 74)
      .background(RoundedRectangle(cornerRadius: 10).fill(active ? look.accent : look.tile))
      .contentShape(Rectangle())
    }
    .buttonStyle(.plain)
    .help(title)
    .accessibilityAddTraits(active ? .isSelected : [])
  }

  /// Random coats the user kept: press to wear one again.
  private var savedPatternGrid: some View {
    let s = model.currentStyle
    return VStack(alignment: .leading, spacing: 6) {
      Text(CatLang.tr("pattern.savedTitle"))
        .font(.system(size: 12.5, weight: .semibold))
      LazyVGrid(columns: StudioGrid.tiles, spacing: 6) {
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
      switch part {
      case .coat:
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
        }

        // Visual pattern selector
        VStack(alignment: .leading, spacing: 6) {
          Text(CatLang.tr("edit.pattern", for: s.species))
            .font(.system(size: 12.5, weight: .semibold))
          LazyVGrid(columns: StudioGrid.tiles, spacing: 6) {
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
                    .lineLimit(1)  // one that wraps would make its tile taller than the others
                    .minimumScaleFactor(0.65)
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
            let row = narrow ? AnyLayout(VStackLayout(alignment: .leading, spacing: 6)) : AnyLayout(HStackLayout(spacing: 6))
            row {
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

        PairGrid {
          swatch("edit.mainColour", \.fur)
          if s.pattern != .solid || ![.cat, .dog].contains(s.species.family) {
            swatch("edit.secondColour", \.fur2)
          }
          if s.species != .crab {
            swatch("edit.insideEars", \.inner)
          }
        }

      case .face:
        PairGrid {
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
        }

      case .shape:
        if !s.species.earStyles.isEmpty {
          VStack(alignment: .leading, spacing: 6) {
            Text(CatLang.tr("edit.earStyle"))
              .font(.system(size: 12.5, weight: .semibold))
            LazyVGrid(columns: StudioGrid.tiles, spacing: 6) {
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
        PairGrid {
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
        }

      case .extras:
        VStack(alignment: .leading, spacing: 6) {
          Text(CatLang.tr("edit.wearing", for: s.species))
            .font(.system(size: 12.5, weight: .semibold))
          LazyVGrid(columns: StudioGrid.tiles, spacing: 6) {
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
                    .lineLimit(1)  // one that wraps would make its tile taller than the others
                    .minimumScaleFactor(0.65)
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

      case .trail:
        VStack(alignment: .leading, spacing: 6) {
          Text(CatLang.tr("edit.power"))
            .font(.system(size: 12.5, weight: .semibold))
          LazyVGrid(columns: StudioGrid.tiles, spacing: 6) {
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
                    .lineLimit(1)  // one that wraps would make its tile taller than the others
                    .minimumScaleFactor(0.65)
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
          PairGrid {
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
        }

      default:  // the sticker and the speech bubble
        slider("edit.edgeWidth", .sticker, \.outlineWidth, 0.0...2.0, info: "info.edge")
        swatch("edit.edgeColour", \.outline)

        VStack(alignment: .leading, spacing: 5) {
          SettingLabel(title: CatLang.tr("edit.says"), info: "info.says")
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

/// A picture with its name below, to choose one of several.
struct PictureTile: View {
  let title: String
  let look: ThemeLook
  let active: Bool
  let image: NSImage
  let side: CGFloat
  /// Whether the picture lies on white instead of on the colour of the tile.
  var plate = false
  let choose: () -> Void

  var body: some View {
    Button(action: choose) {
      VStack(spacing: 2) {
        Image(nsImage: image)
          .resizable()
          .interpolation(.high)
          .frame(width: side, height: side)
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

/// Shared singleton holder so standalone `CatSettings()` instantiations share the agent's model.
@MainActor
enum CatSharedModel {
  static let instance = CatModel()
}
