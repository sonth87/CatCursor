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
  static let loginPending = "cat.loginPending"
  static let pointerColor = "cat.pointerColor"
  static let pointerBorderColor = "cat.pointerBorderColor"
  static let pointerSize = "cat.pointerSize"
  static let pointerOpacity = "cat.pointerOpacity"
  /// Only read, for whoever had it off before there was more than one effect.
  static let pointerClickPulse = "cat.pointerClickPulse"
  static let pointerPack = "cat.pointerPack"
  static let pointerPackColor = "cat.pointerPackColor"
  static let pointerPackScale = "cat.pointerPackScale"
  static let clickEffect = "cat.clickEffect"
  static let clickColor = "cat.clickColor"
  static let clickSize = "cat.clickSize"
  static let clickOpacity = "cat.clickOpacity"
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
  static let manner = "cat.manner"
  static let clickThrough = "cat.clickThrough"
  static let shelf = "cat.shelf"
  static let furniture = "cat.furniture"
  static let pack = "cat.pack"
  static let tempers = "cat.tempers"
}

enum ThemeLook: String, CaseIterable, Identifiable, Codable {
  case yarn
  case parts

  var id: String { rawValue }
  var accentHex: String { self == .yarn ? "C23A54" : "E5B437" }
  /// Pale pink and buttercup, both a little dusty: clean pastels glare over a whole window.
  var pageHex: String { self == .yarn ? "F1DAD9" : "F2E8CB" }
  var accent: Color { .catHex(accentHex) }
  var page: Color { .catHex(pageHex) }
  var card: Color { self == .yarn ? .catHex("FAF3EC") : .catHex("FBF6E8") }
  var tile: Color { self == .yarn ? .catHex("F3E6E0") : .catHex("F3EACF") }
  var softText: Color { self == .yarn ? .catHex("7B4349") : .catHex("6E5A2B") }
  /// Behind the pictures of a long list: hardly there, or every picture would sit in a box.
  var plate: Color { .white.opacity(0.38) }
  /// The accent, dark enough for small letters on a card.
  var accentInk: Color { self == .yarn ? accent : .catHex("8A6200") }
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

/// Which animal follows the pointer. Raw values are the names used by critters.js and menagerie.js.
enum CatSpecies: String, CaseIterable, Identifiable, Codable, Sendable {
  case mouse, hamster, capybara
  case buffalo, cow, dairycow, gaur, yak
  case tiger, panther, leopard, jaguar, cheetah, lion
  case cat, sphynx
  case asiandragon, eurodragon
  case snake
  case horse, unicorn
  case goat, sheep
  case monkey, chimp, gorilla
  case chick, rooster, hen, turkey, peacock, ostrich
  case corgi, husky, poodle, dachshund
  case pig, boar
  case crab
  case octopus
  case pickup, vf3, phantom, motorbike, truck, plane, helicopter, boat, submarine, titanic
  var id: String { rawValue }

  /// The twelve signs in their order, the cat being the fourth as in Vietnam, and whoever is not one of them.
  enum Family: String, CaseIterable, Identifiable, Sendable {
    case rat, ox, tiger, cat, dragon, snake, horse, goat, monkey, bird, dog, pig, crab, octopus, vehicle
    var id: String { rawValue }
    var order: Int { Self.allCases.firstIndex(of: self) ?? 0 }
  }
  var family: Family {
    switch self {
    case .mouse, .hamster, .capybara: return .rat
    case .buffalo, .cow, .dairycow, .gaur, .yak: return .ox
    case .tiger, .panther, .leopard, .jaguar, .cheetah, .lion: return .tiger
    case .cat, .sphynx: return .cat
    case .asiandragon, .eurodragon: return .dragon
    case .snake: return .snake
    case .horse, .unicorn: return .horse
    case .goat, .sheep: return .goat
    case .monkey, .chimp, .gorilla: return .monkey
    case .chick, .rooster, .hen, .turkey, .peacock, .ostrich: return .bird
    case .corgi, .husky, .poodle, .dachshund: return .dog
    case .pig, .boar: return .pig
    case .crab: return .crab
    case .octopus: return .octopus
    case .pickup, .vf3, .phantom, .motorbike, .truck, .plane, .helicopter, .boat, .submarine, .titanic: return .vehicle
    }
  }

  var patterns: [CatPattern] {
    switch family {
    case .cat: return [.solid, .tabby, .tuxedo, .patches, .points, .spots, .random]
    case .dog: return [.breed, .solid, .tuxedo, .patches, .points, .spots, .random]
    case .crab: return [.solid, .tabby, .spots, .random]
    case .octopus: return [.breed, .solid, .tuxedo, .patches, .spots, .random]
    case .vehicle: return [.breed, .solid, .tabby, .tuxedo, .points, .patches, .spots, .random]
    case .bird, .snake, .dragon: return [.breed, .solid, .tuxedo, .patches, .spots, .random]
    default: return [.breed, .solid, .tabby, .tuxedo, .patches, .points, .spots, .random]
    }
  }

  /// Only cats and dogs come with different ears; everybody else has the ears of their kind.
  var earStyles: [CatEarStyle] {
    switch family {
    case .cat: return [.upright, .folded, .curled, .foldLeft, .foldRight, .airplane]
    case .dog: return [.upright, .floppy, .folded, .foldLeft, .foldRight]
    default: return []
    }
  }

  /// What the sliders of the Shape tab can change on this animal.
  var hasTail: Bool { ![.plane, .helicopter, .submarine, .titanic, .capybara, .chimp, .gorilla, .chick, .snake, .asiandragon, .crab].contains(self) }

  var hasFluff: Bool { ![.capybara, .chimp, .gorilla, .pig, .snake, .crab, .octopus].contains(self) }

  /// The word in its speech bubble: a key of the language packs.
  private var wordKey: String {
    switch self {
    case .mouse, .hamster: return "word.mouse"
    case .capybara: return "word.capybara"
    case .asiandragon, .eurodragon: return "word.dragon"
    case .goat, .sheep, .chick, .rooster, .hen, .turkey, .peacock, .ostrich, .pig, .boar, .husky:
      return "word.\(rawValue)"
    case _ where family == .vehicle: return "word.\(rawValue)"
    default: return family == .cat ? "word.meow" : "word.\(family.rawValue)"
    }
  }
  var defaultWord: String { CatLang.english.strings[wordKey] ?? "MEOW!" }

  /// What it says when the user never changed the word.
  var localizedWord: String { CatLang.tr(wordKey) }

  /// What it says to itself, see `mutter` in roam.js, and how loud against its calls; nil: of this it makes no sound.
  func murmur(_ effect: CatSoundEffect) -> (sound: CatSoundEffect, volume: Double)? {
    let soft: Double = [
      .purring: 0.5, .snore: 0.35, .lap: 0.5, .munch: 0.45, .mew: 0.6, .ask: 0.85, .trill: 0.6, .chatter: 0.6, .yawn: 0.5, .sneeze: 0.6, .sniff: 0.45, .yowl: 0.6, .spit: 0.8,
    ][effect] ?? 1
    switch (family, effect) {
    case (.vehicle, _): return nil
    case (.cat, _), (.tiger, .purring), (.tiger, .spit), (.tiger, .chatter), (.tiger, .yawn): return (effect, soft)
    case (.tiger, .ask), (.tiger, .yowl), (.tiger, .mew): return (.growl, 0.6)
    case (.dog, .mew), (.dog, .trill): return (.yip, 0.6)
    case (.dog, .ask), (.dog, .chatter): return (.whine, 0.6)
    case (.dog, .spit), (.dog, .yowl): return (.growl, 0.7)
    case (.crab, .mew), (.octopus, .mew), (.snake, .mew): return (voice(.meow), 0.4)
    case (.crab, _), (.octopus, _), (.snake, _): return nil
    case (.tiger, .trill), (_, .yawn): return nil
    case (_, .snore), (_, .sneeze), (_, .sniff), (_, .lap), (_, .munch): return (effect, soft)
    case (_, .mew), (_, .ask), (_, .trill): return (voice(.meow), effect == .ask ? 0.6 : 0.4)
    default: return nil
    }
  }

  /// The same event sounds different from every animal.
  func voice(_ effect: CatSoundEffect) -> CatSoundEffect {
    switch (family, effect) {
    case (.dog, .meow): return self == .husky ? .howl : .bark
    case (.dog, .purr): return .pant
    case (.crab, .tapLeft), (.crab, .tapRight): return .snip
    case (.crab, .meow): return .clack
    case (.crab, .purr): return .bubbles
    case (.crab, .roll): return .scuttle
    case (.octopus, .meow), (.octopus, .purr): return .bubbles
    case (.octopus, .roll): return .slither
    case (.vehicle, .tapLeft), (.vehicle, .tapRight): return .blinker
    case (.vehicle, .meow):
      switch self {
      case .motorbike: return .engine
      case .truck: return .airhorn
      case .plane: return .propeller
      case .helicopter: return .chopper
      case .boat, .titanic: return .shiphorn
      case .submarine: return .sonar
      default: return .horn
      }
    case (.vehicle, .purr), (.vehicle, .roll), (.vehicle, .fall):
      switch self {
      case .plane: return effect == .fall ? .fall : .propeller
      case .helicopter: return effect == .fall ? .fall : .chopper
      case .boat, .titanic: return effect == .purr ? .engine : .splash
      case .submarine: return effect == .fall ? .splash : .bubbles
      default: return effect == .purr ? .engine : .skid
      }
    case (.rat, .meow): return self == .capybara ? .whistle : .squeak
    case (.ox, .meow): return .moo
    case (.tiger, .meow): return .roar
    case (.dragon, .meow): return .dragonRoar
    case (.snake, .meow), (.snake, .purr): return .hiss
    case (.snake, .roll): return .slither
    case (.horse, .meow): return .neigh
    case (.goat, .meow): return self == .sheep ? .baa : .bleat
    case (.monkey, .meow): return self == .gorilla ? .chest : .hoot
    case (.bird, .meow):
      switch self {
      case .chick: return .cheep
      case .rooster: return .crow
      case .turkey: return .gobble
      case .peacock: return .peacock
      case .ostrich: return .boom
      default: return .cluck
      }
    case (.pig, .meow): return .oink
    case (.dragon, .roll), (.dragon, .purr): return .flap
    case (.pig, .purr): return .munch
    case (.rat, .purr), (.rat, .roll): return self == .capybara ? .bubbles : effect == .purr ? .munch : self == .hamster ? .scuttle : .dig
    case (.ox, .purr), (.horse, .purr), (.goat, .purr), (.monkey, .purr): return .munch
    case (.bird, .purr): return self == .chick ? .cheep : .flap
    case (.dog, .roll), (.ox, .roll), (.horse, .roll), (.pig, .roll), (.bird, .roll), (.tiger, .roll): return .dig
    default: return effect
    }
  }

  /// Big animals sound deep and hollow, small ones high and thin.
  var voiceSize: CatVoiceSize {
    switch self {
    case .corgi: return CatVoiceSize(pitch: 1.12, body: 1.05)
    case .dachshund: return CatVoiceSize(pitch: 1.25, body: 1.1)
    case .poodle: return CatVoiceSize(pitch: 1.5, body: 1.2)
    case .hamster: return CatVoiceSize(pitch: 0.82)
    case .buffalo: return CatVoiceSize(pitch: 0.86, body: 0.92)
    case .gaur: return CatVoiceSize(pitch: 0.78, body: 0.86)
    case .yak: return CatVoiceSize(pitch: 0.72, body: 0.88)
    case .dairycow: return CatVoiceSize(pitch: 1.06)
    case .lion: return CatVoiceSize(pitch: 0.86, body: 0.93)
    case .tiger: return CatVoiceSize(pitch: 0.95, body: 0.97)
    case .leopard: return CatVoiceSize(pitch: 1.14, body: 1.05)
    case .cheetah: return CatVoiceSize(pitch: 1.5, body: 1.16)
    case .eurodragon: return CatVoiceSize(pitch: 0.9, body: 0.94)
    case .unicorn: return CatVoiceSize(pitch: 1.14, body: 1.06)
    case .monkey: return CatVoiceSize(pitch: 1.25, body: 1.12)
    case .boar: return CatVoiceSize(pitch: 0.76, body: 0.86)
    case .motorbike: return CatVoiceSize(pitch: 1.5)
    case .vf3: return CatVoiceSize(pitch: 1.3)
    case .phantom: return CatVoiceSize(pitch: 0.75)
    case .truck: return CatVoiceSize(pitch: 0.8)
    case .boat: return CatVoiceSize(pitch: 1.1)
    case .titanic: return CatVoiceSize(pitch: 0.62)
    default: return CatVoiceSize()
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
  case tangerine, duckling, frog, snail, butterfly
  case sprout, flower, wreath, mushroom, strawberry, egg
  case strawhat, cap, beanie, party, tophat, wizard, chef, crown, halo
  case headphones, glasses, sunglasses, scarf
  case flag, siren, taxi, luggage, surfboard
  var id: String { rawValue }
  var label: String { CatLang.tr("wear.\(rawValue)") }

  /// A tangerine is orange and a duckling yellow: these keep the colours they have in nature.
  var hasColour: Bool { ![.none, .tangerine, .duckling, .frog, .sprout, .egg, .strawberry, .chef, .halo, .taxi].contains(self) }

  /// What there is to choose from: nothing round the neck of a truck, no taxi sign on a cat.
  static func choices(for species: CatSpecies) -> [CatAccessory] {
    allCases.filter { acc in
      switch acc {
      case .siren, .taxi, .luggage, .surfboard: return species.family == .vehicle
      case .collar, .bow, .cape, .scarf, .headphones, .flower, .wreath: return species.family != .vehicle
      case .glasses, .sunglasses: return species.family != .vehicle && species != .crab
      default: return true
      }
    }
  }
}

enum CatPower: String, CaseIterable, Identifiable, Codable {
  case none, light, lightning, fire, ice, quake, shadow, stars
  var id: String { rawValue }
  var label: String { CatLang.tr("power.\(rawValue)") }
  var symbol: String {
    switch self {
    case .none: return "circle.slash"
    case .light: return "wand.and.rays"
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
  func label(for species: CatSpecies) -> String { CatLang.tr("toy.\(rawValue)", for: species) }
}

/// Whether the animal minds the pointer or goes its own way.
enum CatManner: String, CaseIterable, Identifiable, Codable {
  /// Always after the pointer; after it as long as it is near; never.
  case follow, near, roam
  var id: String { rawValue }
  var label: String { CatLang.tr("manner.\(rawValue)") }
  var note: String { CatLang.tr("manner.\(rawValue).note") }
  var symbol: String {
    switch self {
    case .follow: "cursorarrow.motionlines"
    case .near: "eye.fill"
    case .roam: "pawprint.fill"
    }
  }
}

/// What an animal is like while it goes its own way. What each of them does and leaves is in TEMPERS of roam.js.
enum CatTemper: String, CaseIterable, Identifiable, Codable {
  case lazy, playful, curious, shy, sweet, grumpy
  var id: String { rawValue }
  var label: String { CatLang.tr("temper.\(rawValue)") }
  var note: String { CatLang.tr("temper.\(rawValue).note") }
}

enum CatPointerStyle: String, CaseIterable, Identifiable, Codable {
  case none, dot, ring
  var id: String { rawValue }
  var label: String { CatLang.tr("pointer.\(rawValue)") }
}

enum CatPreviewAct: String, CaseIterable, Identifiable {
  case idle, walk, run, sit, loading, sleep, wake
  case pawLeft, pawRight, pawBoth, drag, spinFall, purr360, stretch, meow, roll, play

  var id: String { rawValue }
  /// Vehicles have no toys.
  static func choices(for species: CatSpecies) -> [CatPreviewAct] { allCases.filter { $0 != .play || species.family != .vehicle } }
  func label(for species: CatSpecies) -> String { CatLang.tr("move.\(rawValue)", for: species) }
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
  /// How many flames, stars or sparks: 1 as drawn, less is sparser, more is thicker.
  var powerDensity: Double = 1.0
  /// Empty: the effect keeps the colours it has in nature.
  var powerColor: String = ""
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
    powerDensity: Double = 1.0,
    powerColor: String = "",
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
    self.powerDensity = powerDensity
    self.powerColor = powerColor
    self.accent = accent
    self.outline = outline
    self.outlineWidth = outlineWidth
    self.word = word ?? species.defaultWord
  }

  enum CodingKeys: String, CodingKey {
    case id, name, species, pattern, patternSeed, fur, fur2, inner, eye, eyeRight, pupil, eyeSize, pupilSize, nose
    case chub, head, ears, earStyle, tail, fluff, accessory, accessoryColor
    case power, powerOpacity, powerLength, powerScale, powerDensity, powerColor, accent, outline, outlineWidth, word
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
    powerDensity = try c.decodeIfPresent(Double.self, forKey: .powerDensity) ?? 1.0
    powerColor = try c.decodeIfPresent(String.self, forKey: .powerColor) ?? ""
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
    CatStyle(
      id: "octopus", name: "Octopus", species: .octopus, pattern: .breed,
      fur: "E8735A", fur2: "FFD9C2", inner: "F2A0A0",
      eye: "FFF3DC", pupil: "2A1518", pupilSize: 0.8
    ),
    CatStyle(
      id: "pickup", name: "Pickup", species: .pickup, pattern: .breed,
      fur: "E3C9A0", fur2: "8C6B4A", inner: "C9CCD2",
      eye: "FFE9A8", pupil: "6FA3BF"
    ),
    CatStyle(
      id: "vf3", name: "VF3", species: .vf3, pattern: .breed,
      fur: "ECECE8", fur2: "2F6B62", inner: "A9AEB6",
      eye: "FFF6DC", pupil: "7C96A6"
    ),
    CatStyle(
      id: "phantom", name: "Phantom VIII", species: .phantom, pattern: .breed,
      fur: "F0EFEA", fur2: "4B4139", inner: "C6C3C0",
      eye: "FFF6DC", pupil: "7C93A4"
    ),
    CatStyle(
      id: "motorbike", name: "Motorbike", species: .motorbike, pattern: .breed,
      fur: "E8622C", fur2: "2E2C34", inner: "C9CCD2",
      eye: "FFE9A8", pupil: "8FC4DA"
    ),
    CatStyle(
      id: "truck", name: "Truck", species: .truck, pattern: .breed,
      fur: "3F78B8", fur2: "F2EEE4", inner: "D9503F",
      eye: "FFE9A8", pupil: "8CC0D8"
    ),
    CatStyle(
      id: "plane", name: "Plane", species: .plane, pattern: .breed,
      fur: "F7F5F0", fur2: "2FA39B", inner: "C9CCD2",
      eye: "FFE9A8", pupil: "6FB0CC"
    ),
    CatStyle(
      id: "helicopter", name: "Helicopter", species: .helicopter, pattern: .breed,
      fur: "DE3B33", fur2: "F8F4EC", inner: "C9CCD2",
      eye: "FFE9A8", pupil: "76B4D0"
    ),
    CatStyle(
      id: "boat", name: "Motorboat", species: .boat, pattern: .breed,
      fur: "F8F6F0", fur2: "2C6FA8", inner: "E9DCC4",
      eye: "FFE9A8", pupil: "83C2DA"
    ),
    CatStyle(
      id: "submarine", name: "Submarine", species: .submarine, pattern: .breed,
      fur: "F8C62C", fur2: "E8622C", inner: "C9CCD2",
      eye: "FFE9A8", pupil: "5FA8C8"
    ),
    CatStyle(
      id: "titanic", name: "Titanic", species: .titanic, pattern: .breed,
      fur: "25272F", fur2: "F6F3EA", inner: "E2A04C",
      eye: "FFE9A8", pupil: "6F9DB4"
    ),
    CatStyle(
      id: "mouse", name: "Mouse", species: .mouse, pattern: .breed,
      fur: "9DA3AD", fur2: "F1EFEF", inner: "F2AEB4",
      eye: "1C1412", pupil: "14100E", pupilSize: 0.9
    ),
    CatStyle(
      id: "hamster", name: "Hamster", species: .hamster, pattern: .breed,
      fur: "E3A35A", fur2: "FFFAF0", inner: "F4B7AE",
      eye: "1C1412", pupil: "14100E", pupilSize: 0.9
    ),
    CatStyle(
      id: "capybara", name: "Capybara", species: .capybara, pattern: .breed,
      fur: "A8764C", fur2: "6E4A32", inner: "5B3B2A",
      eye: "3A251A", pupil: "14100E", pupilSize: 0.78
    ),
    CatStyle(
      id: "buffalo", name: "Water Buffalo", species: .buffalo, pattern: .breed,
      fur: "5A5655", fur2: "BDB4A9", inner: "B08A83",
      eye: "3A251A", pupil: "14100E", pupilSize: 0.78
    ),
    CatStyle(
      id: "cow", name: "Cow", species: .cow, pattern: .breed,
      fur: "D99A52", fur2: "F6E2BF", inner: "EFC3A0",
      eye: "3A251A", pupil: "14100E", pupilSize: 0.78
    ),
    CatStyle(
      id: "dairycow", name: "Dairy Cow", species: .dairycow, pattern: .breed,
      fur: "CB8A50", fur2: "FFFDF8", inner: "F0B9A8",
      eye: "3A251A", pupil: "14100E", pupilSize: 0.78
    ),
    CatStyle(
      id: "holstein", name: "Holstein", species: .dairycow, pattern: .breed,
      fur: "1E1C1C", fur2: "FFFFFF", inner: "F0B9A8",
      eye: "3A251A", pupil: "14100E", pupilSize: 0.78
    ),
    CatStyle(
      id: "gaur", name: "Gaur", species: .gaur, pattern: .breed,
      fur: "4A3026", fur2: "EADBBB", inner: "A87A66",
      eye: "6B4526", pupil: "14100E", pupilSize: 0.78
    ),
    CatStyle(
      id: "yak", name: "Yak", species: .yak, pattern: .breed,
      fur: "DDD2BE", fur2: "5C4B40", inner: "B0766A",
      eye: "33241B", pupil: "14100E", pupilSize: 0.78
    ),
    CatStyle(
      id: "tiger", name: "Tiger", species: .tiger, pattern: .breed,
      fur: "F0912F", fur2: "1E1512", inner: "F7D9C4",
      eye: "E8B93A", pupil: "14100E", pupilSize: 0.6
    ),
    CatStyle(
      id: "panther", name: "Black Panther", species: .panther, pattern: .breed,
      fur: "1D1C22", fur2: "34323D", inner: "3A343C",
      eye: "B9D24A", pupil: "14100E", pupilSize: 0.55
    ),
    CatStyle(
      id: "leopard", name: "Leopard", species: .leopard, pattern: .breed,
      fur: "F0C36E", fur2: "33211A", inner: "F6E0BE",
      eye: "A9C25A", pupil: "14100E", pupilSize: 0.58
    ),
    CatStyle(
      id: "jaguar", name: "Jaguar", species: .jaguar, pattern: .breed,
      fur: "E3A047", fur2: "2A1A12", inner: "F6E0BE",
      eye: "C9B23C", pupil: "14100E", pupilSize: 0.58
    ),
    CatStyle(
      id: "cheetah", name: "Cheetah", species: .cheetah, pattern: .breed,
      fur: "EDBB62", fur2: "2A1C14", inner: "F6E0BE",
      eye: "D98A2B", pupil: "14100E", pupilSize: 0.62
    ),
    CatStyle(
      id: "lion", name: "Lion", species: .lion, pattern: .breed,
      fur: "E3AC58", fur2: "8A4A22", inner: "F3D3AE",
      eye: "C98425", pupil: "14100E", pupilSize: 0.6
    ),
    CatStyle(
      id: "asiandragon", name: "Asian Dragon", species: .asiandragon, pattern: .breed,
      fur: "D93A2B", fur2: "F6C343", inner: "FBE7A8",
      eye: "F6D23C", pupil: "14100E", pupilSize: 0.5
    ),
    CatStyle(
      id: "eurodragon", name: "European Dragon", species: .eurodragon, pattern: .breed,
      fur: "4FA35C", fur2: "F5DC95", inner: "E9824A",
      eye: "F2C12E", pupil: "14100E", pupilSize: 0.5
    ),
    CatStyle(
      id: "snake", name: "Snake", species: .snake, pattern: .breed,
      fur: "6FB04A", fur2: "2F6B36", inner: "F6EFB6",
      eye: "F0C330", pupil: "14100E", pupilSize: 0.5
    ),
    CatStyle(
      id: "horse", name: "Horse", species: .horse, pattern: .breed,
      fur: "A5622F", fur2: "3B241A", inner: "D9A583",
      eye: "33211A", pupil: "14100E", pupilSize: 0.78
    ),
    CatStyle(
      id: "unicorn", name: "Unicorn", species: .unicorn, pattern: .breed,
      fur: "FFFDFE", fur2: "E9A6E0", inner: "F9C6DA",
      eye: "8E6BD8", pupil: "14100E", pupilSize: 0.78
    ),
    CatStyle(
      id: "goat", name: "Goat", species: .goat, pattern: .breed,
      fur: "F3EEE4", fur2: "8B6A50", inner: "EDB9A8",
      eye: "E0A63C", pupil: "14100E", pupilSize: 0.6
    ),
    CatStyle(
      id: "sheep", name: "Sheep", species: .sheep, pattern: .breed,
      fur: "FCF8EE", fur2: "5A4A44", inner: "C99A90",
      eye: "E9D9B0", pupil: "14100E", pupilSize: 0.75
    ),
    CatStyle(
      id: "monkey", name: "Monkey", species: .monkey, pattern: .breed,
      fur: "9C6238", fur2: "F6D3AC", inner: "EDB08E",
      eye: "4A2C1A", pupil: "14100E", pupilSize: 0.78
    ),
    CatStyle(
      id: "chimp", name: "Chimpanzee", species: .chimp, pattern: .breed,
      fur: "35292A", fur2: "DDB18E", inner: "D59A7C",
      eye: "6B4224", pupil: "14100E", pupilSize: 0.78
    ),
    CatStyle(
      id: "gorilla", name: "Gorilla", species: .gorilla, pattern: .breed,
      fur: "42424B", fur2: "A3A7B0", inner: "5B545C",
      eye: "6B4224", pupil: "14100E", pupilSize: 0.78
    ),
    CatStyle(
      id: "chick", name: "Chick", species: .chick, pattern: .breed,
      fur: "FFD94F", fur2: "FFF1A8", inner: "F08A24",
      eye: "1C1412", pupil: "14100E", pupilSize: 0.9
    ),
    CatStyle(
      id: "rooster", name: "Rooster", species: .rooster, pattern: .breed,
      fur: "B4471F", fur2: "1F5A4C", inner: "E0322B",
      eye: "F0A62E", pupil: "14100E", pupilSize: 0.78
    ),
    CatStyle(
      id: "hen", name: "Hen", species: .hen, pattern: .breed,
      fur: "C77A42", fur2: "8A4A26", inner: "E2473D",
      eye: "F0A62E", pupil: "14100E", pupilSize: 0.78
    ),
    CatStyle(
      id: "turkey", name: "Turkey", species: .turkey, pattern: .breed,
      fur: "5B3A2A", fur2: "C98B4A", inner: "D8403A",
      eye: "3A251A", pupil: "14100E", pupilSize: 0.78
    ),
    CatStyle(
      id: "peacock", name: "Peacock", species: .peacock, pattern: .breed,
      fur: "1F62C4", fur2: "2E9E6B", inner: "F0B93A",
      eye: "1C1412", pupil: "14100E", pupilSize: 0.78
    ),
    CatStyle(
      id: "ostrich", name: "Ostrich", species: .ostrich, pattern: .breed,
      fur: "2B2829", fur2: "FBF8F2", inner: "EDB7A2",
      eye: "4A2C1A", pupil: "14100E", pupilSize: 0.78
    ),
    CatStyle(
      id: "pig", name: "Pig", species: .pig, pattern: .breed,
      fur: "F7B7B4", fur2: "FCD8D3", inner: "EE9A9C",
      eye: "33211A", pupil: "14100E", pupilSize: 0.78
    ),
    CatStyle(
      id: "boar", name: "Wild Boar", species: .boar, pattern: .breed,
      fur: "6E523E", fur2: "B89B7C", inner: "8E6A5C",
      eye: "2A1A12", pupil: "14100E", pupilSize: 0.78
    ),
  ]

  /// The gallery: the twelve signs in order, then everybody else.
  static let zodiac: [CatStyle] = CatSpecies.Family.allCases.flatMap { sign in
    builtins.filter { $0.species.family == sign }
  }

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
    s.pattern = (species.patterns + [.random, .random]).randomElement() ?? .random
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
    if species.family == .vehicle {  // clear glass, warm lamps, bright paint
      s.fur = randHex(h: h, s: .random(in: 0.45...0.85), b: .random(in: 0.72...0.96))
      s.fur2 = Bool.random() ? "F6F2EA" : "34323A"
      s.inner = randHex(h: h + 0.5, s: 0.5, b: 0.8)
      s.eye = "FFE9A8"
      s.eyeRight = s.eye
      s.pupil = "7FB4CC"
    }
    let things = CatAccessory.choices(for: species)
    s.accessory = Bool.random() ? .none : things.randomElement() ?? .none
    s.accessoryColor = randHex(h: h + 0.33, s: 0.76, b: 0.88)
    s.accent = s.eye
    s.ensureContrast()
    return s
  }
}

/// What the hidden WebKit page can draw for the settings and the menu bar.
enum CatPicture: Equatable, Sendable {
  case body, head
  case toy(CatIdleToy)
  case power(CatPower)
  case furniture(CatFurniture, String)
}

/// Manages cached thumbnails rendered by WebKit's CatRig, with immediate CoreGraphics vector fallback.
@MainActor
final class CatThumbStore: ObservableObject {
  static let shared = CatThumbStore()
  private var rendered: [String: NSImage] = [:]
  private var headIcons: [String: NSImage] = [:]
  private var pending: Set<String> = []
  private var latest: [String: NSImage] = [:]  // last picture of a tile: shown while its next one is on the way
  var renderer: ((CatStyle, Int, CatPicture, @escaping @MainActor (NSImage?) -> Void) -> Void)?
  var onHeadIconReady: ((CatStyle, NSImage) -> Void)?

  func image(for style: CatStyle, side: CGFloat = 72) -> NSImage {
    let bucket = 192
    let key = "body|\(bucket)|\(style.visualCacheKey)"
    if let img = rendered[key] { return img }
    requestRender(style: style, bucket: bucket, picture: .body, key: key)
    return latest[Self.slot(style)] ?? Self.fallbackPortrait(style: style, side: side)
  }

  /// The ball and the treat differ from animal to animal; the cat's own are drawn here.
  func toyImage(_ toy: CatIdleToy, for style: CatStyle, accentHex: String) -> NSImage {
    let own = style.species.family != .cat && (toy == .yarn || toy == .fish)
    let key = "toy|\(toy.rawValue)|\(style.species.rawValue)"
    if own, let img = rendered[key] { return img }
    if own { requestRender(style: style, bucket: 88, picture: .toy(toy), key: key) }
    return IdleToyArtwork.image(for: toy, side: 44, accentHex: accentHex)
  }

  /// The effect itself, in its own colours or the one that was picked; a plain symbol until it is drawn.
  func powerImage(_ power: CatPower, for style: CatStyle) -> NSImage? {
    guard power != .none else { return nil }
    let key = "power|\(power.rawValue)|\(style.powerColor)"
    if let img = rendered[key] { return img }
    requestRender(style: style, bucket: 88, picture: .power(power), key: key)
    return rendered["power|\(power.rawValue)|"]
  }

  /// A house or a post, in the colour of the theme; nothing until it is drawn.
  func furnitureImage(_ kind: CatFurniture, for style: CatStyle, accentHex: String) -> NSImage? {
    let key = "furniture|\(kind.rawValue)|\(accentHex)"
    if let img = rendered[key] { return img }
    requestRender(style: style, bucket: 88, picture: .furniture(kind, accentHex), key: key)
    return nil
  }

  private static func slot(_ s: CatStyle) -> String {
    "\(s.id)|\(s.species.rawValue)|\(s.earStyle.rawValue)|\(s.pattern.rawValue)|\(s.accessory.rawValue)"
  }

  func statusBarIcon(for style: CatStyle) -> NSImage {
    let key = "head|88|\(style.visualCacheKey)"
    if let img = headIcons[key] { return img }
    requestRender(style: style, bucket: 88, picture: .head, key: key)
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
    }
  }

  private func requestRender(style: CatStyle, bucket: Int, picture: CatPicture, key: String) {
    guard !pending.contains(key), let renderer else { return }
    pending.insert(key)
    renderer(style, bucket, picture) { [weak self] img in
      guard let self else { return }
      self.pending.remove(key)
      if let img {
        if picture == .head {
          img.size = NSSize(width: 22, height: 22)
          img.isTemplate = false
          if self.headIcons.count > 120 { self.headIcons.removeAll() }
          self.headIcons[key] = img
          self.onHeadIconReady?(style, img)
        } else {
          if self.rendered.count > 180 { self.rendered.removeAll() }
          self.rendered[key] = img
          if picture == .body {
            if self.latest.count > 180 { self.latest.removeAll() }
            self.latest[Self.slot(style)] = img
          }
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

  /// The card about the app is open in the studio.
  @Published var showAbout = false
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
      if let i = pack.firstIndex(of: selectedStyleId) {  // the two change places: the same animals stay out
        if style(oldValue) == nil { pack.remove(at: i) } else { pack[i] = oldValue }
      }
      settleTempers()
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
  /// A set from Fletch that stands in for the simple shapes: its id, or empty.
  @Published var pointerPack: String {
    didSet {
      guard !syncingDefaults else { return }
      defaults.set(pointerPack, forKey: CatPrefs.pointerPack)
      if !pointerPack.isEmpty && pointerStyle == .none { pointerStyle = .dot }
      onConfigChange?()
    }
  }
  /// Empty: the colour the pack comes with.
  @Published var pointerPackColor: String {
    didSet {
      guard !syncingDefaults else { return }
      defaults.set(pointerPackColor, forKey: CatPrefs.pointerPackColor)
      onConfigChange?()
    }
  }
  @Published var pointerPackScale: Double {
    didSet {
      guard !syncingDefaults else { return }
      defaults.set(pointerPackScale, forKey: CatPrefs.pointerPackScale)
      onConfigChange?()
    }
  }
  @Published var clickEffect: CatClickEffect {
    didSet {
      guard !syncingDefaults else { return }
      defaults.set(clickEffect.rawValue, forKey: CatPrefs.clickEffect)
      onConfigChange?()
    }
  }
  /// Empty: the effect keeps its own colours.
  /// A hex colour, ClickEffectArtwork.colorful, or empty for that of the effect.
  @Published var clickColor: String {
    didSet {
      guard !syncingDefaults else { return }
      defaults.set(clickColor, forKey: CatPrefs.clickColor)
      onConfigChange?()
    }
  }
  @Published var clickOpacity: Double {
    didSet {
      guard !syncingDefaults else { return }
      defaults.set(clickOpacity, forKey: CatPrefs.clickOpacity)
    }
  }
  @Published var clickSize: Double {
    didSet {
      guard !syncingDefaults else { return }
      defaults.set(clickSize, forKey: CatPrefs.clickSize)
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
  @Published var manner: CatManner {
    didSet {
      guard !syncingDefaults, manner != oldValue else { return }
      defaults.set(manner.rawValue, forKey: CatPrefs.manner)
      settleTempers()
      onMannerChange?()
    }
  }
  /// While they go their own way: only along the edge of the Dock, their things as well, and not all over the screen.
  @Published var shelf: Bool {
    didSet {
      guard !syncingDefaults, shelf != oldValue else { return }
      defaults.set(shelf, forKey: CatPrefs.shelf)
    }
  }
  /// While they go their own way: clicks go through them and their things, so that they are never in the way of any work.
  @Published var clickThrough: Bool {
    didSet {
      guard !syncingDefaults, clickThrough != oldValue else { return }
      defaults.set(clickThrough, forKey: CatPrefs.clickThrough)
    }
  }
  /// What has been put on the desktop for it.
  @Published var furniture: Set<CatFurniture> {
    didSet {
      guard !syncingDefaults, furniture != oldValue else { return }
      defaults.set(furniture.map(\.rawValue).sorted(), forKey: CatPrefs.furniture)
    }
  }
  /// Whom else it meets on the desktop: ids of styles, in the order they came.
  @Published var pack: [String] {
    didSet {
      guard !syncingDefaults, pack != oldValue else { return }
      defaults.set(pack, forKey: CatPrefs.pack)
      settleTempers()
    }
  }
  /// By the id of the style. An animal gets one by chance the first time it is out, and keeps it.
  @Published private(set) var tempers: [String: CatTemper] {
    didSet {
      guard tempers != oldValue else { return }
      defaults.set(tempers.mapValues(\.rawValue), forKey: CatPrefs.tempers)
    }
  }
  @Published var loginError: String?

  var onStateChange: (() -> Void)?
  var onStyleChange: (() -> Void)?
  var onConfigChange: (() -> Void)?
  var onLookChange: (() -> Void)?
  var onMannerChange: (() -> Void)?
  var onLanguageChange: (() -> Void)?

  static let packScales = 0.6...3.0
  static let clickSizes = 0.15...2.0
  static let clickOpacities = 0.1...1.0

  /// The ring takes the colour of the studio, everything else brings its own.
  var clickHex: String { clickColor.isEmpty && clickEffect == .ring ? look.accentHex : clickColor }

  init(defaults: UserDefaults = .standard) {
    self.defaults = defaults
    if defaults === UserDefaults.standard, let id = Bundle.main.bundleIdentifier,
      defaults.persistentDomain(forName: id)?.keys.contains(where: { $0.hasPrefix("cat.") }) != true
    {
      defaults.set(true, forKey: CatPrefs.loginPending)
    }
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
      CatPrefs.pointerOpacity: 1.0,
      CatPrefs.pointerClickPulse: true,
      CatPrefs.pointerPack: "",
      CatPrefs.pointerPackColor: "",
      CatPrefs.pointerPackScale: 1.0,
      CatPrefs.clickColor: "",
      CatPrefs.clickSize: 1.0,
      CatPrefs.clickOpacity: 1.0,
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
      CatPrefs.manner: CatManner.follow.rawValue,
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
    self.gap = CatGap.clamp(defaults.double(forKey: CatPrefs.gap))
    self.speed = defaults.double(forKey: CatPrefs.speed)
    self.hideCursor = defaults.bool(forKey: CatPrefs.hideCursor)
    // the simple paw became a set of pointers
    if defaults.string(forKey: CatPrefs.pointerStyle) == "paw" {
      if defaults.bool(forKey: CatPrefs.showDot), (defaults.string(forKey: CatPrefs.pointerPack) ?? "").isEmpty {
        let color = defaults.string(forKey: CatPrefs.pointerColor) ?? "333333"
        defaults.set("toe-beans", forKey: CatPrefs.pointerPack)
        defaults.set(color == "333333" ? "" : color, forKey: CatPrefs.pointerPackColor)
      }
      defaults.set(CatPointerStyle.dot.rawValue, forKey: CatPrefs.pointerStyle)
    }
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
    let savedOpacity = defaults.double(forKey: CatPrefs.pointerOpacity)
    self.pointerOpacity = savedOpacity == 0.94 ? 1 : max(0.15, min(1.0, savedOpacity))  // 0.94 is what it used to be until somebody changed it
    self.pointerPack = defaults.string(forKey: CatPrefs.pointerPack) ?? ""
    self.pointerPackColor = defaults.string(forKey: CatPrefs.pointerPackColor) ?? ""
    self.pointerPackScale = max(Self.packScales.lowerBound, min(Self.packScales.upperBound, defaults.double(forKey: CatPrefs.pointerPackScale)))
    // the ring used to come with the replaced pointer only
    let hadRing = defaults.bool(forKey: CatPrefs.pointerClickPulse) && defaults.bool(forKey: CatPrefs.hideCursor) && resolvedPointerStyle != .none
    self.clickEffect = CatClickEffect(rawValue: defaults.string(forKey: CatPrefs.clickEffect) ?? "") ?? (hadRing ? .ring : .none)
    self.clickColor = defaults.string(forKey: CatPrefs.clickColor) ?? ""
    self.clickOpacity = max(Self.clickOpacities.lowerBound, min(Self.clickOpacities.upperBound, defaults.double(forKey: CatPrefs.clickOpacity)))
    self.clickSize = max(Self.clickSizes.lowerBound, min(Self.clickSizes.upperBound, defaults.double(forKey: CatPrefs.clickSize)))
    self.hideTyping = defaults.bool(forKey: CatPrefs.hideTyping)
    self.allowNaps = defaults.bool(forKey: CatPrefs.allowNaps)
    self.reactVolume = defaults.bool(forKey: CatPrefs.reactVolume)
    self.reactLaunch = defaults.bool(forKey: CatPrefs.reactLaunch)
    self.coloredMenuIcon = defaults.bool(forKey: CatPrefs.coloredMenuIcon)
    self.sounds = defaults.bool(forKey: CatPrefs.sounds)
    self.soundVolume = max(0.05, min(1.0, defaults.double(forKey: CatPrefs.soundVolume)))
    self.idleToy = CatIdleToy(rawValue: defaults.string(forKey: CatPrefs.idleToy) ?? "") ?? .yarn
    self.look = ThemeLook(rawValue: defaults.string(forKey: CatPrefs.themeLook) ?? "") ?? .yarn
    self.manner = CatManner(rawValue: defaults.string(forKey: CatPrefs.manner) ?? "") ?? .follow
    self.shelf = defaults.bool(forKey: CatPrefs.shelf)
    self.clickThrough = defaults.bool(forKey: CatPrefs.clickThrough)
    self.pack = defaults.stringArray(forKey: CatPrefs.pack) ?? []
    self.furniture = Set((defaults.stringArray(forKey: CatPrefs.furniture) ?? []).compactMap(CatFurniture.stored))
    self.tempers = (defaults.dictionary(forKey: CatPrefs.tempers) ?? [:]).compactMapValues { ($0 as? String).flatMap(CatTemper.init) }
    settleTempers()
  }

  /// Syncs external UserDefaults writes (e.g. from automated tests or CLI defaults) back into CatModel.
  func syncFromUserDefaultsIfNeeded() {
    syncingDefaults = true
    defer { syncingDefaults = false }
    let dSize = defaults.double(forKey: CatPrefs.size)
    if dSize > 0 && abs(dSize - size) > 0.01 { size = dSize }
    let dGap = CatGap.clamp(defaults.double(forKey: CatPrefs.gap))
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
    customStyles.reversed() + CatStyle.zodiac
  }

  func style(_ id: String) -> CatStyle? {
    customStyles.first { $0.id == id } ?? CatStyle.builtins.first { $0.id == id }
  }

  var currentStyle: CatStyle { style(selectedStyleId) ?? CatStyle.builtins[0] }

  /// Each of them has a page and a window of its own: six at a time are company enough, for the Mac as well.
  static let companyLimit = 6
  /// So many besides the chosen one.
  static let packLimit = companyLimit - 1

  /// Those that are out with the chosen one while it goes its own way.
  var friends: [CatStyle] { pack.filter { $0 != selectedStyleId }.prefix(Self.packLimit).compactMap(style) }

  func isOut(_ id: String) -> Bool { friends.contains { $0.id == id } }

  /// One more on the desktop, or one less.
  func invite(_ id: String, _ out: Bool) {
    let rest = friends.map(\.id).filter { $0 != id }
    pack = out && id != selectedStyleId && rest.count < Self.packLimit ? rest + [id] : rest
  }

  /// Everybody who is out, the chosen one first.
  var company: [CatStyle] { [currentStyle] + friends }

  private func settleTempers() {
    guard manner != .follow else { return }
    for animal in company where tempers[animal.id] == nil { setTemper(nil, of: animal.id) }
  }

  /// `nil` leaves it to chance: another one than before, and if there is any left, one that nobody else out there has.
  func setTemper(_ temper: CatTemper?, of id: String) {
    let others = Set(company.filter { $0.id != id }.compactMap { tempers[$0.id] })
    let fresh = CatTemper.allCases.filter { $0 != tempers[id] }
    tempers[id] = temper ?? fresh.filter { !others.contains($0) }.randomElement() ?? fresh.randomElement()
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
    pack.removeAll { $0 == s.id }
    tempers[s.id] = nil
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

  func resetAccessoryToDefault() {
    editCurrentStyle {
      $0.accessory = .none
      $0.accessoryColor = "D8392F"
    }
  }

  func resetTrailToDefault() {
    editCurrentStyle {
      $0.power = .none
      $0.powerOpacity = 0.85
      $0.powerLength = 1.0
      $0.powerScale = 1.0
      $0.powerDensity = 1.0
      $0.powerColor = ""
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
    resetPointerShapeToDefault()
    resetClickToDefault()
  }

  func resetPointerShapeToDefault() {
    hideCursor = true
    pointerStyle = .dot
    pointerColor = "333333"
    pointerBorderColor = "FFFFFF"
    pointerSize = 11.0
    pointerOpacity = 1.0
    pointerPack = ""
    pointerPackColor = ""
    pointerPackScale = 1.0
  }

  func resetClickToDefault() {
    clickEffect = .ring
    clickColor = ""
    clickSize = 1.0
    clickOpacity = 1.0
  }

  func resetFollowToDefault() {
    size = 100.0
    opacity = 1.0
    gap = 0.0
    speed = CatFollower.instant
    hideTyping = false
  }

  func resetLifeToDefault() {
    manner = .follow
    shelf = false
    clickThrough = false
    furniture = []
    pack = []
    tempers = [:]
  }

  func resetReactionsToDefault() {
    idleToy = .yarn
    allowNaps = true
    reactVolume = true
    reactLaunch = true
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

  /// Somebody new gets it switched on, once, as soon as the app runs from where it stays. Whoever had the app already keeps what they have.
  func openAtLoginAtFirst() {
    guard defaults.bool(forKey: CatPrefs.loginPending), Bundle.main.bundlePath.contains("/Applications/") else { return }
    defaults.set(false, forKey: CatPrefs.loginPending)
    if SMAppService.mainApp.status == .notRegistered { try? SMAppService.mainApp.register() }
  }

  var launchAtLogin: Bool {
    get { SMAppService.mainApp.status == .enabled }
    set {
      objectWillChange.send()
      loginError = nil
      do {
        if newValue {
          try SMAppService.mainApp.register()
          // turned off in System Settings before: only there can it be allowed again
          if SMAppService.mainApp.status == .requiresApproval { SMAppService.openSystemSettingsLoginItems() }
        } else {
          try SMAppService.mainApp.unregister()
        }
      } catch {
        loginError = error.localizedDescription
      }
    }
  }

  /// `who`: the animal it comes from, if that is not the chosen one.
  func playSound(_ effect: CatSoundEffect, of who: CatSpecies? = nil) {
    guard sounds else { return }
    let species = who ?? currentStyle.species
    // scrolling goes on for seconds at a time: its sound stays in the background
    CatAudio.shared.play(species.voice(effect), volume: soundVolume * (effect == .roll ? 0.3 : 1), size: species.voiceSize)
  }

  func playMurmur(_ effect: CatSoundEffect, of species: CatSpecies) {
    guard sounds, let own = species.murmur(effect) else { return }
    CatAudio.shared.play(own.sound, volume: soundVolume * own.volume, size: species.voiceSize)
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
