import AppKit
import SwiftUI

enum PointerPart: Hashable { case pointer, click }

struct PointerPage: View {
  @ObservedObject var model: CatModel
  @Binding var open: Bool
  @Binding var part: PointerPart

  @State private var clicks = 0
  @State private var role = PointerRole.arrow
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  private var pack: PointerPack? { model.pointerStyle == .none ? nil : PointerPacks.pack(model.pointerPack) }

  var body: some View {
    let look = model.look
    StudioHero(look: look) {
      about
        .frame(width: 200)
      preview
      roles
        .frame(width: 366)
    }
    .onChange(of: model.pointerPack) { role = .arrow }

    SlidingDesk(look: look, open: $open, listIcon: .pointer, listTitle: CatLang.tr("desk.pointers")) {
      PointerGallery(model: model)
    } details: {
      settings
    }
  }

  private var about: some View {
    let look = model.look
    return VStack(alignment: .leading, spacing: 6) {
      HStack(alignment: .top, spacing: 8) {
        Text(pack?.name ?? model.pointerStyle.label)
          .font(.system(size: 22, weight: .bold, design: .rounded))
          .lineLimit(2)
          .minimumScaleFactor(0.7)
        CustomizeButton(look: look, open: $open)
      }
      Text(pack.map { "\($0.author) · \($0.license)" } ?? CatLang.tr("pack.pointer.shapes"))
        .font(.system(size: 11.5, weight: .semibold))
        .foregroundStyle(look.softText)
        .lineLimit(3)
        .fixedSize(horizontal: false, vertical: true)
      if let pack, pack.color != nil {
        ColorDots(look: look, hex: $model.pointerPackColor, natural: pack.color)
          .padding(.top, 4)
      } else if pack == nil && model.pointerStyle != .none {
        ColorDots(look: look, hex: $model.pointerColor)
          .padding(.top, 4)
      }
      Spacer(minLength: 0)
      Toggle(isOn: $model.hideCursor) {
        HStack(spacing: 0) {
          Text(CatLang.tr("pointer.replace"))
            .font(.system(size: 12, weight: .semibold))
            .fixedSize(horizontal: false, vertical: true)
          InfoDot("info.replace")
        }
      }
      .toggleStyle(PlayfulToggleStyle(look: look, style: model.currentStyle))
    }
    .padding(6)
    .frame(maxWidth: .infinity, alignment: .leading)
  }

  /// Half light, half dark. A click plays the effect.
  private var preview: some View {
    ZStack {
      HStack(spacing: 0) {
        Color.white
        Color(white: 0.16)
      }
      ClickEffectPreview(effect: model.clickEffect, hex: model.clickHex, size: model.clickSize, opacity: model.clickOpacity, trigger: clicks)
        .offset(pack.flatMap { PointerPacks.fit($0, role, length: length)?.tip } ?? .zero)  // from the tip, as on the desktop
      pointer
        .frame(maxHeight: .infinity)
        .allowsHitTesting(false)
    }
    .clipShape(RoundedRectangle(cornerRadius: 14))
    .overlay(RoundedRectangle(cornerRadius: 14).stroke(.black.opacity(0.10), lineWidth: 1))
    .contentShape(RoundedRectangle(cornerRadius: 14))
    .onTapGesture { clicks += 1 }
    .help(CatLang.tr("pointer.preview"))
    .frame(maxWidth: .infinity)
    .opacity(model.hideCursor ? 1 : 0.6)
  }

  /// As long as in Fletch, and longer or shorter with the size that is set.
  private var length: Double { 84 * pow(model.pointerPackScale, 0.7) }

  @ViewBuilder private var pointer: some View {
    if let pack {
      PackPointer(pack: pack, role: role, color: model.pointerPackColor, length: length)
        .phaseAnimator([0.0, 1.0, 0.0], trigger: reduceMotion ? "" : pack.id) { view, lift in  // a hop for a new one
          view
            .rotationEffect(.degrees(-9 * lift))
            .offset(y: -22 * lift)
        } animation: { $0 == 1 ? .easeOut(duration: 0.15) : .spring(duration: 0.4, bounce: 0.4) }
        .opacity(model.pointerOpacity)
    } else {
      Image(
        nsImage: CatPointerArtwork.previewImage(
          style: model.pointerStyle, fillHex: model.pointerColor, borderHex: model.pointerBorderColor,
          pointerSize: model.pointerSize, opacity: model.pointerOpacity, canvasSide: 96))
    }
  }

  /// What the pointer turns into.
  @ViewBuilder private var roles: some View {
    let look = model.look
    if let pack {
      LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 4), count: 8), spacing: 10) {
        ForEach(PointerRole.allCases, id: \.self) { item in
          let title = CatLang.tr("role.\(item.rawValue)")
          Button {
            role = item
          } label: {
            PackPointer(pack: pack, role: item, color: model.pointerPackColor)
              .frame(maxWidth: .infinity)
              .frame(height: 42)
              .padding(.bottom, 8)
              .overlay(alignment: .bottom) {
                Circle()
                  .fill(role == item ? look.accent : .clear)
                  .frame(width: 5, height: 5)
              }
              .contentShape(Rectangle())
          }
          .buttonStyle(.plain)
          .help(title)
          .accessibilityLabel(title)
          .accessibilityAddTraits(role == item ? .isSelected : [])
        }
      }
    } else {
      Text(CatLang.tr(model.pointerStyle == .none ? "pointer.noneNote" : "pointer.shapeNote"))
        .font(.system(size: 12.5))
        .multilineTextAlignment(.center)
        .foregroundStyle(look.softText)
        .padding(40)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
  }

  // MARK: settings

  private var settings: some View {
    PartedSettings(
      look: model.look,
      groups: [
        [
          .init(part: PointerPart.pointer, title: CatLang.tr("tab.pointer"), icon: .pointer),
          .init(part: PointerPart.click, title: CatLang.tr("click.title"), icon: .click),
        ]
      ],
      part: $part,
      reset: { part == .click ? model.resetClickToDefault() : model.resetPointerShapeToDefault() }
    ) {
      VStack(alignment: .leading, spacing: 14) {
        if part == .click { effects } else { shape }
      }
    }
  }

  @ViewBuilder private var shape: some View {
    let look = model.look
    if model.pointerStyle == .none {
      Text(CatLang.tr("pointer.noneNote"))
        .font(.system(size: 12.5))
        .foregroundStyle(look.softText)
    } else {
      PairGrid {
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
  }

  @ViewBuilder private var effects: some View {
    let look = model.look
    LazyVGrid(columns: StudioGrid.tiles, spacing: 6) {
      ForEach(CatClickEffect.allCases) { item in
        PictureTile(
          title: item.label, look: look, active: model.clickEffect == item,
          // on a light ground, so that the colours can be told
          image: ClickEffectArtwork.portrait(item, hex: item == .ring && model.clickColor.isEmpty ? look.accentHex : model.clickColor, side: 56),
          side: 56, plate: true
        ) {
          model.clickEffect = item
          clicks += 1
        }
      }
    }
    if model.clickEffect != .none {
      PairGrid {
        ColorSwatchBar(label: CatLang.tr("click.color"), look: look, hex: $model.clickColor, natural: CatLang.tr("click.natural"),
          colorful: CatLang.tr("click.colorful"))
          .onChange(of: model.clickColor) { clicks += 1 }
        VStack(alignment: .leading, spacing: 14) {
          PlayfulSlider(
            label: CatLang.tr("click.size"), iconKind: .size, look: look, style: model.currentStyle,
            range: CatModel.clickSizes, value: $model.clickSize, onEnded: { clicks += 1 })
          PlayfulSlider(
            label: CatLang.tr("click.opacity"), iconKind: .opacity, look: look, style: model.currentStyle,
            range: CatModel.clickOpacities, value: $model.clickOpacity, onEnded: { clicks += 1 })
        }
      }
    }
  }
}

/// A pointer of a pack, moving if it is one that does.
private struct PackPointer: View {
  let pack: PointerPack
  let role: PointerRole
  let color: String
  /// How long the drawn part is to be, which is in the middle then. Without it the pointer is as large as on the desktop.
  var length: Double?

  @State private var frames: [CGImage] = []
  @State private var duration = 0.0
  @Environment(\.accessibilityReduceMotion) private var reduceMotion

  private struct Drawing: Hashable {
    let pack: String, role: PointerRole, color: String, scale: Double, moves: Bool
  }

  var body: some View {
    let fit = length.flatMap { PointerPacks.fit(pack, role, length: $0) }, scale = fit?.scale ?? 1
    let first = PointerPacks.sprite(pack, role, color: color, scale: scale, frame: 0)
    Group {
      if let first {
        Group {
          if frames.count > 1, duration > 0 {
            TimelineView(.periodic(from: .now, by: duration)) { time in
              picture(frames[Int(time.date.timeIntervalSinceReferenceDate / duration) % frames.count], first.size)
            }
          } else {
            picture(first.images[0], first.size)
          }
        }
        .offset(fit?.centering ?? .zero)
      }
    }
    .task(id: Drawing(pack: pack.id, role: role, color: color, scale: scale, moves: !reduceMotion)) {
      frames = []
      guard !reduceMotion, PointerPacks.frameCount(pack, role) > 1 else { return }
      // one after the other, so that the window goes on answering meanwhile
      var drawn: [CGImage] = []
      for i in 0..<PointerPacks.frameCount(pack, role) {
        guard let sprite = PointerPacks.sprite(pack, role, color: color, scale: scale, frame: i) else { return }
        drawn += sprite.images
        duration = sprite.duration
        try? await Task.sleep(for: .milliseconds(1))
        if Task.isCancelled { return }
      }
      frames = drawn
    }
  }

  private func picture(_ image: CGImage, _ size: CGSize) -> some View { Image(nsImage: NSImage(cgImage: image, size: size)) }
}

/// The colours that Fletch offers, in little circles, after the pack's own.
private struct ColorDots: View {
  let look: ThemeLook
  @Binding var hex: String
  var natural: String?

  private static let presets = ["FF3B30", "FF9500", "FFCC00", "34C759", "0A84FF", "AF52DE", "FF2D8E", "FFFFFF", "111114"]

  var body: some View {
    LazyVGrid(columns: Array(repeating: GridItem(.fixed(20), spacing: 6), count: 6), alignment: .leading, spacing: 6) {
      if let natural {
        dot(CatLang.tr("pack.pointer.natural"), selected: hex.isEmpty) {
          Circle().fill(Color.catHex(natural.replacingOccurrences(of: "#", with: "")))
        } choose: {
          hex = ""
        }
      }
      ForEach(Self.presets, id: \.self) { preset in
        dot("#" + preset, selected: preset.caseInsensitiveCompare(hex) == .orderedSame) {
          Circle().fill(Color.catHex(preset))
        } choose: {
          hex = preset
        }
      }
      dot(CatLang.tr("edit.anyColour"), selected: false) {
        Circle().fill(AngularGradient(colors: [.red, .yellow, .green, .cyan, .blue, .purple, .red], center: .center))
      } choose: {
        ActiveColorPickerController.shared.open(initialHex: hex.isEmpty ? "FF8F1F" : hex) { hex = $0 }
      }
    }
  }

  private func dot<Face: View>(_ title: String, selected: Bool, @ViewBuilder face: () -> Face, choose: @escaping () -> Void) -> some View {
    Button(action: choose) {
      face()
        .frame(width: 16, height: 16)
        .overlay(Circle().stroke(.black.opacity(0.18), lineWidth: 1))
        .padding(2)
        .overlay(Circle().stroke(selected ? look.accent : .clear, lineWidth: 2))
        .contentShape(Circle())
    }
    .buttonStyle(.plain)
    .help(title)
    .accessibilityLabel(title)
    .accessibilityAddTraits(selected ? .isSelected : [])
  }
}

// MARK: - All pointers

private struct PointerGallery: View {
  @ObservedObject var model: CatModel
  @State private var search = ""

  var body: some View {
    let look = model.look
    let shapes = StudioSearch.filter(CatPointerStyle.allCases, by: search) { StudioSearch.words(for: $0) }
    let packs = StudioSearch.filter(PointerPacks.all, by: search) { StudioSearch.words(for: $0) }
    let chosen = model.pointerStyle == .none ? nil : PointerPacks.pack(model.pointerPack)
    ChoiceList(
      look: look, prompt: CatLang.tr("pack.pointer.search"), search: $search, isEmpty: shapes.isEmpty && packs.isEmpty,
      chosen: chosen?.id ?? "shape-" + model.pointerStyle.rawValue
    ) {
      ForEach(shapes) { item in
        ChoiceTile(title: item.label, look: look, active: chosen == nil && model.pointerStyle == item) {
          model.pointerPack = ""
          model.pointerStyle = item
        } picture: {
          Image(
            nsImage: CatPointerArtwork.previewImage(
              style: item, fillHex: model.pointerColor, borderHex: model.pointerBorderColor,
              pointerSize: 26, opacity: 1.0, canvasSide: 66))
        }
        .id("shape-" + item.rawValue)
      }
      ForEach(packs) { pack in
        ChoiceTile(title: pack.name, look: look, active: chosen == pack) {
          if model.pointerPack != pack.id { model.pointerPackColor = "" }
          model.pointerPack = pack.id
          model.hideCursor = true
        } picture: {
          let color = chosen == pack ? model.pointerPackColor : ""
          if PointerPacks.moving.contains(pack.id) {
            PackPointer(pack: pack, role: .arrow, color: color, length: PointerPacks.tileLength)
          } else if let image = PointerPacks.tile(pack, color: color) {
            Image(nsImage: image)
          }
        }
        .id(pack.id)
      }
    }
  }
}
