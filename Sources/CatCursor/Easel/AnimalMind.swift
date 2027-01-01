import AppKit
import IOSurface
import JavaScriptCore

/// Hands something over to another thread that nobody else touches any more.
struct Passed<T>: @unchecked Sendable {
  let value: T
  init(_ value: T) { self.value = value }
}

/// The one thread on which all of the animals think and are drawn, so that the app itself never has to wait for them.
final class Workshop: @unchecked Sendable {
  static let shared = Workshop()
  private let loop: CFRunLoop
  /// Shared by all, so that the scripts are only worked out once.
  fileprivate let machine: JSVirtualMachine
  private let lock = NSLock()
  private var first: [@Sendable () -> Void] = [], later: [@Sendable () -> Void] = []

  private init() {
    let up = DispatchSemaphore(value: 0)
    nonisolated(unsafe) var made: (CFRunLoop, JSVirtualMachine)?
    let thread = Thread {
      // it has to be made here: it tidies up on the run loop of its own thread
      made = (CFRunLoopGetCurrent(), JSVirtualMachine())
      let never = CFRunLoopTimerCreateWithHandler(nil, .greatestFiniteMagnitude, 0, 0, 0) { _ in }
      CFRunLoopAddTimer(CFRunLoopGetCurrent(), never, .commonModes)
      up.signal()
      CFRunLoopRun()
    }
    thread.name = "Animals"
    thread.stackSize = 4 << 20
    thread.qualityOfService = .userInteractive
    thread.start()
    up.wait()
    (loop, machine) = made!
  }

  /// Left to itself it keeps what nobody needs any more until there are hundreds of megabytes of it.
  func tidy() {
    run(hurry: false) { [self] in
      guard let context = JSContext(virtualMachine: machine) else { return }
      JSGarbageCollect(context.jsGlobalContextRef)
    }
  }

  /// What is in a hurry goes before all that is not: dozens of small pictures for a menu must not hold up an animal on the screen.
  func run(hurry: Bool, _ work: @escaping @Sendable () -> Void) {
    lock.withLock { if hurry { first.append(work) } else { later.append(work) } }
    // one turn for each piece of work, whichever it then is
    CFRunLoopPerformBlock(loop, CFRunLoopMode.commonModes.rawValue) { [self] in
      let next = lock.withLock { first.isEmpty ? later.removeFirst() : first.removeFirst() }
      autoreleasepool(invoking: next)
    }
    CFRunLoopWakeUp(loop)
  }
}

struct AnimalError: Error, CustomStringConvertible { let description: String }

/// The scripts of one animal with a canvas of their own, and no browser around them.
final class AnimalMind: @unchecked Sendable {
  /// A new picture, with the part of the canvas it covers.
  struct Picture {
    let surface: IOSurface
    let part: CGRect
    let canvas: CGSize
  }

  // all of this belongs to the workshop
  private var context: JSContext?
  private let easel = Easel()
  private var failure: String?
  private var surfaces: [IOSurface] = []
  /// Those that have been handed out and not come back yet.
  private var lent: Set<ObjectIdentifier> = []
  private let isSeen: Bool
  private let scripts: [URL]

  /// Called on the main thread with every new picture, just before the answer to the script that has drawn it.
  @MainActor var onPicture: ((Picture) -> Void)?

  /// `seen`: its first canvas is shown on the screen.
  init(seen: Bool) {
    isSeen = seen
    if let easel = Bundle.main.url(forResource: "easel", withExtension: "js"),
      let page = Bundle.main.url(forResource: "overlay", withExtension: "html"), let html = try? String(contentsOf: page, encoding: .utf8)
    {
      let folder = page.deletingLastPathComponent()
      scripts = [easel] + html.components(separatedBy: "src=\"").dropFirst().map { folder.appendingPathComponent(String($0.prefix { $0 != "\"" })) }
    } else {
      NSLog("Missing animation resources")
      scripts = []
    }
    Workshop.shared.run(hurry: seen) { self.start() }
  }

  deinit {
    // the last one to let go may be the main thread
    let context = Passed(context)
    Workshop.shared.run(hurry: false) { _ = context }
    Workshop.shared.tidy()
  }

  /// Runs a script and answers on the main thread with what came out of it.
  func evaluate(_ script: String, _ done: (@MainActor @Sendable (Any?, Error?) -> Void)? = nil) {
    Workshop.shared.run(hurry: isSeen) { [self] in
      failure = nil
      let result = Passed(context?.evaluateScript(script)?.toObject())
      let error = failure.map { AnimalError(description: $0) } ?? (context == nil ? AnimalError(description: "The scripts are missing") : nil)
      let picture = Passed(isSeen ? newPicture() : nil)
      DispatchQueue.main.async {
        MainActor.assumeIsolated {
          // whoever asked moves the window now: both in one go, or the animal changes its pose a frame before it changes its place
          CATransaction.begin()
          defer { CATransaction.commit() }
          if let p = picture.value {
            if let show = self.onPicture { show(p) } else { self.takeBack(p.surface) }
          }
          done?(error == nil ? result.value : nil, error)
        }
      }
    }
  }

  @MainActor func evaluate(_ script: String) async throws -> Any? {
    try await withCheckedThrowingContinuation { (next: CheckedContinuation<Passed<Any?>, Error>) in
      evaluate(script) { result, error in
        if let error { next.resume(throwing: error) } else { next.resume(returning: Passed(result)) }
      }
    }.value
  }

  /// Nobody looks at this one any more: it may be drawn over.
  func takeBack(_ surface: IOSurface) {
    let id = ObjectIdentifier(surface)
    Workshop.shared.run(hurry: isSeen) { [self] in lent.remove(id) }
  }

  /// All that is on the canvas now.
  @MainActor func snapshot() async -> CGImage? {
    await withCheckedContinuation { next in Workshop.shared.run(hurry: isSeen) { [self] in next.resume(returning: Passed(easel.picture(0))) } }.value
  }

  // MARK: - In the workshop

  private func start() {
    guard !scripts.isEmpty, let js = JSContext(virtualMachine: Workshop.shared.machine) else { return }
    js.name = "Animal"
    js.exceptionHandler = { [weak self] _, e in
      let text = "\(e?.toString() ?? "") \(e?.objectForKeyedSubscript("stack")?.toString() ?? "")"
      if self?.failure == nil { self?.failure = text }
    }
    let app = JSValue(newObjectIn: js)!
    func give(_ name: String, _ block: Any) { app.setObject(block, forKeyedSubscript: name as NSString) }
    func bytes(_ v: JSValue) -> UnsafeMutableRawPointer? { JSObjectGetTypedArrayBytesPtr(v.context.jsGlobalContextRef, v.jsValueRef, nil) }
    let easel = easel
    give("now", { ProcessInfo.processInfo.systemUptime * 1000 } as @convention(block) () -> Double)
    give("calm", { NSWorkspace.shared.accessibilityDisplayShouldReduceMotion } as @convention(block) () -> Bool)
    give("log", { NSLog("%@", $0) } as @convention(block) (String) -> Void)
    give("list", { v in
      guard let p = bytes(v) else { return }
      easel.use(p.assumingMemoryBound(to: Float.self), room: JSObjectGetTypedArrayLength(v.context.jsGlobalContextRef, v.jsValueRef, nil))
    } as @convention(block) (JSValue) -> Void)
    give("play", { easel.play($0) } as @convention(block) (Int) -> Void)
    give("size", { easel.resize($0, $1, $2) } as @convention(block) (Int, Int, Int) -> Void)
    give("write", { id, v, w, h, x, y in
      if let p = bytes(v) { easel.write(id, p.assumingMemoryBound(to: UInt8.self), w, h, x, y) }
    } as @convention(block) (Int, JSValue, Int, Int, Int, Int) -> Void)
    give("read", { id, v, w, h, x, y in
      if let p = bytes(v) { easel.read(id, p.assumingMemoryBound(to: UInt8.self), w, h, x, y) }
    } as @convention(block) (Int, JSValue, Int, Int, Int, Int) -> Void)
    give("measure", { easel.measure($0, $1) } as @convention(block) (String, CGFloat) -> Double)
    // a block takes no more than six things from a script
    give("text", {
      let a = JSContext.currentArguments() as? [JSValue] ?? []
      guard a.count == 7 else { return }
      easel.text(
        Int(a[0].toInt32()), a[1].toString(), at: CGPoint(x: a[2].toDouble(), y: a[3].toDouble()), size: a[4].toDouble(), align: a[5].toString(),
        base: a[6].toString())
    } as @convention(block) () -> Void)
    give("png", { easel.png($0) } as @convention(block) (Int) -> String)
    js.setObject(app, forKeyedSubscript: "app" as NSString)
    for url in scripts {
      guard let text = try? String(contentsOf: url, encoding: .utf8) else { return NSLog("Missing %@", url.lastPathComponent) }
      js.evaluateScript(text, withSourceURL: url)
      if let failure { return NSLog("%@: %@", url.lastPathComponent, failure) }
    }
    context = js
  }

  /// Only if something has been drawn since the last time.
  private func newPicture() -> Picture? {
    context?.evaluateScript("app.flush()")
    guard let sheet = easel.seen(), sheet.fresh else { return nil }
    sheet.fresh = false
    let part = sheet.inked.isNull ? CGRect(x: 0, y: 0, width: 1, height: 1) : sheet.inked.integral.intersection(sheet.whole)
    guard let data = sheet.context.data, let surface = surface(Int(part.width), Int(part.height)) else { return nil }
    lent.insert(ObjectIdentifier(surface))
    surface.lock(options: [], seed: nil)
    let row = sheet.context.bytesPerRow, x = Int(part.minX), y = Int(part.minY), length = Int(part.width) * 4
    for r in 0..<Int(part.height) { memcpy(surface.baseAddress + r * surface.bytesPerRow, data + (y + r) * row + x * 4, length) }
    surface.unlock(options: [], seed: nil)
    return Picture(surface: surface, part: part, canvas: CGSize(width: sheet.width, height: sheet.height))
  }

  /// One that the screen does not need any more, or a new one. Sizes go in steps, as an animal is a little wider one moment than the next.
  private func surface(_ w: Int, _ h: Int) -> IOSurface? {
    let step = 64, width = (w + step - 1) / step * step, height = (h + step - 1) / step * step
    if let i = surfaces.firstIndex(where: { isFree($0) && $0.width >= width && $0.height >= height && $0.width <= width + 128 && $0.height <= height + 128 }) {
      let s = surfaces.remove(at: i)
      surfaces.append(s)
      return s
    }
    surfaces.removeAll(where: isFree)
    guard let s = IOSurface(properties: [.width: width, .height: height, .bytesPerElement: 4, .pixelFormat: kCVPixelFormatType_32BGRA]) else { return nil }
    IOSurfaceSetValue(s as IOSurfaceRef, kIOSurfaceColorSpace, CGColorSpace.sRGB)
    surfaces.append(s)
    return s
  }

  private func isFree(_ s: IOSurface) -> Bool { !lent.contains(ObjectIdentifier(s)) && !s.isInUse }
}

/// Shows the canvas of an animal, from its own top left corner on, two pixels to a point.
final class AnimalView: NSView {
  let mind: AnimalMind
  private let picture = CALayer()
  private var last: AnimalMind.Picture?

  init(frame: NSRect, mind: AnimalMind) {
    self.mind = mind
    super.init(frame: frame)
    wantsLayer = true
    layer?.addSublayer(picture)
    mind.onPicture = { [weak self] in self?.show($0) }
  }

  @available(*, unavailable)
  required init?(coder: NSCoder) { fatalError() }

  private func show(_ p: AnimalMind.Picture) {
    // The screen goes on showing the old picture for a frame or two, and does not say so. Drawn over too early, the animal flickers
    if let old = last?.surface {
      DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) { [mind] in mind.takeBack(old) }
    }
    last = p
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    picture.contents = p.surface
    // the surface is a little larger, and this counts from the bottom
    let high = p.part.height / CGFloat(p.surface.height)
    picture.contentsRect = CGRect(x: 0, y: 1 - high, width: p.part.width / CGFloat(p.surface.width), height: high)
    picture.frame = place(p)
    CATransaction.commit()
  }

  private func place(_ p: AnimalMind.Picture) -> CGRect {
    CGRect(x: p.part.minX / 2, y: bounds.height - p.part.maxY / 2, width: p.part.width / 2, height: p.part.height / 2)
  }

  override func layout() {
    super.layout()
    guard let last else { return }
    CATransaction.begin()
    CATransaction.setDisableActions(true)
    picture.frame = place(last)
    CATransaction.commit()
  }

  func evaluate(_ script: String, _ done: (@MainActor @Sendable (Any?, Error?) -> Void)? = nil) { mind.evaluate(script, done) }
}
