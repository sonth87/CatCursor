import AppKit
import ServiceManagement
import SwiftUI

enum CatPrefs {
  static let coat = "cat.orange"
  static let size = "cat.size"
  static let gap = "cat.gap"
  static let speed = "cat.maxFollowSpeed"
  static let hideCursor = "cat.hideCursor"
  static let enabled = "cat.enabled"
  static let selectedStyle = "cat.selectedStyle"
  static let customStyles = "cat.customStyles"
  static let savedPatterns = "cat.savedPatterns"
  static let opacity = "cat.opacity"
  static let showDot = "cat.showDot"
  static let pointerStyle = "cat.pointerStyle"
  static let pointerColor = "cat.pointerColor"
  static let pointerBorderColor = "cat.pointerBorderColor"
  static let pointerSize = "cat.pointerSize"
  static let pointerOpacity = "cat.pointerOpacity"
  static let pointerClickPulse = "cat.pointerClickPulse"
  static let hideTyping = "cat.hideTyping"
  static let allowNaps = "cat.allowNaps"
  static let reactVolume = "cat.reactVolume"
  static let reactLaunch = "cat.reactLaunch"
  static let coloredMenuIcon = "cat.coloredMenuIcon"
  static let sounds = "cat.sounds"
  static let soundVolume = "cat.soundVolume"
  static let idleToy = "cat.idleToy"
  static let themeLook = "cat.themeLook"
  static let language = "cat.language"
}

enum ThemeLook: String, CaseIterable, Identifiable, Codable {
  case yarn
  case parts

  var id: String { rawValue }
  var accentHex: String { self == .yarn ? "C23A54" : "E5B437" }
  var pageHex: String { self == .yarn ? "EDC5C3" : "F1E0B2" }
  var accent: Color { .catHex(accentHex) }
  var page: Color { .catHex(pageHex) }
  var card: Color { self == .yarn ? .catHex("FBF1E6") : .catHex("FFFAEC") }
  var tile: Color { self == .yarn ? .white : .catHex("F7EBC8") }
  var softText: Color { self == .yarn ? .catHex("7B4349") : .catHex("6E5A2B") }
  var onAccentInk: Color { self == .yarn ? .white : .black }
}

enum CatPattern: String, CaseIterable, Identifiable, Codable {
  case solid, tabby, tuxedo, patches, points, spots
  /// The natural markings of a dog breed.
  case breed
  /// Spots and patches thrown from `CatStyle.patternSeed`; pressing its tile throws them again.
  case random
  var id: String { rawValue }
  var label: String { CatLang.tr("pattern.\(rawValue)") }
}

/// Which animal follows the pointer. Raw values are the names used by critters.js.
enum CatSpecies: String, CaseIterable, Identifiable, Codable, Sendable {
  case cat, sphynx, corgi, husky, poodle, dachshund, crab
  var id: String { rawValue }

  enum Family: String, Sendable { case cat, dog, crab }
  var family: Family {
    switch self {
    case .cat, .sphynx: return .cat
    case .crab: return .crab
    default: return .dog
    }
  }

  var patterns: [CatPattern] {
    switch family {
    case .cat: return [.solid, .tabby, .tuxedo, .patches, .points, .spots, .random]
    case .dog: return [.breed, .solid, .tuxedo, .patches, .points, .spots, .random]
    case .crab: return [.solid, .tabby, .spots, .random]
    }
  }

  var earStyles: [CatEarStyle] {
    switch family {
    case .cat: return [.upright, .folded, .curled, .foldLeft, .foldRight, .airplane]
    case .dog: return [.upright, .floppy, .folded, .foldLeft, .foldRight]
    case .crab: return []
    }
  }

  var defaultWord: String {
    switch self {
    case .cat, .sphynx: return "MEOW!"
    case .husky: return "AWOOO!"
    case .crab: return "CLACK!"
    default: return "WOOF!"
    }
  }

  /// What it says when the user never changed the word.
  var localizedWord: String {
    switch self {
    case .cat, .sphynx: return CatLang.tr("word.meow")
    case .husky: return CatLang.tr("word.husky")
    case .crab: return CatLang.tr("word.crab")
    default: return CatLang.tr("word.dog")
    }
  }

  /// The same event sounds different from every animal.
  func voice(_ effect: CatSoundEffect) -> CatSoundEffect {
    switch (family, effect) {
    case (.dog, .meow): return self == .husky ? .howl : .bark
    case (.dog, .purr): return .pant
    case (.dog, .roll): return .dig
    case (.crab, .tapLeft), (.crab, .tapRight): return .snip
    case (.crab, .meow): return .clack
    case (.crab, .purr): return .bubbles
    case (.crab, .roll): return .scuttle
    default: return effect
    }
  }
}

/// "Left" and "right" are the animal's own.
enum CatEarStyle: String, CaseIterable, Identifiable, Codable, Sendable {
  case upright, folded, curled, foldLeft, foldRight, airplane, floppy
  var id: String { rawValue }
  var label: String { CatLang.tr("ears.\(rawValue)") }
}

/// A random coat the user liked enough to keep.
struct CatSavedPattern: Codable, Identifiable, Equatable {
  var id: String = UUID().uuidString
  var name: String
  var seed: Int
  var fur: String
  var fur2: String
  var inner: String
}

enum CatAccessory: String, CaseIterable, Identifiable, Codable {
  case none, collar, bow, santa, cape
  var id: String { rawValue }
  var label: String { CatLang.tr("wear.\(rawValue)") }
}

enum CatPower: String, CaseIterable, Identifiable, Codable {
  case none, lightning, fire, ice, quake, shadow, stars
  var id: String { rawValue }
  var label: String { CatLang.tr("power.\(rawValue)") }
  var symbol: String {
    switch self {
    case .none: return "circle.slash"
    case .lightning: return "bolt.fill"
    case .fire: return "flame.fill"
    case .ice: return "snowflake"
    case .quake: return "waveform.circle.fill"
    case .shadow: return "cloud.fill"
    case .stars: return "sparkles"
    }
  }
}

enum CatIdleToy: String, CaseIterable, Identifiable, Codable {
  case none, any, yarn, mouse, feather, fish
  var id: String { rawValue }
  func label(for family: CatSpecies.Family) -> String { CatLang.tr("toy.\(rawValue)", for: family) }
}

enum CatPointerStyle: String, CaseIterable, Identifiable, Codable {
  case none, dot, ring, crosshair, arrow, paw
  var id: String { rawValue }
  var label: String { CatLang.tr("pointer.\(rawValue)") }
}

enum CatPreviewAct: String, CaseIterable, Identifiable {
  case idle, walk, run, sit, loading, sleep, wake
  case pawLeft, pawRight, pawBoth, drag, spinFall, purr360, stretch, meow, roll, play

  var id: String { rawValue }
  func label(for family: CatSpecies.Family) -> String { CatLang.tr("move.\(rawValue)", for: family) }
  var soundEffect: CatSoundEffect? {
    switch self {
    case .pawLeft, .pawBoth: return .tapLeft
    case .pawRight: return .tapRight
    case .meow: return .meow
    case .purr360: return .purr
    case .roll: return .roll
    case .spinFall: return .fall
    default: return nil
    }
  }
}

struct CatStyle: Codable, Identifiable, Equatable {
  var id: String = UUID().uuidString
  var name: String = "Midnight"
  var species: CatSpecies = .cat
  var pattern: CatPattern = .solid
  var patternSeed: Int = 1
  var fur: String = "050505"
  var fur2: String = "2A2A2A"
  var inner: String = "261C1E"
  var eye: String = "EAB73C"
  var eyeRight: String = "EAB73C"
  var pupil: String = "050505"
  var eyeSize: Double = 1.0
  var pupilSize: Double = 0.68
  var nose: Bool = false
  var chub: Double = 1.0
  var head: Double = 1.0
  var ears: Double = 1.0
  var earStyle: CatEarStyle = .upright
  var tail: Double = 1.0
  var fluff: Double = 1.0
  var accessory: CatAccessory = .none
  var accessoryColor: String = "D8392F"
  var power: CatPower = .none
  var powerOpacity: Double = 0.85
  var powerLength: Double = 1.0
  var powerScale: Double = 1.0
  var accent: String = "EAB73C"
  var outline: String = "F6F6F3"
  var outlineWidth: Double = 1.0
  var word: String = "MEOW!"

  init(
    id: String = UUID().uuidString,
    name: String = "Midnight",
    species: CatSpecies = .cat,
    pattern: CatPattern = .solid,
    patternSeed: Int = 1,
    fur: String = "050505",
    fur2: String = "2A2A2A",
    inner: String = "261C1E",
    eye: String = "EAB73C",
    eyeRight: String? = nil,
    pupil: String = "050505",
    eyeSize: Double = 1.0,
    pupilSize: Double = 0.68,
    nose: Bool = false,
    chub: Double = 1.0,
    head: Double = 1.0,
    ears: Double = 1.0,
    earStyle: CatEarStyle = .upright,
    tail: Double = 1.0,
    fluff: Double = 1.0,
    accessory: CatAccessory = .none,
    accessoryColor: String = "D8392F",
    power: CatPower = .none,
    powerOpacity: Double = 0.85,
    powerLength: Double = 1.0,
    powerScale: Double = 1.0,
    accent: String = "EAB73C",
    outline: String = "F6F6F3",
    outlineWidth: Double = 1.0,
    word: String? = nil
  ) {
    self.id = id
    self.name = name
    self.species = species
    self.pattern = pattern
    self.patternSeed = patternSeed
    self.fur = fur
    self.fur2 = fur2
    self.inner = inner
    self.eye = eye
    self.eyeRight = eyeRight ?? eye
    self.pupil = pupil
    self.eyeSize = eyeSize
    self.pupilSize = pupilSize
    self.nose = nose
    self.chub = chub
    self.head = head
    self.ears = ears
    self.earStyle = earStyle
    self.tail = tail
    self.fluff = fluff
    self.accessory = accessory
    self.accessoryColor = accessoryColor
    self.power = power
    self.powerOpacity = powerOpacity
    self.powerLength = powerLength
    self.powerScale = powerScale
    self.accent = accent
    self.outline = outline
    self.outlineWidth = outlineWidth
    self.word = word ?? species.defaultWord
  }

  enum CodingKeys: String, CodingKey {
    case id, name, species, pattern, patternSeed, fur, fur2, inner, eye, eyeRight, pupil, eyeSize, pupilSize, nose
    case chub, head, ears, earStyle, tail, fluff, accessory, accessoryColor
    case power, powerOpacity, powerLength, powerScale, accent, outline, outlineWidth, word
  }

  init(from decoder: Decoder) throws {
    let c = try decoder.container(keyedBy: CodingKeys.self)
    id = try c.decodeIfPresent(String.self, forKey: .id) ?? UUID().uuidString
    name = try c.decodeIfPresent(String.self, forKey: .name) ?? "Midnight"
    let decodedSpecies = (try? c.decodeIfPresent(CatSpecies.self, forKey: .species)) ?? .cat
    species = decodedSpecies
    pattern = (try? c.decodeIfPresent(CatPattern.self, forKey: .pattern)) ?? .solid
    patternSeed = try c.decodeIfPresent(Int.self, forKey: .patternSeed) ?? 1
    earStyle = (try? c.decodeIfPresent(CatEarStyle.self, forKey: .earStyle)) ?? .upright
    fur = try c.decodeIfPresent(String.self, forKey: .fur) ?? "050505"
    fur2 = try c.decodeIfPresent(String.self, forKey: .fur2) ?? "2A2A2A"
    inner = try c.decodeIfPresent(String.self, forKey: .inner) ?? "261C1E"
    let decodedEye = try c.decodeIfPresent(String.self, forKey: .eye) ?? "EAB73C"
    eye = decodedEye
    eyeRight = try c.decodeIfPresent(String.self, forKey: .eyeRight) ?? decodedEye
    pupil = try c.decodeIfPresent(String.self, forKey: .pupil) ?? "050505"
    eyeSize = try c.decodeIfPresent(Double.self, forKey: .eyeSize) ?? 1.0
    pupilSize = try c.decodeIfPresent(Double.self, forKey: .pupilSize) ?? 0.68
    nose = try c.decodeIfPresent(Bool.self, forKey: .nose) ?? false
    chub = try c.decodeIfPresent(Double.self, forKey: .chub) ?? 1.0
    head = try c.decodeIfPresent(Double.self, forKey: .head) ?? 1.0
    ears = try c.decodeIfPresent(Double.self, forKey: .ears) ?? 1.0
    tail = try c.decodeIfPresent(Double.self, forKey: .tail) ?? 1.0
    fluff = try c.decodeIfPresent(Double.self, forKey: .fluff) ?? 1.0
    accessory = try c.decodeIfPresent(CatAccessory.self, forKey: .accessory) ?? .none
    accessoryColor = try c.decodeIfPresent(String.self, forKey: .accessoryColor) ?? "D8392F"
    power = try c.decodeIfPresent(CatPower.self, forKey: .power) ?? .none
    powerOpacity = try c.decodeIfPresent(Double.self, forKey: .powerOpacity) ?? 0.85
    powerLength = try c.decodeIfPresent(Double.self, forKey: .powerLength) ?? 1.0
    powerScale = try c.decodeIfPresent(Double.self, forKey: .powerScale) ?? 1.0
    accent = try c.decodeIfPresent(String.self, forKey: .accent) ?? "EAB73C"
    outline = try c.decodeIfPresent(String.self, forKey: .outline) ?? "F6F6F3"
    outlineWidth = try c.decodeIfPresent(Double.self, forKey: .outlineWidth) ?? 1.0
    word = try c.decodeIfPresent(String.self, forKey: .word) ?? decodedSpecies.defaultWord
  }

  /// Built-in companions. The first three are the original cats and keep their places.
  static let builtins: [CatStyle] = [
    CatStyle(
      id: "midnight", name: "Midnight", pattern: .solid,
      fur: "050505", fur2: "2A2A2A", inner: "050505",
      eye: "EAB73C", pupil: "050505", pupilSize: 0.68, nose: false
    ),
    CatStyle(
      id: "marmalade", name: "Marmalade", pattern: .tabby,
      fur: "EE8E35", fur2: "C55F14", inner: "EE8E35",
      eye: "FFF3D6", pupil: "1D0D04", pupilSize: 0.78, nose: false
    ),
    CatStyle(
      id: "siamese", name: "Siamese", pattern: .points,
      fur: "EFE2CC", fur2: "4A382F", inner: "4A382F",
      eye: "5AAAE6", pupil: "14202B", pupilSize: 0.62, nose: false
    ),
    CatStyle(
      id: "scottish", name: "Scottish Fold", pattern: .solid,
      fur: "9AA0A8", fur2: "6F757E", inner: "9AA0A8",
      eye: "E8A33A", pupil: "14110D", eyeSize: 1.12, pupilSize: 0.76, head: 1.06, ears: 0.9,
      earStyle: .folded
    ),
    CatStyle(
      id: "sphynx", name: "Sphynx", species: .sphynx, pattern: .random, patternSeed: 3,
      fur: "F0C9BC", fur2: "8C8FA0", inner: "E79A93",
      eye: "C9D46A", pupil: "1A1512", pupilSize: 0.62
    ),
    CatStyle(
      id: "corgi", name: "Corgi", species: .corgi, pattern: .breed,
      fur: "E0944A", fur2: "FFFAF2", inner: "F3C3A8",
      eye: "5A3418", pupil: "1A0F0A", pupilSize: 0.8
    ),
    CatStyle(
      id: "husky", name: "Husky", species: .husky, pattern: .breed,
      fur: "59616E", fur2: "FBFBFA", inner: "E7C3BC",
      eye: "6EC1F0", pupil: "10161C", pupilSize: 0.55
    ),
    CatStyle(
      id: "poodle", name: "Poodle", species: .poodle, pattern: .breed,
      fur: "C98B5E", fur2: "EBC7A2", inner: "C98B5E",
      eye: "4A2C1A", pupil: "1A0F0A", pupilSize: 0.8, earStyle: .floppy
    ),
    CatStyle(
      id: "dachshund", name: "Dachshund", species: .dachshund, pattern: .breed,
      fur: "4E2C1F", fur2: "CB7F42", inner: "6B3E2C",
      eye: "7A4A24", pupil: "120A07", pupilSize: 0.8, earStyle: .floppy
    ),
    CatStyle(
      id: "crab", name: "Crab", species: .crab, pattern: .solid,
      fur: "E4572E", fur2: "FBD9B5", inner: "FBD9B5",
      eye: "3A2A22", pupil: "16110F"
    ),
  ]

  var isBuiltin: Bool {
    Self.builtins.contains { $0.id == id }
  }

  var displayTitle: String {
    if let b = Self.builtins.first(where: { $0.id == id }), b.name == name {
      return CatLang.tr("style.\(id)")
    }
    return name
  }

  /// Fingerprint of visual fields only (ignores id & name) for thumbnail caching.
  var visualCacheKey: String {
    "\(species.rawValue)|\(earStyle.rawValue)|\(pattern.rawValue)|\(pattern == .random ? patternSeed : 0)|\(fur)|\(fur2)|\(inner)|\(eye)|\(eyeRight)|\(pupil)|\(String(format: "%.2f", eyeSize))|\(String(format: "%.2f", pupilSize))|\(nose)|\(String(format: "%.2f", chub))|\(String(format: "%.2f", head))|\(String(format: "%.2f", ears))|\(String(format: "%.2f", tail))|\(String(format: "%.2f", fluff))|\(accessory.rawValue)|\(accessoryColor)|\(outline)|\(String(format: "%.2f", outlineWidth))"
  }

  func toJSONString() -> String {
    var shown = self
    if species.family != .cat, word == species.defaultWord { shown.word = species.localizedWord }
    guard let data = try? JSONEncoder().encode(shown),
      let str = String(data: data, encoding: .utf8)
    else { return "{}" }
    return str
  }

  static func newSeed(not old: Int = 0) -> Int {
    var seed = old
    while seed == old { seed = Int.random(in: 1...999_999) }
    return seed
  }

  /// Markings need a second colour that can be told from the first.
  mutating func ensureContrast() {
    let gap = abs(NSColor(catHex: fur).catLuma - NSColor(catHex: fur2).catLuma)
    let same = fur.caseInsensitiveCompare(fur2) == .orderedSame
    if same || (pattern == .random && gap < 0.16) {
      fur2 = NSColor(catHex: fur).catLuma < 0.4 ? "FAF8F5" : "4A382F"
    }
  }

  /// A surprise of the same kind of animal as the one on screen.
  static func random(species: CatSpecies = .cat) -> CatStyle {
    func randHex(h: CGFloat, s: CGFloat, b: CGFloat) -> String {
      NSColor(
        hue: h.truncatingRemainder(dividingBy: 1.0),
        saturation: s, brightness: b, alpha: 1.0
      ).catHex
    }
    let names = CatLang.tr("surprise.names")
      .split(whereSeparator: { ",，、".contains($0) })
      .map { $0.trimmingCharacters(in: .whitespaces) }
      .filter { !$0.isEmpty }
    let h = CGFloat.random(in: 0...1)
    let dark = Bool.random()
    var s = CatStyle()
    s.id = UUID().uuidString
    s.name = names.randomElement() ?? "Mochi"
    s.species = species
    s.word = species.defaultWord
    s.pattern = (species.patterns + [.random, .random]).randomElement() ?? .tabby
    s.patternSeed = newSeed()
    s.earStyle =
      species == .poodle || species == .dachshund
      ? .floppy : (species.earStyles + [.upright, .upright]).randomElement() ?? .upright
    s.fur = randHex(
      h: h, s: .random(in: 0.15...0.68),
      b: dark ? .random(in: 0.10...0.34) : .random(in: 0.76...0.98))
    s.fur2 = randHex(
      h: h + .random(in: 0.0...0.12), s: .random(in: 0.22...0.72),
      b: dark ? .random(in: 0.65...0.96) : .random(in: 0.25...0.55))
    s.inner = randHex(h: 0.97, s: 0.32, b: 0.92)
    s.eye = randHex(h: h + 0.48, s: 0.65, b: 0.95)
    s.eyeRight = Bool.random() ? s.eye : randHex(h: h + 0.18, s: 0.70, b: 0.95)
    s.pupil = "121214"
    s.eyeSize = Double.random(in: 0.88...1.22)
    s.pupilSize = Double.random(in: 0.58...0.84)
    s.nose = Bool.random()
    s.chub = Double.random(in: 0.88...1.22)
    s.head = Double.random(in: 0.92...1.15)
    s.ears = Double.random(in: 0.85...1.25)
    s.tail = Double.random(in: 0.75...1.22)
    s.fluff = Double.random(in: 0.9...1.75)
    s.accessory = [.none, .none, .collar, .bow, .cape].randomElement() ?? .none
    s.accessoryColor = randHex(h: h + 0.33, s: 0.76, b: 0.88)
    s.accent = s.eye
    s.ensureContrast()
    return s
  }
}

/// Manages cached thumbnails rendered by WebKit's CatRig, with immediate CoreGraphics vector fallback.
@MainActor
final class CatThumbStore: ObservableObject {
  static let shared = CatThumbStore()
  private var rendered: [String: NSImage] = [:]
  private var headIcons: [String: NSImage] = [:]
  private var pending: Set<String> = []
  private var latest: [String: NSImage] = [:]  // last picture of a tile: shown while its next one is on the way
  var renderer: ((CatStyle, Int, Bool, @escaping @MainActor (NSImage?) -> Void) -> Void)?
  var onHeadIconReady: ((CatStyle, NSImage) -> Void)?

  func image(for style: CatStyle, side: CGFloat = 72) -> NSImage {
    let bucket = 136
    let key = "body|\(bucket)|\(style.visualCacheKey)"
    if let img = rendered[key] { return img }
    requestRender(style: style, bucket: bucket, headOnly: false, key: key)
    return latest[Self.slot(style)] ?? Self.fallbackPortrait(style: style, side: side)
  }

  private static func slot(_ s: CatStyle) -> String {
    "\(s.id)|\(s.species.rawValue)|\(s.earStyle.rawValue)|\(s.pattern.rawValue)|\(s.accessory.rawValue)"
  }

  func statusBarIcon(for style: CatStyle) -> NSImage {
    let key = "head|88|\(style.visualCacheKey)"
    if let img = headIcons[key] { return img }
    requestRender(style: style, bucket: 88, headOnly: true, key: key)
    return Self.menuBarCatFace(style: style, colored: true)
  }

  func invalidateAll() {
    rendered.removeAll()
    headIcons.removeAll()
    latest.removeAll()
    pending.removeAll()
    objectWillChange.send()
  }

  func warmUp(styles: [CatStyle]) {
    for s in styles {
      _ = image(for: s, side: 72)
      _ = statusBarIcon(for: s)
    }
  }

  private func requestRender(style: CatStyle, bucket: Int, headOnly: Bool, key: String) {
    guard !pending.contains(key), let renderer else { return }
    pending.insert(key)
    renderer(style, bucket, headOnly) { [weak self] img in
      guard let self else { return }
      self.pending.remove(key)
      if let img {
        if headOnly {
          img.size = NSSize(width: 22, height: 22)
          img.isTemplate = false
          if self.headIcons.count > 120 { self.headIcons.removeAll() }
          self.headIcons[key] = img
          self.onHeadIconReady?(style, img)
        } else {
          if self.rendered.count > 180 { self.rendered.removeAll() }
          self.rendered[key] = img
          if self.latest.count > 180 { self.latest.removeAll() }
          self.latest[Self.slot(style)] = img
        }
        self.objectWillChange.send()
      }
    }
  }

  /// Immediate vector cat portrait so cards & menu bar icons look crisp even before WebKit finishes loading.
  static func fallbackPortrait(style: CatStyle, side: CGFloat) -> NSImage {
    if style == CatStyle.builtins[0], let url = Bundle.main.url(forResource: "black", withExtension: "png"),
      let img = NSImage(contentsOf: url)
    {
      return img
    }
    if style == CatStyle.builtins[1], let url = Bundle.main.url(forResource: "orange", withExtension: "png"),
      let img = NSImage(contentsOf: url)
    {
      return img
    }
    return NSImage(size: NSSize(width: side, height: side), flipped: true) { rect in
      guard let c = NSGraphicsContext.current?.cgContext else { return false }
      let k = rect.width / 100.0
      c.scaleBy(x: k, y: k)
      let fur = NSColor(catHex: style.fur)
      let fur2 = NSColor(catHex: style.fur2)
      let eye = NSColor(catHex: style.eye)
      let pupil = NSColor(catHex: style.pupil)
      let outline = NSColor(catHex: style.outline)

      // Shadow
      c.setFillColor(NSColor(white: 0, alpha: 0.12).cgColor)
      c.fillEllipse(in: CGRect(x: 24, y: 78, width: 54, height: 14))

      let drawSil = { (expand: CGFloat, col: NSColor) in
        c.setFillColor(col.cgColor)
        // Tail
        c.setStrokeColor(col.cgColor)
        c.setLineWidth(9 + expand * 2)
        c.setLineCap(.round)
        c.move(to: CGPoint(x: 64, y: 66))
        c.addQuadCurve(to: CGPoint(x: 78, y: 22), control: CGPoint(x: 79, y: 54))
        c.strokePath()
        // Body
        let body = CGRect(x: 34 - expand, y: 48 - expand, width: 36 + expand * 2, height: 34 + expand * 2)
        c.fillEllipse(in: body)
        // Head
        let head = CGRect(x: 22 - expand, y: 26 - expand, width: 40 + expand * 2, height: 34 + expand * 2)
        c.fillEllipse(in: head)
        // Ears
        for (ex, tipX) in [(26.0, 24.0), (54.0, 58.0)] {
          c.beginPath()
          c.move(to: CGPoint(x: ex - 7 - expand, y: 34))
          c.addLine(to: CGPoint(x: tipX, y: 12 - expand))
          c.addLine(to: CGPoint(x: ex + 8 + expand, y: 34))
          c.closePath()
          c.fillPath()
        }
      }
      if style.outlineWidth > 0.05 { drawSil(3.2 * CGFloat(style.outlineWidth), outline) }
      drawSil(0, fur)
      if style.pattern == .points || style.pattern == .tuxedo || style.pattern == .patches {
        c.setFillColor(fur2.withAlphaComponent(0.85).cgColor)
        if style.pattern == .points {
          c.fillEllipse(in: CGRect(x: 27, y: 36, width: 24, height: 17))
        } else if style.pattern == .tuxedo {
          c.fillEllipse(in: CGRect(x: 37, y: 56, width: 20, height: 22))
        } else {
          c.fillEllipse(in: CGRect(x: 44, y: 26, width: 16, height: 15))
        }
      }
      // Eyes
      for ex in [31.0, 46.0] {
        c.setFillColor(eye.cgColor)
        c.fillEllipse(in: CGRect(x: ex, y: 39, width: 8.5, height: 8.5))
        c.setFillColor(pupil.cgColor)
        c.fillEllipse(in: CGRect(x: ex + 2, y: 41, width: 4.8, height: 5.2))
      }
      return true
    }
  }

  /// Cute small cat face icon for menu bar status item & Studio header badge.
  static func menuBarCatFace(style: CatStyle, colored: Bool) -> NSImage {
    if !colored {
      let icon = NSImage(size: NSSize(width: 20, height: 18), flipped: false) { _ in
        let cat = NSBezierPath(
          roundedRect: NSRect(x: 1, y: 1, width: 18, height: 13), xRadius: 6, yRadius: 6)
        NSColor.black.setFill()
        cat.fill()
        for x in [CGFloat(2), 18] {
          let ear = NSBezierPath()
          ear.move(to: NSPoint(x: x, y: 8))
          ear.line(to: NSPoint(x: x, y: 17))
          ear.line(to: NSPoint(x: 10, y: 11))
          ear.close()
          ear.fill()
        }
        NSGraphicsContext.current?.compositingOperation = .clear
        for x in [CGFloat(5), 12] {
          NSBezierPath(ovalIn: NSRect(x: x, y: 6, width: 3, height: 3.6)).fill()
        }
        return true
      }
      icon.isTemplate = true
      return icon
    }

    let img = NSImage(size: NSSize(width: 22, height: 20), flipped: true) { _ in
      guard let c = NSGraphicsContext.current?.cgContext else { return false }
      let fur = NSColor(catHex: style.fur)
      let fur2 = NSColor(catHex: style.fur2)
      let eye = NSColor(catHex: style.eye)
      let pupil = NSColor(catHex: style.pupil)
      let inner = NSColor(catHex: style.inner)

      let drawHead = { (pad: CGFloat, col: NSColor) in
        c.setFillColor(col.cgColor)
        for (ax, tx, bx) in [(2.5, 3.5, 9.5), (12.5, 18.5, 19.5)] {
          c.beginPath()
          c.move(to: CGPoint(x: ax - pad, y: 9))
          c.addLine(to: CGPoint(x: tx, y: 1.8 - pad))
          c.addLine(to: CGPoint(x: bx + pad, y: 9))
          c.closePath()
          c.fillPath()
        }
        c.fillEllipse(in: CGRect(x: 2 - pad, y: 5.2 - pad, width: 18 + pad * 2, height: 13.5 + pad * 2))
      }
      drawHead(1.1, .white)
      drawHead(0, fur)
      if style.pattern == .points {
        c.setFillColor(fur2.withAlphaComponent(0.85).cgColor)
        c.fillEllipse(in: CGRect(x: 5.5, y: 9, width: 11, height: 7.5))
      }
      c.setFillColor(inner.withAlphaComponent(0.85).cgColor)
      for (ax, tx, bx) in [(4.2, 4.4, 8.0), (14.0, 17.6, 17.8)] {
        c.beginPath()
        c.move(to: CGPoint(x: ax, y: 8.0))
        c.addLine(to: CGPoint(x: tx, y: 3.6))
        c.addLine(to: CGPoint(x: bx, y: 8.0))
        c.closePath()
        c.fillPath()
      }
      for ex in [5.5, 12.2] {
        c.setFillColor(eye.cgColor)
        c.fillEllipse(in: CGRect(x: ex, y: 10, width: 4.3, height: 4.3))
        c.setFillColor(pupil.cgColor)
        c.fillEllipse(in: CGRect(x: ex + 1.1, y: 10.9, width: 2.3, height: 2.6))
      }
      return true
    }
    img.isTemplate = false
    return img
  }
}

@MainActor
final class CatModel: ObservableObject {
  private let defaults: UserDefaults
  private var syncingDefaults = false

  @Published var enabled: Bool {
    didSet {
      guard !syncingDefaults else { return }
      defaults.set(enabled, forKey: CatPrefs.enabled)
      onStateChange?()
    }
  }
  @Published var selectedStyleId: String {
    didSet {
      guard !syncingDefaults else { return }
      defaults.set(selectedStyleId, forKey: CatPrefs.selectedStyle)
      if selectedStyleId == "marmalade" {
        defaults.set(true, forKey: CatPrefs.coat)
      } else if selectedStyleId == "midnight" {
        defaults.set(false, forKey: CatPrefs.coat)
      }
      onStyleChange?()
    }
  }
  @Published var savedPatterns: [CatSavedPattern] {
    didSet {
      guard let data = try? JSONEncoder().encode(savedPatterns) else { return }
      defaults.set(data, forKey: CatPrefs.savedPatterns)
    }
  }
  @Published var customStyles: [CatStyle] {
    didSet {
      saveCustomStyles()
      onStyleChange?()
    }
  }
  @Published var size: Double {
    didSet {
      guard !syncingDefaults else { return }
      defaults.set(size, forKey: CatPrefs.size)
      onConfigChange?()
    }
  }
  @Published var opacity: Double {
    didSet {
      guard !syncingDefaults else { return }
      defaults.set(opacity, forKey: CatPrefs.opacity)
      onConfigChange?()
    }
  }
  @Published var gap: Double {
    didSet {
      guard !syncingDefaults else { return }
      defaults.set(gap, forKey: CatPrefs.gap)
      onConfigChange?()
    }
  }
  @Published var speed: Double {
    didSet {
      guard !syncingDefaults else { return }
      defaults.set(speed, forKey: CatPrefs.speed)
      onConfigChange?()
    }
  }
  @Published var hideCursor: Bool {
    didSet {
      guard !syncingDefaults else { return }
      defaults.set(hideCursor, forKey: CatPrefs.hideCursor)
      onConfigChange?()
    }
  }
  @Published var showDot: Bool {
    didSet {
      guard !syncingDefaults else { return }
      defaults.set(showDot, forKey: CatPrefs.showDot)
      if !showDot && pointerStyle != .none {
        pointerStyle = .none
      } else if showDot && pointerStyle == .none {
        pointerStyle = .dot
      }
      onConfigChange?()
    }
  }
  @Published var pointerStyle: CatPointerStyle {
    didSet {
      guard !syncingDefaults else { return }
      defaults.set(pointerStyle.rawValue, forKey: CatPrefs.pointerStyle)
      let wantDot = pointerStyle != .none
      if showDot != wantDot {
        showDot = wantDot
      }
      onConfigChange?()
    }
  }
  @Published var pointerColor: String {
    didSet {
      guard !syncingDefaults else { return }
      defaults.set(pointerColor, forKey: CatPrefs.pointerColor)
      onConfigChange?()
    }
  }
  @Published var pointerBorderColor: String {
    didSet {
      guard !syncingDefaults else { return }
      defaults.set(pointerBorderColor, forKey: CatPrefs.pointerBorderColor)
      onConfigChange?()
    }
  }
  @Published var pointerSize: Double {
    didSet {
      guard !syncingDefaults else { return }
      defaults.set(pointerSize, forKey: CatPrefs.pointerSize)
      onConfigChange?()
    }
  }
  @Published var pointerOpacity: Double {
    didSet {
      guard !syncingDefaults else { return }
      defaults.set(pointerOpacity, forKey: CatPrefs.pointerOpacity)
      onConfigChange?()
    }
  }
  @Published var pointerClickPulse: Bool {
    didSet {
      guard !syncingDefaults else { return }
      defaults.set(pointerClickPulse, forKey: CatPrefs.pointerClickPulse)
      onConfigChange?()
    }
  }
  @Published var hideTyping: Bool {
    didSet {
      guard !syncingDefaults else { return }
      defaults.set(hideTyping, forKey: CatPrefs.hideTyping)
      onConfigChange?()
    }
  }
  @Published var allowNaps: Bool {
    didSet {
      guard !syncingDefaults else { return }
      defaults.set(allowNaps, forKey: CatPrefs.allowNaps)
      onConfigChange?()
    }
  }
  @Published var reactVolume: Bool {
    didSet {
      guard !syncingDefaults else { return }
      defaults.set(reactVolume, forKey: CatPrefs.reactVolume)
    }
  }
  @Published var reactLaunch: Bool {
    didSet {
      guard !syncingDefaults else { return }
      defaults.set(reactLaunch, forKey: CatPrefs.reactLaunch)
    }
  }
  @Published var coloredMenuIcon: Bool {
    didSet {
      guard !syncingDefaults else { return }
      defaults.set(coloredMenuIcon, forKey: CatPrefs.coloredMenuIcon)
      onStyleChange?()
    }
  }
  @Published var sounds: Bool {
    didSet {
      guard !syncingDefaults else { return }
      defaults.set(sounds, forKey: CatPrefs.sounds)
    }
  }
  @Published var soundVolume: Double {
    didSet {
      guard !syncingDefaults else { return }
      defaults.set(soundVolume, forKey: CatPrefs.soundVolume)
    }
  }
  @Published var idleToy: CatIdleToy {
    didSet {
      guard !syncingDefaults else { return }
      defaults.set(idleToy.rawValue, forKey: CatPrefs.idleToy)
      onConfigChange?()
    }
  }
  @Published var look: ThemeLook {
    didSet {
      guard !syncingDefaults else { return }
      defaults.set(look.rawValue, forKey: CatPrefs.themeLook)
      onLookChange?()
    }
  }
  @Published var language: String {
    didSet {
      CatLang.setLanguage(language)
      guard !syncingDefaults else { return }
      defaults.set(language, forKey: CatPrefs.language)
      onLanguageChange?()
    }
  }
  @Published var loginError: String?

  var onStateChange: (() -> Void)?
  var onStyleChange: (() -> Void)?
  var onConfigChange: (() -> Void)?
  var onLookChange: (() -> Void)?
  var onLanguageChange: (() -> Void)?

  init(defaults: UserDefaults = .standard) {
    self.defaults = defaults
    defaults.register(defaults: [
      CatPrefs.enabled: true,
      CatPrefs.size: 100.0,
      CatPrefs.opacity: 1.0,
      CatPrefs.gap: 0.0,
      CatPrefs.coat: false,
      CatPrefs.speed: CatFollower.instant,
      CatPrefs.hideCursor: true,
      CatPrefs.showDot: true,
      CatPrefs.pointerStyle: CatPointerStyle.dot.rawValue,
      CatPrefs.pointerColor: "333333",
      CatPrefs.pointerBorderColor: "FFFFFF",
      CatPrefs.pointerSize: 11.0,
      CatPrefs.pointerOpacity: 0.94,
      CatPrefs.pointerClickPulse: true,
      CatPrefs.hideTyping: false,
      CatPrefs.allowNaps: true,
      CatPrefs.reactVolume: true,
      CatPrefs.reactLaunch: true,
      CatPrefs.coloredMenuIcon: true,
      CatPrefs.sounds: true,
      CatPrefs.soundVolume: 0.6,
      CatPrefs.idleToy: CatIdleToy.yarn.rawValue,
      CatPrefs.themeLook: ThemeLook.yarn.rawValue,
      CatPrefs.language: "",
    ])

    let savedLang = defaults.string(forKey: CatPrefs.language) ?? ""
    CatLang.setLanguage(savedLang)
    self.language = savedLang

    let loadedCustom: [CatStyle]
    if let data = defaults.data(forKey: CatPrefs.customStyles),
      let decoded = try? JSONDecoder().decode([CatStyle].self, from: data)
    {
      loadedCustom = decoded
    } else {
      loadedCustom = []
    }
    self.customStyles = loadedCustom
    self.savedPatterns =
      defaults.data(forKey: CatPrefs.savedPatterns).flatMap {
        try? JSONDecoder().decode([CatSavedPattern].self, from: $0)
      } ?? []

    if let savedId = defaults.string(forKey: CatPrefs.selectedStyle), !savedId.isEmpty,
      loadedCustom.contains(where: { $0.id == savedId })
        || CatStyle.builtins.contains(where: { $0.id == savedId })
    {
      self.selectedStyleId = savedId
    } else {
      self.selectedStyleId = defaults.bool(forKey: CatPrefs.coat) ? "marmalade" : "midnight"
    }

    self.enabled = defaults.bool(forKey: CatPrefs.enabled)
    self.size = defaults.double(forKey: CatPrefs.size)
    self.opacity = max(0.3, min(1.0, defaults.double(forKey: CatPrefs.opacity)))
    self.gap = defaults.double(forKey: CatPrefs.gap)
    self.speed = defaults.double(forKey: CatPrefs.speed)
    self.hideCursor = defaults.bool(forKey: CatPrefs.hideCursor)
    let savedShowDot = defaults.bool(forKey: CatPrefs.showDot)
    let savedPointerStyle =
      CatPointerStyle(rawValue: defaults.string(forKey: CatPrefs.pointerStyle) ?? "")
      ?? (savedShowDot ? .dot : .none)
    let resolvedPointerStyle: CatPointerStyle =
      savedShowDot ? (savedPointerStyle == .none ? .dot : savedPointerStyle) : .none
    self.pointerStyle = resolvedPointerStyle
    self.showDot = resolvedPointerStyle != .none
    self.pointerColor = defaults.string(forKey: CatPrefs.pointerColor) ?? "333333"
    self.pointerBorderColor = defaults.string(forKey: CatPrefs.pointerBorderColor) ?? "FFFFFF"
    self.pointerSize = max(6.0, min(32.0, defaults.double(forKey: CatPrefs.pointerSize)))
    self.pointerOpacity = max(0.15, min(1.0, defaults.double(forKey: CatPrefs.pointerOpacity)))
    self.pointerClickPulse = defaults.bool(forKey: CatPrefs.pointerClickPulse)
    self.hideTyping = defaults.bool(forKey: CatPrefs.hideTyping)
    self.allowNaps = defaults.bool(forKey: CatPrefs.allowNaps)
    self.reactVolume = defaults.bool(forKey: CatPrefs.reactVolume)
    self.reactLaunch = defaults.bool(forKey: CatPrefs.reactLaunch)
    self.coloredMenuIcon = defaults.bool(forKey: CatPrefs.coloredMenuIcon)
    self.sounds = defaults.bool(forKey: CatPrefs.sounds)
    self.soundVolume = max(0.05, min(1.0, defaults.double(forKey: CatPrefs.soundVolume)))
    self.idleToy = CatIdleToy(rawValue: defaults.string(forKey: CatPrefs.idleToy) ?? "") ?? .yarn
    self.look = ThemeLook(rawValue: defaults.string(forKey: CatPrefs.themeLook) ?? "") ?? .yarn
  }

  /// Syncs external UserDefaults writes (e.g. from automated tests or CLI defaults) back into CatModel.
  func syncFromUserDefaultsIfNeeded() {
    syncingDefaults = true
    defer { syncingDefaults = false }
    let dSize = defaults.double(forKey: CatPrefs.size)
    if dSize > 0 && abs(dSize - size) > 0.01 { size = dSize }
    let dGap = defaults.double(forKey: CatPrefs.gap)
    if abs(dGap - gap) > 0.01 { gap = dGap }
    let dSpeed = defaults.double(forKey: CatPrefs.speed)
    if dSpeed > 0 && abs(dSpeed - speed) > 0.01 { speed = dSpeed }
    let dHide = defaults.bool(forKey: CatPrefs.hideCursor)
    if dHide != hideCursor { hideCursor = dHide }
    if defaults.object(forKey: CatPrefs.selectedStyle) == nil {
      let wantId = defaults.bool(forKey: CatPrefs.coat) ? "marmalade" : "midnight"
      if selectedStyleId != wantId { selectedStyleId = wantId }
    }
  }

  var allDisplayStyles: [CatStyle] {
    customStyles.reversed() + CatStyle.builtins
  }

  var currentStyle: CatStyle {
    customStyles.first(where: { $0.id == selectedStyleId })
      ?? CatStyle.builtins.first(where: { $0.id == selectedStyleId })
      ?? CatStyle.builtins[0]
  }

  /// Editing any built-in style automatically creates "My <Style>" so built-in presets stay intact.
  func editCurrentStyle(_ mutate: (inout CatStyle) -> Void) {
    var s = currentStyle
    let original = s
    mutate(&s)
    guard s != original else { return }
    if s.isBuiltin {
      s.id = UUID().uuidString
      if s.name == original.name {
        s.name = Self.makeCopyName(from: original.displayTitle)
      }
      customStyles.append(s)
      selectedStyleId = s.id
    } else if let idx = customStyles.firstIndex(where: { $0.id == s.id }) {
      customStyles[idx] = s
    }
  }

  /// Throws the spots and patches again. The result lives in the style itself, so it is still there after a restart.
  func rollRandomPattern() {
    editCurrentStyle {
      $0.patternSeed = CatStyle.newSeed(not: $0.patternSeed)
      $0.pattern = .random
      $0.ensureContrast()
    }
  }

  func isShowing(_ p: CatSavedPattern) -> Bool {
    let s = currentStyle
    return s.pattern == .random && s.patternSeed == p.seed && s.fur == p.fur && s.fur2 == p.fur2
  }

  var currentPatternIsSaved: Bool { savedPatterns.contains(where: isShowing) }

  func saveCurrentPattern() {
    let s = currentStyle
    guard s.pattern == .random, !currentPatternIsSaved else { return }
    var n = savedPatterns.count + 1
    func title(_ i: Int) -> String { CatLang.tr("pattern.savedName", ["n": "\(i)"]) }
    while savedPatterns.contains(where: { $0.name == title(n) }) { n += 1 }
    savedPatterns.append(
      CatSavedPattern(name: title(n), seed: s.patternSeed, fur: s.fur, fur2: s.fur2, inner: s.inner))
  }

  func applyPattern(_ p: CatSavedPattern) {
    editCurrentStyle {
      $0.pattern = .random
      $0.patternSeed = p.seed
      $0.fur = p.fur
      $0.fur2 = p.fur2
      $0.inner = p.inner
    }
  }

  func deletePattern(_ p: CatSavedPattern) {
    savedPatterns.removeAll { $0.id == p.id }
  }

  func addStyle(_ s: CatStyle) {
    customStyles.append(s)
    selectedStyleId = s.id
  }

  func duplicateCurrentStyle() {
    var copy = currentStyle
    copy.id = UUID().uuidString
    copy.name = Self.makeCopyName(from: currentStyle.displayTitle)
    addStyle(copy)
  }

  func deleteStyle(_ s: CatStyle) {
    customStyles.removeAll { $0.id == s.id }
    if selectedStyleId == s.id {
      selectedStyleId = "midnight"
    }
  }

  /// Resolves the best default baseline for a style (matching its built-in origin when copied).
  private func defaultBaseline(for style: CatStyle) -> CatStyle {
    if let exact = CatStyle.builtins.first(where: { $0.id == style.id }) {
      return exact
    }
    if style.species != .cat, let kin = CatStyle.builtins.first(where: { $0.species == style.species }) {
      return kin
    }
    let lower = style.name.lowercased()
    if lower.contains("fold") || lower.contains("tai cụp") || lower.contains("折耳") {
      return CatStyle.builtins[3]
    }
    if lower.contains("marmalade") || lower.contains("vằn") || lower.contains("橘") {
      return CatStyle.builtins[1]
    }
    if lower.contains("siamese") || lower.contains("xiêm") || lower.contains("暹罗") {
      return CatStyle.builtins[2]
    }
    return CatStyle.builtins[0]
  }

  func resetCoatToDefault() {
    let base = defaultBaseline(for: currentStyle)
    editCurrentStyle {
      $0.pattern = base.pattern
      $0.patternSeed = base.patternSeed
      $0.fur = base.fur
      $0.fur2 = base.fur2
      $0.inner = base.inner
    }
  }

  func resetFaceToDefault() {
    let base = defaultBaseline(for: currentStyle)
    editCurrentStyle {
      $0.eye = base.eye
      $0.eyeRight = base.eyeRight
      $0.pupil = base.pupil
      $0.eyeSize = base.eyeSize
      $0.pupilSize = base.pupilSize
      $0.nose = base.nose
    }
  }

  func resetShapeToDefault() {
    let base = defaultBaseline(for: currentStyle)
    editCurrentStyle {
      $0.chub = base.chub
      $0.head = base.head
      $0.ears = base.ears
      $0.earStyle = base.earStyle
      $0.tail = base.tail
      $0.fluff = base.fluff
    }
  }

  func resetExtrasToDefault() {
    let base = defaultBaseline(for: currentStyle)
    editCurrentStyle {
      $0.accessory = .none
      $0.accessoryColor = "D8392F"
      $0.power = .none
      $0.powerOpacity = 0.85
      $0.powerLength = 1.0
      $0.powerScale = 1.0
      $0.accent = base.accent
    }
  }

  func resetStickerToDefault() {
    let base = defaultBaseline(for: currentStyle)
    editCurrentStyle {
      $0.outline = "F6F6F3"
      $0.outlineWidth = 1.0
      $0.word = base.word
      $0.accent = base.accent
    }
  }

  func resetPointerToDefault() {
    hideCursor = true
    pointerStyle = .dot
    pointerColor = "333333"
    pointerBorderColor = "FFFFFF"
    pointerSize = 11.0
    pointerOpacity = 0.94
    pointerClickPulse = true
  }

  func resetCursorToDefault() {
    size = 100.0
    opacity = 1.0
    gap = 0.0
    speed = CatFollower.instant
    idleToy = .yarn
    hideCursor = true
    hideTyping = false
    allowNaps = true
    reactVolume = true
    reactLaunch = true
    coloredMenuIcon = true
    sounds = true
    soundVolume = 0.6
  }

  static func makeCopyName(from base: String) -> String {
    let tpl = CatLang.tr("edit.copyName")
    let parts = tpl.components(separatedBy: "{name}")
    let prefix = parts.first ?? ""
    let suffix = parts.count > 1 ? parts[1] : ""
    if !(prefix + suffix).isEmpty && base.hasPrefix(prefix) && base.hasSuffix(suffix)
      && base.count > prefix.count + suffix.count
    {
      return base
    }
    return CatLang.tr("edit.copyName", ["name": base])
  }

  var launchAtLogin: Bool {
    get { SMAppService.mainApp.status == .enabled }
    set {
      objectWillChange.send()
      loginError = nil
      do {
        if newValue {
          try SMAppService.mainApp.register()
        } else {
          try SMAppService.mainApp.unregister()
        }
      } catch {
        loginError = error.localizedDescription
      }
    }
  }

  func playSound(_ effect: CatSoundEffect) {
    guard sounds else { return }
    CatAudio.shared.play(currentStyle.species.voice(effect), volume: soundVolume)
  }

  private func saveCustomStyles() {
    guard let data = try? JSONEncoder().encode(customStyles) else { return }
    defaults.set(data, forKey: CatPrefs.customStyles)
  }
}

// MARK: - Hex Color Helpers

extension NSColor {
  convenience init(catHex: String) {
    let clean = catHex.trimmingCharacters(in: .whitespacesAndNewlines).replacingOccurrences(
      of: "#", with: "")
    let val = UInt32(clean, radix: 16) ?? 0
    self.init(
      srgbRed: CGFloat((val >> 16) & 0xFF) / 255.0,
      green: CGFloat((val >> 8) & 0xFF) / 255.0,
      blue: CGFloat(val & 0xFF) / 255.0,
      alpha: 1.0)
  }

  var catHex: String {
    guard let c = usingColorSpace(.sRGB) else { return "050505" }
    let f = { (v: CGFloat) in Int((min(max(v, 0), 1) * 255).rounded()) }
    return String(format: "%02X%02X%02X", f(c.redComponent), f(c.greenComponent), f(c.blueComponent))
  }

  var catLuma: CGFloat {
    let c = usingColorSpace(.sRGB) ?? self
    return 0.299 * c.redComponent + 0.587 * c.greenComponent + 0.114 * c.blueComponent
  }
}

extension Color {
  static func catHex(_ hex: String) -> Color {
    Color(nsColor: NSColor(catHex: hex))
  }
}
