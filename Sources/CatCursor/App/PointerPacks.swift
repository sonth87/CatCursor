import AppKit

/// What the system pointer is saying at the moment. The names are those of the files in Resources/Pointers.
enum PointerRole: String, CaseIterable, Decodable {
  // in the order they are shown
  case arrow, link, text
  case verticalText = "vertical-text"
  case grab, grabbing, busy, wait, copy, alias
  case notAllowed = "not-allowed"
  case remove
  case contextMenu = "context-menu"
  case help, crosshair, cell, move
  case resizeX = "resize-x"
  case resizeY = "resize-y"
  case resizeNWSE = "resize-nwse"
  case resizeNESW = "resize-nesw"
  case zoomIn = "zoom-in"
  case zoomOut = "zoom-out"
}

/// One set of pointers, as the gallery lists it. They are from Fletch, and scripts/dev/pointers.py makes the files, but for Kitty, Toe Beans and Boop, which are ours (cats.py).
struct PointerPack: Decodable, Identifiable, Equatable {
  enum Category: String, Decodable, CaseIterable { case playful, minimal, classic }

  let id: String
  let name: String
  let category: Category
  let author: String
  let license: String
  /// The colour that may be changed, for packs that have one.
  let color: String?

  struct Shadow: Decodable {
    let y: Double
    let blur: Double
    let opacity: Double
  }
  struct Cursor: Decodable {
    let frames: [String]
    let duration: Double
    let size: [Double]
    let hotspot: [Double]
  }
  struct Body: Decodable {
    let shadow: Shadow?
    let cursors: [String: Cursor]
  }
}

/// A pointer drawn for the screen. The hotspot is measured from the top left corner, in points.
struct PointerSprite {
  let images: [CGImage]
  let duration: Double
  let size: CGSize
  let hotspot: CGPoint
}

@MainActor
enum PointerPacks {
  private static let folder = Bundle.main.resourceURL?.appendingPathComponent("Pointers")

  static let all: [PointerPack] = {
    guard let url = folder?.appendingPathComponent("index.json"), let data = try? Data(contentsOf: url) else { return [] }
    do {
      return try JSONDecoder().decode([PointerPack].self, from: data)
    } catch {
      NSLog("The pointer packs cannot be read: %@", String(describing: error))
      return []
    }
  }()

  static func pack(_ id: String) -> PointerPack? { id.isEmpty ? nil : all.first { $0.id == id } }

  /// The pack in use and the last one looked at. `waiting` holds the two pointers that turn, opened when they are first needed.
  private static var bodies: [(id: String, body: PointerPack.Body, waiting: [String: PointerPack.Cursor]?)] = []

  private static func body(_ id: String) -> PointerPack.Body? {
    if let known = bodies.first(where: { $0.id == id }) { return known.body }
    guard let body = read(PointerPack.Body.self, id + ".deflate", .zlib) else { return nil }
    bodies = bodies.suffix(1) + [(id, body, nil)]
    return body
  }

  private static func read<Value: Decodable>(_ type: Value.Type, _ name: String, _ how: NSData.CompressionAlgorithm) -> Value? {
    guard let url = folder?.appendingPathComponent(name), let data = try? NSData(contentsOf: url).decompressed(using: how) else { return nil }
    return try? JSONDecoder().decode(type, from: data as Data)
  }

  private static func cursor(_ id: String, _ role: PointerRole) -> PointerPack.Cursor? {
    guard let body = body(id) else { return nil }
    if role == .busy || role == .wait, let i = bodies.firstIndex(where: { $0.id == id }) {
      let waiting = bodies[i].waiting ?? read([String: PointerPack.Cursor].self, id + ".xz", .lzma) ?? [:]
      bodies[i].waiting = waiting
      if let cursor = waiting[role.rawValue] { return cursor }
    }
    return body.cursors[role.rawValue] ?? body.cursors[PointerRole.arrow.rawValue]
  }

  static func frameCount(_ pack: PointerPack, _ role: PointerRole) -> Int { cursor(pack.id, role)?.frames.count ?? 0 }

  /// - Parameters:
  ///   - color: a hex colour, or empty for the pack's own.
  ///   - density: pixels per point.
  ///   - frame: only this picture of those that move, or all of them.
  static func sprite(_ pack: PointerPack, _ role: PointerRole, color: String = "", scale: Double = 1, density: Double = 2, frame: Int? = nil)
    -> PointerSprite?
  {
    guard let body = body(pack.id), let cursor = cursor(pack.id, role),
      cursor.size.count == 2, cursor.hotspot.count == 2
    else { return nil }
    let recolor = color.isEmpty ? nil : PointerRecolor(from: pack.color, to: "#" + color)
    // whole pixels, and the shadow ends at the edge: this is how Fletch hands them to macOS
    let width = max(1, Int((cursor.size[0] * scale * density).rounded())), height = max(1, Int((cursor.size[1] * scale * density).rounded()))
    let wanted = frame.map { cursor.frames.indices.contains($0) ? cursor.frames[$0...$0] : [] } ?? cursor.frames[...]
    let images = wanted.compactMap { frame -> CGImage? in
      let data = frame.hasPrefix("base64:") ? Data(base64Encoded: String(frame.dropFirst(7))) : recolor?(Data(frame.utf8)) ?? Data(frame.utf8)
      guard let data, let picture = NSImage(data: data),
        let c = CGContext(
          data: nil, width: width, height: height, bitsPerComponent: 8, bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!,
          bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue)
      else { return nil }
      c.interpolationQuality = .high
      if let shadow = body.shadow {
        c.setShadow(
          offset: CGSize(width: 0, height: -shadow.y * scale * density), blur: shadow.blur * scale * density,
          color: CGColor(gray: 0, alpha: shadow.opacity))
      }
      // one shadow for the whole drawing, not one for each of its shapes
      c.beginTransparencyLayer(auxiliaryInfo: nil)
      NSGraphicsContext.saveGraphicsState()
      NSGraphicsContext.current = NSGraphicsContext(cgContext: c, flipped: false)
      picture.draw(in: CGRect(x: 0, y: 0, width: width, height: height))
      NSGraphicsContext.restoreGraphicsState()
      c.endTransparencyLayer()
      return c.makeImage()
    }
    guard !images.isEmpty else { return nil }
    return PointerSprite(
      images: images, duration: cursor.duration, size: CGSize(width: Double(width) / density, height: Double(height) / density),
      hotspot: CGPoint(x: cursor.hotspot[0] * scale, y: cursor.hotspot[1] * scale))
  }

  /// How to show a pointer with its drawn part at a given length, in the middle: an arrow sits in a corner of its canvas.
  struct Fit {
    let scale: Double
    /// From the middle of the canvas to the middle of what is drawn on it, turned round.
    let centering: CGSize
    /// Where it points, seen from the middle of what is drawn.
    let tip: CGSize
  }
  private struct Ink {
    let box: CGRect
    let size: CGSize
    let hotspot: CGPoint
  }
  private static var inks: [String: Ink] = [:]

  static func fit(_ pack: PointerPack, _ role: PointerRole, length: Double) -> Fit? {
    let key = pack.id + "/" + role.rawValue
    if inks[key] == nil, let sprite = sprite(pack, role) {
      let boxes = sprite.images.compactMap(inkBox)
      guard let first = boxes.first else { return nil }
      let box = boxes.reduce(first) { $0.union($1) }
      inks[key] = Ink(
        box: CGRect(x: box.minX / 2, y: box.minY / 2, width: box.width / 2, height: box.height / 2), size: sprite.size, hotspot: sprite.hotspot)
    }
    guard let ink = inks[key] else { return nil }
    let scale = length / max(ink.box.width, ink.box.height, max(ink.size.width, ink.size.height) / 4)
    return Fit(
      scale: scale,
      centering: CGSize(width: (ink.size.width / 2 - ink.box.midX) * scale, height: (ink.size.height / 2 - ink.box.midY) * scale),
      tip: CGSize(width: (ink.hotspot.x - ink.box.midX) * scale, height: (ink.hotspot.y - ink.box.midY) * scale))
  }

  /// The part that is not clear, in pixels from the top left. The shadow is fainter and does not count.
  private static func inkBox(_ image: CGImage) -> CGRect? {
    guard let data = image.dataProvider?.data, let bytes = CFDataGetBytePtr(data) else { return nil }
    var left = image.width, right = -1, top = image.height, bottom = -1
    for y in 0..<image.height {
      for x in 0..<image.width where bytes[y * image.bytesPerRow + x * 4 + 3] > 100 {
        left = min(left, x)
        right = max(right, x)
        top = min(top, y)
        bottom = max(bottom, y)
      }
    }
    return right < left ? nil : CGRect(x: left, y: top, width: right - left + 1, height: bottom - top + 1)
  }

  static let tileLength = 46.0
  /// Those whose arrow never stands still.
  static let moving: Set = ["kitty", "toe-beans", "boop", "paws", "blaze", "marching-ants", "marquee", "aquarium"]
  private static var tiles: [String: NSImage] = [:]

  /// The arrow of a pack, for the gallery, on a square with the drawing in the middle.
  static func tile(_ pack: PointerPack, color: String = "") -> NSImage? {
    let key = pack.id + color
    if let known = tiles[key] { return known }
    guard let fit = fit(pack, .arrow, length: tileLength), let sprite = sprite(pack, .arrow, color: color, scale: fit.scale, frame: 0),
      let image = sprite.images.first
    else { return nil }
    let side = 96.0
    let tile = NSImage(size: NSSize(width: side, height: side), flipped: false) { _ in
      NSGraphicsContext.current?.cgContext.draw(
        image,
        in: CGRect(
          x: ((side - sprite.size.width) / 2 + fit.centering.width).rounded(),
          y: ((side - sprite.size.height) / 2 - fit.centering.height).rounded(), width: sprite.size.width, height: sprite.size.height))
      return true
    }
    if color.isEmpty { tiles[key] = tile }
    return tile
  }
}

/// Tells which of its pointers the system would show, also while it is hidden.
@MainActor
final class SystemPointerWatcher {
  private typealias SeedFn = @convention(c) () -> Int32
  /// Changes with every new pointer, and costs next to nothing to ask for.
  private static let seed: SeedFn? = dlsym(UnsafeMutableRawPointer(bitPattern: -2), "CGSCurrentCursorSeed").map {
    unsafeBitCast($0, to: SeedFn.self)
  }

  private typealias ScaleFn = @convention(c) (Int32, UnsafeMutablePointer<Float>) -> Int32
  private typealias ConnectionFn = @convention(c) () -> Int32
  private static let scale: ScaleFn? = dlsym(UnsafeMutableRawPointer(bitPattern: -2), "CGSGetCursorScale").map {
    unsafeBitCast($0, to: ScaleFn.self)
  }
  private static let connection: ConnectionFn? = dlsym(UnsafeMutableRawPointer(bitPattern: -2), "CGSMainConnectionID").map {
    unsafeBitCast($0, to: ConnectionFn.self)
  }
  private var size = 1.0, sizeTime = -10.0

  /// The pointer size from System Settings, which macOS gives to every pointer.
  func systemSize() -> Double {
    let now = ProcessInfo.processInfo.systemUptime
    guard now - sizeTime > 1 else { return size }
    sizeTime = now
    var found: Float = 1
    if let scale = Self.scale, let connection = Self.connection, scale(connection(), &found) == 0 { size = min(max(Double(found), 1), 4) }
    return size
  }

  private var lastSeed: Int32?
  private var role = PointerRole.arrow

  private lazy var known: [(PointerRole, Data)] = {
    var cursors: [(PointerRole, NSCursor)] = [
      (.text, .iBeam), (.link, .pointingHand), (.grab, .openHand), (.grabbing, .closedHand), (.crosshair, .crosshair),
      (.notAllowed, .operationNotAllowed), (.resizeX, .resizeLeftRight), (.resizeX, .resizeLeft), (.resizeX, .resizeRight),
      (.resizeY, .resizeUpDown), (.resizeY, .resizeUp), (.resizeY, .resizeDown),
      (.verticalText, .iBeamCursorForVerticalLayout), (.copy, .dragCopy), (.alias, .dragLink), (.contextMenu, .contextualMenu),
      (.remove, .disappearingItem),
    ]
    // these have no public name, those at the edges of windows not before macOS 15
    for (role, name) in [
      (PointerRole.resizeX, "_windowResizeEastWestCursor"), (.resizeY, "_windowResizeNorthSouthCursor"),
      (.resizeNWSE, "_windowResizeNorthWestSouthEastCursor"), (.resizeNESW, "_windowResizeNorthEastSouthWestCursor"),
      (.help, "_helpCursor"), (.busy, "busyButClickableCursor"),  // others, such as _moveCursor, only pretend to be there and throw
    ] {
      let selector = NSSelectorFromString(name)
      if NSCursor.responds(to: selector), let cursor = NSCursor.perform(selector)?.takeUnretainedValue() as? NSCursor {
        cursors.append((role, cursor))
      }
    }
    if #available(macOS 15, *) { cursors += [(.zoomIn, .zoomIn), (.zoomOut, .zoomOut)] }
    return cursors.compactMap { role, cursor in cursor.image.tiffRepresentation.map { (role, $0) } }
  }()

  func current() -> PointerRole {
    guard let seed = Self.seed?() else { return .arrow }
    if seed != lastSeed {
      lastSeed = seed
      role = NSCursor.currentSystem.map(role(of:)) ?? .arrow
    }
    return role
  }

  func role(of cursor: NSCursor) -> PointerRole {
    guard let picture = cursor.image.tiffRepresentation else { return .arrow }
    return known.first { $0.1 == picture }?.0 ?? .arrow
  }
}
