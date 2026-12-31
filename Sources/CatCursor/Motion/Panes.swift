import AppKit

extension NSPanel {
  /// An empty window above all others, for a drawing. As long as nobody sets `ignoresMouseEvents`, a click lands on what is drawn and goes
  /// through beside it.
  static func sheet(_ side: CGFloat = 48) -> NSPanel {
    let panel = NSPanel(
      contentRect: NSRect(x: 0, y: 0, width: side, height: side), styleMask: [.borderless, .nonactivatingPanel], backing: .buffered,
      defer: false)
    panel.isOpaque = false
    panel.backgroundColor = .clear
    panel.hasShadow = false
    panel.hidesOnDeactivate = false
    panel.isReleasedWhenClosed = false
    panel.level = .statusBar
    panel.collectionBehavior = [.canJoinAllSpaces, .stationary, .fullScreenAuxiliary, .ignoresCycle]
    panel.animationBehavior = .none
    return panel
  }

  /// As faint as the animals are.
  func fade(to alpha: Double) { if abs(alphaValue - CGFloat(alpha)) > 0.002 { alphaValue = CGFloat(alpha) } }

  /// Another one with the same drawing in the same place, that lets every click through, or only those beside the drawing. It takes a new
  /// window: one that has been told once what to do with clicks takes all of them afterwards, also where nothing is drawn.
  func renewed(through: Bool) -> NSPanel {
    let fresh = NSPanel.sheet(), view = contentView, seen = isVisible
    fresh.level = level
    fresh.alphaValue = alphaValue
    if through { fresh.ignoresMouseEvents = true }
    fresh.setFrame(frame, display: false)
    contentView = nil
    fresh.contentView = view
    if seen { fresh.order(.above, relativeTo: windowNumber) }
    orderOut(nil)
    return fresh
  }
}
