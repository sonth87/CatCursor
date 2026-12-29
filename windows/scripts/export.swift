// Writes what the Windows app shares with the Mac app: the animals, their words and their voices.
import Foundation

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
  let sound = species.voice(effect)
  let sung = CatVoices.samples(for: sound) != nil
  let size = sung ? species.voiceSize : CatVoiceSize()
  let name = size == CatVoiceSize() ? sound.rawValue : "\(sound.rawValue)-\(Int(size.pitch * 100))-\(Int(size.body * 100))"
  if done.insert(name).inserted {
    try half(CatAudio.synthesizeWAV(for: sound, size: size)).write(to: voices.appendingPathComponent(name + ".wav"))
  }
  return name
}

let languages = ["en", "vi", "zh"]
func words(_ of: () -> String) -> [String: String] {
  var all: [String: String] = [:]
  for (code, pack) in zip(languages, [CatLang.english, CatLang.vietnamese, CatLang.chineseSimplified]) {
    CatLang.setLanguage(pack.id)
    all[code] = of()
  }
  return all
}

var animals: [[String: Any]] = []
for style in CatStyle.zodiac {
  CatLang.setLanguage(CatLang.english.id)
  let look = try JSONSerialization.jsonObject(with: Data(style.toJSONString().utf8))
  var sounds: [String: String] = [:]
  for effect in [CatSoundEffect.tapLeft, .tapRight, .meow, .purr, .roll, .fall] { sounds[effect.rawValue] = try voice(style.species, effect) }
  animals.append([
    "id": style.id, "family": style.species.family.rawValue, "name": words { style.displayTitle },
    "word": words { style.species.localizedWord }, "style": look, "sounds": sounds,
    "patterns": style.species.patterns.map(\.rawValue), "earStyles": style.species.earStyles.map(\.rawValue),
    "hasTail": style.species.hasTail, "hasFluff": style.species.hasFluff,
    "accessories": CatAccessory.choices(for: style.species).map(\.rawValue), "moves": CatPreviewAct.choices(for: style.species).map(\.rawValue),
  ])
}
// The words of the tray menu and the studio. What only the Mac can do is left out.
let kinds = ["action.", "delete.", "ears.", "edit.", "gallery.", "move.", "pattern.", "stage.", "state.", "surprise.", "tab.", "toy.", "wear."]
let single = ["menu.sounds", "menu.quit", "menu.customize", "sign.mine", "cursor.size", "cursor.opacity", "cursor.gap", "cursor.speed", "cursor.speedHelp", "cursor.naps", "cursor.sounds", "cursor.volume"]
let keys = single + CatLang.english.strings.keys.filter { k in kinds.contains { k.hasPrefix($0) } }
let data: [String: Any] = [
  "animals": animals,
  "families": CatSpecies.Family.allCases.map { f in ["id": f.rawValue, "name": words { f.label }] as [String: Any] },
  "powers": CatPower.allCases.map { p in ["id": p.rawValue, "name": words { p.label }] as [String: Any] },
  "uncoloured": CatAccessory.allCases.filter { !$0.hasColour }.map(\.rawValue), "toys": CatIdleToy.allCases.map(\.rawValue),
  "text": Dictionary(uniqueKeysWithValues: keys.map { k in (k, words { CatLang.tr(k) }) }),
]
try JSONSerialization.data(withJSONObject: data, options: [.sortedKeys, .prettyPrinted]).write(to: out.appendingPathComponent("animals.json"))
print("\(animals.count) animals, \(done.count) voices")
