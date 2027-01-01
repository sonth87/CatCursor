// Writes what the Windows app shares with the Mac app: the animals, their words and their voices.
import SwiftUI

let out = URL(fileURLWithPath: CommandLine.arguments[1])
let voices = out.appendingPathComponent("voices")
try FileManager.default.createDirectory(at: voices, withIntermediateDirectories: true)

/// 44.1 kHz down to 22.05 kHz: nothing in these voices is higher than that can carry.
func half(_ wav: Data) -> Data {
  let x = wav.dropFirst(44).withUnsafeBytes { raw in
    stride(from: 0, to: raw.count - 1, by: 2).map { Double(raw.loadUnaligned(fromByteOffset: $0, as: Int16.self)) }
  }
  var pcm = Data()
  for i in stride(from: 0, to: x.count, by: 2) {
    var y = 0.0
    for (k, g) in [(-3, -1.0), (-1, 9.0), (0, 16.0), (1, 9.0), (3, -1.0)] where x.indices.contains(i + k) { y += x[i + k] * g / 32 }
    withUnsafeBytes(of: Int16(max(-32767, min(32767, y))).littleEndian) { pcm.append(contentsOf: $0) }
  }
  var head = wav.prefix(44)
  func put(_ v: UInt32, _ at: Int) { withUnsafeBytes(of: v.littleEndian) { head.replaceSubrange(at..<at + 4, with: $0) } }
  put(UInt32(36 + pcm.count), 4)
  put(22050, 24)
  put(44100, 28)
  put(UInt32(pcm.count), 40)
  return head + pcm
}

var done = Set<String>()
func voice(_ species: CatSpecies, _ effect: CatSoundEffect) throws -> String {
  try voice(species, sound: species.voice(effect))
}

/// The voices that are never heard the same way twice running: name, name.2, name.3.
let lively: Set<CatSoundEffect> = [.meow, .mew, .ask, .trill, .yowl, .yip, .bark]
/// These are the same from a small animal and a large one.
let common: Set<CatSoundEffect> = [.purring, .snore, .lap, .yawn, .sneeze, .sniff, .spit, .chatter]
var several = Set<String>()
func voice(_ species: CatSpecies, sound: CatSoundEffect) throws -> String {
  let sung = CatVoices.samples(for: sound) != nil
  let size = sung && !common.contains(sound) ? species.voiceSize : CatVoiceSize()
  let name = size == CatVoiceSize() ? sound.rawValue : "\(sound.rawValue)-\(Int(size.pitch * 100))-\(Int(size.body * 100))"
  if done.insert(name).inserted {
    try half(CatAudio.synthesizeWAV(for: sound, size: size)).write(to: voices.appendingPathComponent(name + ".wav"))
    if lively.contains(sound) {
      several.insert(name)
      for take in 1...2 { try half(CatAudio.synthesizeWAV(for: sound, size: size, take: take)).write(to: voices.appendingPathComponent("\(name).\(take + 1).wav")) }
    }
  }
  return name
}

/// What the Mac's words say of the Mac.
func ofWindows(_ s: String) -> String {
  var s = s
  for (mac, windows) in [
    ("Control-Option-Command-C (⌃⌥⌘C)", "Ctrl+Alt+Shift+C"), ("On this Mac", "On this computer"), ("the volume of the Mac", "the volume of the computer"),
    ("Trên máy Mac này", "Trên máy tính này"), ("在这台 Mac 上", "在这台电脑上"), ("调低 Mac 的音量", "调低电脑的音量"), ("macOS", "Windows"),
  ] { s = s.replacingOccurrences(of: mac, with: windows) }
  return s
}
func code(_ pack: CatLanguagePack) -> String { String(pack.id.prefix(2)) }
/// In every language of the app; what is not translated is left out, and the page falls back to English.
func words(_ of: () -> String) -> [String: String] {
  var all: [String: String] = [:]
  for pack in CatLang.packs {
    CatLang.setLanguage(pack.id)
    let word = ofWindows(of())
    if word != all["en"] { all[code(pack)] = word }
  }
  return all
}

var animals: [[String: Any]] = []
for style in CatStyle.zodiac {
  CatLang.setLanguage(CatLang.english.id)
  let look = try JSONSerialization.jsonObject(with: Data(style.toJSONString().utf8))
  var sounds: [String: String] = [:]
  for effect in [CatSoundEffect.tapLeft, .tapRight, .meow, .purr, .roll, .fall, .yarn] { sounds[effect.rawValue] = try voice(style.species, effect) }
  var murmurs: [String: [Any]] = [:]
  for effect in [CatSoundEffect.mew, .ask, .trill, .chatter, .spit, .yowl, .purring, .snore, .lap, .munch, .yawn, .sneeze, .sniff] {
    if let own = style.species.murmur(effect) { murmurs[effect.rawValue] = [try voice(style.species, sound: own.sound), own.volume] }
  }
  animals.append([
    "id": style.id, "family": style.species.family.rawValue, "name": words { style.displayTitle },
    "word": words { style.species.localizedWord }, "style": look, "sounds": sounds, "murmurs": murmurs,
    "patterns": style.species.patterns.map(\.rawValue), "earStyles": style.species.earStyles.map(\.rawValue),
    "hasTail": style.species.hasTail, "hasFluff": style.species.hasFluff,
    "accessories": CatAccessory.choices(for: style.species).map(\.rawValue), "moves": CatPreviewAct.choices(for: style.species).map(\.rawValue),
    "things": CatFurniture.offered.filter { $0.suits(style.species) }.map(\.rawValue), "search": StudioSearch.words(for: style),
  ])
}
// The tray menu of Windows still goes by the signs, which the Mac no longer names.
let families: [String: [String: String]] = [
  "rat": ["en": "Rat", "vi": "Tý", "zh": "鼠"],
  "ox": ["en": "Ox", "vi": "Sửu", "zh": "牛"],
  "tiger": ["en": "Tiger", "vi": "Dần", "zh": "虎"],
  "cat": ["en": "Cat", "vi": "Mão", "zh": "猫"],
  "dragon": ["en": "Dragon", "vi": "Thìn", "zh": "龙"],
  "snake": ["en": "Snake", "vi": "Tỵ", "zh": "蛇"],
  "horse": ["en": "Horse", "vi": "Ngọ", "zh": "马"],
  "goat": ["en": "Goat", "vi": "Mùi", "zh": "羊"],
  "monkey": ["en": "Monkey", "vi": "Thân", "zh": "猴"],
  "bird": ["en": "Rooster", "vi": "Dậu", "zh": "鸡"],
  "dog": ["en": "Dog", "vi": "Tuất", "zh": "狗"],
  "pig": ["en": "Pig", "vi": "Hợi", "zh": "猪"],
  "crab": ["en": "Crab", "vi": "Cua", "zh": "螃蟹"],
  "octopus": ["en": "Octopus", "vi": "Bạch tuộc", "zh": "章鱼"],
  "vehicle": ["en": "Vehicles", "vi": "Phương tiện", "zh": "交通工具"],
]

// All words but the names of the animals, which they carry themselves, and what only a Mac has.
let left = ["style.", "species.", "info.menuColor", "cursor.menuColor"]
let keys = CatLang.english.strings.keys.filter { k in !left.contains { k.hasPrefix($0) } }
let data: [String: Any] = [
  "animals": animals, "lively": several.sorted(),
  "languages": CatLang.packs.map { ["id": code($0), "name": $0.name] },
  "families": CatSpecies.Family.allCases.map { f in ["id": f.rawValue, "name": families[f.rawValue] ?? [:]] as [String: Any] },
  "powers": CatPower.allCases.map { p in ["id": p.rawValue, "name": words { p.label }] as [String: Any] },
  "uncoloured": CatAccessory.allCases.filter { !$0.hasColour }.map(\.rawValue), "toys": CatIdleToy.allCases.map(\.rawValue),
  "things": CatFurniture.offered.map(\.rawValue), "flat": CatFurniture.allCases.filter(\.isFlat).map(\.rawValue),
  "standing": CatFurniture.standing.map(\.rawValue), "moving": CatFurniture.moving.map(\.rawValue), "loose": LooseToyKind.allCases.map(\.name),
  "notes": Dictionary(uniqueKeysWithValues: CatFurniture.offered.map { kind in (kind.rawValue, words { kind.note }) }),
  "tempers": CatTemper.allCases.map(\.rawValue),
  "clicks": CatClickEffect.allCases.map { ["id": $0.rawValue, "seconds": $0.duration, "hex": $0.naturalHex, "ground": $0.isOnGround, "at": $0.portraitTime] as [String: Any] },
  "shapes": CatPointerStyle.allCases.map { ["id": $0.rawValue, "search": StudioSearch.words(for: $0)] },
  "roles": PointerRole.allCases.map(\.rawValue), "movingPacks": PointerPacks.moving.sorted(),
  "text": Dictionary(uniqueKeysWithValues: keys.map { k in (k, words { CatLang.tr(k) }) }),
]
try JSONSerialization.data(withJSONObject: data, options: [.sortedKeys]).write(to: out.appendingPathComponent("animals.json"))

// The packs only have an English name; the words to find them by are the Mac's.
let index = out.deletingLastPathComponent().deletingLastPathComponent().deletingLastPathComponent().appendingPathComponent("Resources/Pointers/index.json")
let packs = try JSONDecoder().decode([PointerPack].self, from: Data(contentsOf: index))
CatLang.setLanguage(CatLang.english.id)
try JSONSerialization.data(withJSONObject: Dictionary(uniqueKeysWithValues: packs.map { ($0.id, StudioSearch.words(for: $0)) }), options: [.sortedKeys])
  .write(to: out.appendingPathComponent("pointers.json"))

/// Black drawings, which the page takes as stencils, and two faces.
@MainActor func icons() throws {
  let folder = out.appendingPathComponent("icons")
  try FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
  func write(_ view: some View, _ name: String) throws {
    let renderer = ImageRenderer(content: view)
    renderer.scale = 3
    guard let image = renderer.cgImage, let png = NSBitmapImageRep(cgImage: image).representation(using: .png, properties: [:]) else {
      fatalError("no picture of \(name)")
    }
    try png.write(to: folder.appendingPathComponent(name + ".png"))
  }
  let all: [(StudioIcon, String)] = [
    (.coat, "coat"), (.face, "face"), (.shape, "shape"), (.extras, "extras"), (.trail, "trail"), (.sticker, "sticker"), (.follow, "follow"), (.life, "life"),
    (.reacts, "reacts"), (.pointer, "pointer"), (.click, "click"), (.animals, "animals"),
  ]
  for (icon, name) in all { try write(StudioIconView(icon: icon, side: 24).foregroundStyle(.black), name) }
  try write(StudioFace(page: .animal), "page-animal")
  try write(StudioFace(page: .pointer), "page-pointer")
  try write(SwatchFan(side: 24), "fan")
  try write(YarnBallIcon(color: .catHex("C23A54"), side: 34), "yarn")
  try write(YarnBallIcon(color: .catHex("F3CB57"), side: 34), "yarn-gold")
}
try MainActor.assumeIsolated { try icons() }
print("\(animals.count) animals, \(done.count) voices, \(keys.count) words")
