import AppKit
import SwiftUI

/// Rounded popover card silhouette with two cute pointed cat ears on top.
struct CatEarsCardShape: Shape {
  static let earRise: CGFloat = 24

  func path(in r: CGRect) -> Path {
    let topY = r.minY + Self.earRise
    let bodyRect = CGRect(x: r.minX, y: topY, width: r.width, height: max(20, r.height - Self.earRise))
    var p = Path(roundedRect: bodyRect, cornerRadius: 24)

    let ears: [(CGFloat, CGFloat, CGFloat)] = [
      (r.minX + 6, r.minX + 22, r.minX + 78),
      (r.maxX - 6, r.maxX - 22, r.maxX - 78),
    ]
    for (outerX, tipX, innerX) in ears {
      let base = topY + 24
      let dir: CGFloat = outerX < innerX ? 1 : -1
      let p1 = CGPoint(x: outerX - 6 * dir, y: base)
      let p2 = CGPoint(x: tipX - 5 * dir, y: r.minY + 7)
      let p3 = CGPoint(x: tipX + 7 * dir, y: r.minY + 5)
      let ctrl = CGPoint(x: tipX - 2 * dir, y: r.minY - 4)
      let p4 = CGPoint(x: innerX, y: base)

      let earPath = Path { q in
        q.move(to: p1)
        q.addLine(to: p2)
        q.addQuadCurve(to: p3, control: ctrl)
        q.addLine(to: p4)
        q.closeSubpath()
      }
      p = p.union(earPath)
    }
    return p
  }
}

/// The quick-config popover opened directly when clicking the Cat Cursor menu bar icon.
struct CatMenuPopoverView: View {
  @ObservedObject var model: CatModel
  @ObservedObject var thumbs = CatThumbStore.shared
  var isYarnActive: Bool
  var onThrowYarn: () -> Void
  var onCustomize: () -> Void
  var onAbout: () -> Void = {}
  var onQuit: () -> Void

  static let shadowPadding: CGFloat = 18

  var body: some View {
    let style = model.currentStyle
    let look = model.look
    let headerHex = style.fur
    let isDarkHeader = NSColor(catHex: headerHex).catLuma < 0.54

    VStack(spacing: 0) {
      // Top cat-eared header with title, On/Off yarn pill, and cat preview
      HStack(spacing: 6) {
        VStack(alignment: .leading, spacing: 6) {
          Text(style.displayTitle)
            .font(.system(size: 19, weight: .bold, design: .rounded))
            .lineLimit(1)
            .minimumScaleFactor(0.72)

          HStack(spacing: 0) {
            Toggle(isOn: $model.enabled) {
              Text(CatLang.tr(model.enabled ? "state.on" : "state.off"))
                .font(.system(size: 13, weight: .semibold))
                .lineLimit(1)
                .fixedSize()
            }
            .toggleStyle(PlayfulToggleStyle(look: look, style: style, compact: true))
            .padding(.leading, 12)
            .padding(.trailing, 6)
            .frame(height: 36)
            .background(Capsule().fill(.white))
            .foregroundStyle(.black)
            .help("⌃⌥⌘C")

            Spacer(minLength: 8)
            YarnButton(look: look, out: isYarnActive, throwIt: onThrowYarn)
              .disabled(!model.enabled)
              .opacity(model.enabled ? 1 : 0.5)
          }
        }
        .foregroundStyle(isDarkHeader ? .white : .black)

        Image(nsImage: thumbs.image(for: style, side: 108))
          .resizable()
          .interpolation(.high)
          .scaledToFit()
          .frame(width: 104, height: 100)
          .opacity(model.enabled ? 1.0 : 0.58)
          .accessibilityHidden(true)
      }
      .padding(.leading, 20)
      .padding(.trailing, 12)
      .padding(.top, CatEarsCardShape.earRise + 6)
      .padding(.bottom, 6)
      // at the very bottom of the header, without making it any higher
      .overlay(alignment: .bottomLeading) {
        Button(action: onAbout) {
          HStack(spacing: 4) {
            Text(verbatim: "v" + (Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? ""))
              .font(.system(size: 9.5, weight: .medium))
              .monospacedDigit()
            AboutSign(side: 11)
          }
          .foregroundStyle((isDarkHeader ? Color.white : .black).opacity(0.55))
          .padding(.leading, 20)
          .padding(.trailing, 8)
          .padding(.top, 2)
          .padding(.bottom, 4)
          .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .help(CatLang.tr("about.title"))
        .accessibilityLabel(CatLang.tr("about.title"))
      }

      // Lower cream configuration card
      VStack(alignment: .leading, spacing: 13) {
        // Horizontal cat style carousel
        ScrollViewReader { proxy in
          ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 7) {
              ForEach(model.allDisplayStyles) { item in
                let selected = item.id == model.selectedStyleId
                Button {
                  model.selectedStyleId = item.id
                } label: {
                  Image(nsImage: thumbs.image(for: item, side: 72))
                    .resizable()
                    .interpolation(.high)
                    .scaledToFit()
                    .frame(width: 50, height: 50)
                    .padding(4)
                    .background(
                      RoundedRectangle(cornerRadius: 14)
                        .fill(selected ? look.accent.opacity(0.36) : .black.opacity(0.05))
                    )
                }
                .buttonStyle(.plain)
                .help(item.displayTitle)
                .accessibilityLabel(item.displayTitle)
                .accessibilityAddTraits(selected ? .isSelected : [])
                .overlay(alignment: .topTrailing) { InviteBadge(model: model, style: item) }
                .id(item.id)
              }
            }
            .padding(.horizontal, 16)
            .background(WheelAcross())
          }
          .onAppear {
            DispatchQueue.main.async {
              proxy.scrollTo(model.selectedStyleId, anchor: .center)
            }
          }
        }

        Group {
          // Whose life it leads, and only while it leads its own, who is out with it and what it finds on the desktop
          MannerPicker(model: model)
          if model.enabled && model.manner != .follow {
            ClickThroughRow(model: model)
            PackRow(model: model)
            FurnitureButtons(model: model, strip: true)
          }

          HStack(spacing: 16) {
            PlayfulSlider(
              label: CatLang.tr("cursor.size"),
              iconKind: .size,
              look: look,
              style: style,
              range: 20...150,
              value: $model.size
            )
            PlayfulSlider(
              label: CatLang.tr("cursor.opacity"),
              iconKind: .opacity,
              look: look,
              style: style,
              range: 0.3...1.0,
              value: $model.opacity
            )
          }

          // Quick Sound Effects toggle
          Toggle(
            isOn: Binding(
              get: { model.sounds },
              set: { newVal in
                model.sounds = newVal
                if newVal { model.playSound(.meow) }
              }
            )
          ) {
            Text(CatLang.tr("menu.sounds"))
              .font(.system(size: 12.5, weight: .semibold))
          }
          .toggleStyle(PlayfulToggleStyle(look: look, style: style))

          Toggle(isOn: $model.launchAtLogin) {
            Text(CatLang.tr("cursor.login"))
              .font(.system(size: 12.5, weight: .semibold))
          }
          .toggleStyle(PlayfulToggleStyle(look: look, style: style))
          if let error = model.loginError {
            Text(error)
              .font(.system(size: 11))
              .foregroundStyle(.red)
              .fixedSize(horizontal: false, vertical: true)
          }

          // Bottom action buttons: Customize... & Quit Cat Cursor
          HStack(spacing: 8) {
            footerButton(CatLang.tr("menu.customize"), icon: "paintbrush.fill", action: onCustomize)
              .keyboardShortcut(",", modifiers: .command)
            footerButton(CatLang.tr("menu.quit"), icon: "power", action: onQuit)
              .keyboardShortcut("q", modifiers: .command)
          }
        }
        .padding(.horizontal, 16)
      }
      .padding(.vertical, 14)
      .background(look.card)
    }
    .frame(width: 304)
    .foregroundStyle(.black)
    .background(Color.catHex(headerHex))
    .clipShape(CatEarsCardShape())
    .background(
      CatEarsCardShape()
        .fill(Color.catHex(headerHex))
        .shadow(color: .black.opacity(0.32), radius: 10, y: 4)
    )
    .overlay(
      CatEarsCardShape()
        .stroke(.black.opacity(0.12), lineWidth: 1)
    )
    .padding(Self.shadowPadding)
    .preferredColorScheme(.light)
  }

  private func footerButton(_ title: String, icon: String, action: @escaping () -> Void) -> some View {
    Button(action: action) {
      HStack(spacing: 6) {
        Image(systemName: icon)
          .font(.system(size: 11, weight: .semibold))
        Text(title)
          .font(.system(size: 12, weight: .semibold))
          .lineLimit(1)
          .minimumScaleFactor(0.75)
      }
      .padding(.horizontal, 8)
      .frame(maxWidth: .infinity)
      .frame(height: 36)
      .background(
        RoundedRectangle(cornerRadius: 12)
          .fill(.black.opacity(0.07))
      )
      .contentShape(Rectangle())
    }
    .buttonStyle(.plain)
  }
}

/// The ball in front of the animal: bright while one is out, pale while it is put away.
private struct YarnButton: View {
  let look: ThemeLook
  let out: Bool
  let throwIt: () -> Void
  @State private var over = false

  var body: some View {
    let title = CatLang.tr(out ? "menu.yarnAway" : "menu.yarnThrow")
    Button(action: throwIt) {
      YarnBallIcon(color: look == .yarn ? .catHex("F3CB57") : ThemeLook.yarn.accent, side: 34, rotation: over ? 40 : 0)
        .opacity(out ? 1 : over ? 0.85 : 0.45)
        .background(Circle().fill(.white.opacity(over ? 0.55 : out ? 0.3 : 0)).padding(-4))
        .scaleEffect(over ? 1.14 : 1)
        .shadow(color: .black.opacity(over ? 0.28 : 0), radius: 4, y: 2)
        .contentShape(Circle())
    }
    .buttonStyle(.plain)
    .onHover { over = $0 }
    .animation(.spring(response: 0.28, dampingFraction: 0.55), value: over)
    .help(title)
    .accessibilityLabel(title)
    .accessibilityAddTraits(out ? .isSelected : [])
  }
}

/// Borderless NSPanel anchored below the menu bar status item; closes automatically on outside click or Escape.
@MainActor
final class CatMenuPopoverPanel: NSPanel {
  private var monitors: [Any] = []
  private var onDismiss: (() -> Void)?

  override var canBecomeKey: Bool { true }

  private static func screenContaining(_ point: CGPoint) -> NSScreen? {
    NSScreen.screens.first { $0.frame.contains(point) }
  }

  static func visibleFrame(near rect: CGRect) -> CGRect {
    (screenContaining(CGPoint(x: rect.midX, y: rect.midY)) ?? NSScreen.main)?.visibleFrame ?? .zero
  }

  private static func buttonScreenRect(_ button: NSStatusBarButton) -> CGRect {
    let rect = button.window?.convertToScreen(button.convert(button.bounds, to: nil)) ?? .zero
    if screenContaining(CGPoint(x: rect.midX, y: rect.midY)) != nil {
      return rect
    }
    let mouse = NSEvent.mouseLocation
    let vis = (screenContaining(mouse) ?? NSScreen.main)?.visibleFrame ?? .zero
    return CGRect(x: mouse.x - 14, y: vis.maxY, width: 28, height: 24)
  }

  init<Content: View>(rootView: Content, below button: NSStatusBarButton, onDismiss: @escaping () -> Void) {
    let host = NSHostingView(rootView: rootView)
    let size = host.fittingSize
    let anchor = Self.buttonScreenRect(button)
    let screen = Self.visibleFrame(near: anchor)
    let originX = max(
      screen.minX - 8,
      min(screen.maxX - size.width + 8, anchor.midX - size.width / 2))
    let originY = min(anchor.minY, screen.maxY) - size.height + CatMenuPopoverView.shadowPadding - 3

    super.init(
      contentRect: CGRect(x: originX, y: originY, width: size.width, height: size.height),
      styleMask: [.borderless, .nonactivatingPanel],
      backing: .buffered,
      defer: false)

    self.onDismiss = onDismiss
    self.contentView = host
    self.isOpaque = false
    self.backgroundColor = .clear
    self.hasShadow = false
    self.level = .popUpMenu
    self.isReleasedWhenClosed = false
    self.collectionBehavior = [.canJoinAllSpaces, .fullScreenAuxiliary]

    let mask: NSEvent.EventTypeMask = [.leftMouseDown, .rightMouseDown]
    if let global = NSEvent.addGlobalMonitorForEvents(
      matching: mask,
      handler: { [weak self] _ in
        if !anchor.contains(NSEvent.mouseLocation) {
          Task { @MainActor in self?.close() }
        }
      })
    {
      monitors.append(global)
    }
    if let local = NSEvent.addLocalMonitorForEvents(
      matching: mask,
      handler: { [weak self, weak button] event in
        if let self, event.window !== self, event.window !== button?.window {
          self.close()
        }
        return event
      })
    {
      monitors.append(local)
    }
  }

  override func cancelOperation(_ sender: Any?) {
    close()
  }

  override func close() {
    guard onDismiss != nil else { return }
    for m in monitors { NSEvent.removeMonitor(m) }
    monitors.removeAll()
    super.close()
    let callback = onDismiss
    onDismiss = nil
    callback?()
  }
}
