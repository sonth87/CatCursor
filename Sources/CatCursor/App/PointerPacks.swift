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

/// One set of pointers from Fletch, as the gallery lists it. scripts/dev/pointers.py makes the files.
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
    let margin = body.shadow.map { ($0.blur + abs($0.y)) * scale } ?? 0
    let size = CGSize(width: cursor.size[0] * scale + 2 * margin, height: cursor.size[1] * scale + 2 * margin)
    let wanted = frame.map { cursor.frames.indices.contains($0) ? cursor.frames[$0...$0] : [] } ?? cursor.frames[...]
    let images = wanted.compactMap { frame -> CGImage? in
      let data = frame.hasPrefix("base64:") ? Data(base64Encoded: String(frame.dropFirst(7))) : recolor?(Data(frame.utf8)) ?? Data(frame.utf8)
      guard let data, let picture = NSImage(data: data),
        let c = CGContext(
          data: nil, width: Int((size.width * density).rounded(.up)), height: Int((size.height * density).rounded(.up)), bitsPerComponent: 8,
          bytesPerRow: 0, space: CGColorSpace(name: CGColorSpace.sRGB)!, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)
      else { return nil }
      c.interpolationQuality = .high
      if let shadow = body.shadow {
        // shadows are measured in pixels, whatever the scale of the context
        c.setShadow(
          offset: CGSize(width: 0, height: -shadow.y * scale * density), blur: shadow.blur * scale * density,
          color: CGColor(gray: 0, alpha: shadow.opacity))
      }
      c.scaleBy(x: density, y: density)
      // one shadow for the whole drawing, not one for each of its shapes
      c.beginTransparencyLayer(auxiliaryInfo: nil)
      NSGraphicsContext.saveGraphicsState()
      NSGraphicsContext.current = NSGraphicsContext(cgContext: c, flipped: false)
      picture.draw(in: CGRect(origin: .zero, size: size).insetBy(dx: margin, dy: margin))
      NSGraphicsContext.restoreGraphicsState()
      c.endTransparencyLayer()
      return c.makeImage()
    }
    guard !images.isEmpty else { return nil }
    return PointerSprite(
      images: images, duration: cursor.duration, size: size,
      hotspot: CGPoint(x: cursor.hotspot[0] * scale + margin, y: cursor.hotspot[1] * scale + margin))
  }

  private static var tiles: [String: NSImage] = [:]

  /// The arrow of a pack, for the gallery.
  static func tile(_ pack: PointerPack, color: String = "") -> NSImage? {
    let key = pack.id + color
    if let known = tiles[key] { return known }
    guard let sprite = sprite(pack, .arrow, color: color, scale: 1.45, frame: 0), let image = sprite.images.first else { return nil }
    let tile = NSImage(cgImage: image, size: sprite.size)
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
