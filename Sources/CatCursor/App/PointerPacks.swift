import AppKit

/// What the system pointer is saying at the moment. The names are those of the files in Resources/Pointers.
enum PointerRole: String, CaseIterable, Decodable {
  case arrow, text, link, grab, grabbing, crosshair
  case notAllowed = "not-allowed"
  case resizeX = "resize-x"
  case resizeY = "resize-y"
  case resizeNWSE = "resize-nwse"
  case resizeNESW = "resize-nesw"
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

  /// The pack in use and the last one looked at.
  private static var bodies: [(id: String, body: PointerPack.Body)] = []

  private static func body(_ id: String) -> PointerPack.Body? {
    if let known = bodies.first(where: { $0.id == id }) { return known.body }
    guard let url = folder?.appendingPathComponent(id + ".json"), let data = try? Data(contentsOf: url),
      let body = try? JSONDecoder().decode(PointerPack.Body.self, from: data)
    else { return nil }
    bodies = bodies.suffix(1) + [(id, body)]
    return body
  }

  /// - Parameters:
  ///   - color: a hex colour, or empty for the pack's own.
  ///   - density: pixels per point.
  static func sprite(_ pack: PointerPack, _ role: PointerRole, color: String = "", scale: Double = 1, density: Double = 2, still: Bool = false)
    -> PointerSprite?
  {
    guard let body = body(pack.id), let cursor = body.cursors[role.rawValue] ?? body.cursors[PointerRole.arrow.rawValue],
      cursor.size.count == 2, cursor.hotspot.count == 2
    else { return nil }
    let recolor = color.isEmpty ? nil : PointerRecolor(from: pack.color, to: "#" + color)
    let margin = body.shadow.map { ($0.blur + abs($0.y)) * scale } ?? 0
    let size = CGSize(width: cursor.size[0] * scale + 2 * margin, height: cursor.size[1] * scale + 2 * margin)
    let images = (still ? cursor.frames.prefix(1) : cursor.frames[...]).compactMap { frame -> CGImage? in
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
  static func tile(_ pack: PointerPack) -> NSImage? {
    if let known = tiles[pack.id] { return known }
    guard let sprite = sprite(pack, .arrow, still: true), let image = sprite.images.first else { return nil }
    let tile = NSImage(cgImage: image, size: sprite.size)
    tiles[pack.id] = tile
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
    ]
    // those at the edges of windows have no public name before macOS 15
    for (role, name) in [
      (PointerRole.resizeX, "_windowResizeEastWestCursor"), (.resizeY, "_windowResizeNorthSouthCursor"),
      (.resizeNWSE, "_windowResizeNorthWestSouthEastCursor"), (.resizeNESW, "_windowResizeNorthEastSouthWestCursor"),
    ] {
      let selector = NSSelectorFromString(name)
      if NSCursor.responds(to: selector), let cursor = NSCursor.perform(selector)?.takeUnretainedValue() as? NSCursor {
        cursors.append((role, cursor))
      }
    }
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
