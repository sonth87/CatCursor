import AppKit
import SwiftUI

/// Lets an ordinary mouse wheel, which only turns up and down, move a list that runs sideways.
/// Put it behind the content of a horizontal `ScrollView`.
struct WheelAcross: NSViewRepresentable {
  func makeNSView(context: Context) -> WheelAcrossView { WheelAcrossView() }
  func updateNSView(_ view: WheelAcrossView, context: Context) {}
}

final class WheelAcrossView: NSView {
  private var token: Any?
  private var target: CGFloat = 0
  private var gliding: Task<Void, Never>?
  private var lastTurn: TimeInterval = -1

  override func hitTest(_ point: NSPoint) -> NSView? { nil }

  override func viewDidMoveToWindow() {
    super.viewDidMoveToWindow()
    if let token { NSEvent.removeMonitor(token) }
    token = nil
    gliding?.cancel()
    gliding = nil
    guard window != nil else { return }
    token = NSEvent.addLocalMonitorForEvents(matching: .scrollWheel) { [weak self] event in
      guard let self, event.window === self.window,
        self.turn(event, at: event.locationInWindow)
      else { return event }
      return nil
    }
  }

  /// Whether the event was a wheel turning over this list, and has been used up.
  func turn(_ event: NSEvent, at point: NSPoint) -> Bool {
    guard abs(event.scrollingDeltaY) > abs(event.scrollingDeltaX),
      let scroll = enclosingScrollView, let document = scroll.documentView,
      scroll.bounds.contains(scroll.convert(point, from: nil))
    else { return false }
    // Trackpads and touch mice report phases, and can swipe sideways themselves. Up and down belongs to the page behind the list, if that runs at all.
    if !event.phase.isEmpty || !event.momentumPhase.isEmpty, let page = scroll.enclosingScrollView, let all = page.documentView,
      all.frame.height > page.contentView.bounds.height + 1
    { return false }
    let clip = scroll.contentView
    let end = document.frame.width - clip.bounds.width
    guard end > 0 else { return false }

    // A slow notch reports a fraction of a line: it still moves half a card.
    let delta = event.scrollingDeltaY
    let step =
      event.hasPreciseScrollingDeltas
      ? delta : (delta < 0 ? -1 : 1) * min(420, max(48, abs(delta) * 24))
    // Notches that come while it still glides add up.
    let from = gliding != nil || event.timestamp - lastTurn < 0.25 ? target : clip.bounds.origin.x
    lastTurn = event.timestamp
    target = min(end, max(0, from - step))
    if event.hasPreciseScrollingDeltas { place(target) } else { glide() }
    return true
  }

  private func place(_ x: CGFloat) {
    guard let scroll = enclosingScrollView else { return }
    let clip = scroll.contentView
    clip.scroll(to: NSPoint(x: x, y: clip.bounds.origin.y))
    scroll.reflectScrolledClipView(clip)
  }

  /// Stepped by hand: the system's own animation of a clip view does not always run.
  private func glide() {
    guard gliding == nil else { return }
    gliding = Task { [weak self] in
      while !Task.isCancelled {
        guard let self, let clip = self.enclosingScrollView?.contentView else { return }
        let left = self.target - clip.bounds.origin.x
        if abs(left) < 0.5 {
          self.place(self.target)
          self.gliding = nil
          return
        }
        self.place(clip.bounds.origin.x + left * 0.28)
        try? await Task.sleep(for: .milliseconds(16))
      }
    }
  }
}
