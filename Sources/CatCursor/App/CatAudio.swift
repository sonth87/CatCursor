import AVFoundation
import Foundation

enum CatSoundEffect: String, CaseIterable, Sendable {
  case tapLeft
  case tapRight
  case meow
  case purr
  case roll
  case fall
  case yarn
  // Dogs
  case bark, howl, pant, dig
  // The crab
  case snip, clack, bubbles, scuttle
  // The rest of the zodiac
  case squeak, whistle, moo, roar, dragonRoar, hiss, slither, neigh, bleat, baa, hoot, chest
  case cheep, cluck, gobble, crow, peacock, boom, oink, munch, flap
  // Vehicles
  case blinker, horn, airhorn, shiphorn, sonar, engine, propeller, chopper, skid, splash
}

/// Zero-dependency procedural WAV synthesizer & non-blocking audio player pool.
final class CatAudio: @unchecked Sendable {
  static let shared = CatAudio()

  private let queue = DispatchQueue(label: "io.github.sonth87.CatCursor.audio", qos: .userInteractive)
  /// One recording: every animal has a voice of its own size, and calls differ a little from time to time.
  private struct Take: Hashable {
    var effect: CatSoundEffect
    var size: CatVoiceSize
    var number: Int
  }
  private var players: [Take: [AVAudioPlayer]] = [:]
  private var takes: [CatSoundEffect: Int] = [:]
  private var lastPlayTime: [CatSoundEffect: TimeInterval] = [:]

  func play(_ effect: CatSoundEffect, volume: Double, size: CatVoiceSize = CatVoiceSize()) {
    let clamped = Float(max(0.0, min(1.0, volume)))
    guard clamped > 0.005 else { return }
    queue.async { [self] in
      let now = ProcessInfo.processInfo.systemUptime
      let minInterval: TimeInterval
      switch effect {
      case .roll: minInterval = 0.3
      case .meow: minInterval = 0.35
      case .purr, .fall, .pant, .bubbles: minInterval = 0.6
      case .dig, .scuttle: minInterval = 0.3
      case .clack, .squeak, .cheep, .slither: minInterval = 0.45
      case .bark, .oink, .munch, .flap, .horn, .skid, .splash: minInterval = 0.7
      case .engine, .propeller, .chopper, .airhorn: minInterval = 1.0
      case .whistle, .bleat, .baa, .cluck, .gobble, .hiss: minInterval = 1.0
      case .moo, .roar, .dragonRoar, .neigh, .hoot, .chest, .crow, .peacock, .boom, .howl, .shiphorn, .sonar: minInterval = 1.6
      default: minInterval = 0.03
      }
      if let prev = lastPlayTime[effect], now - prev < minInterval { return }
      lastPlayTime[effect] = now

      let number = takes[effect, default: 0]
      takes[effect] = (number + 1) % 3
      let take = Take(effect: effect, size: size, number: Self.drawn.contains(effect) ? 0 : number)
      if players[take] == nil {
        let wav = Self.synthesizeWAV(for: effect, size: size, take: take.number)
        let poolCount = (effect == .tapLeft || effect == .tapRight) ? 4 : 2
        players[take] = (0..<poolCount).compactMap { _ in
          let p = try? AVAudioPlayer(data: wav)
          p?.prepareToPlay()
          return p
        }
      }
      guard let pool = players[take],
        let player = pool.first(where: { !$0.isPlaying }) ?? pool.first
      else { return }
      if player.isPlaying { player.currentTime = 0 }
      player.volume = clamped
      player.play()
    }
  }

  /// Sounds that are drawn sample by sample below rather than sung by CatVoices: always the same.
  private static let drawn: Set<CatSoundEffect> = [
    .tapLeft, .tapRight, .meow, .purr, .roll, .fall, .yarn, .snip, .clack, .bubbles, .scuttle,
  ]

  static func synthesizeWAV(for effect: CatSoundEffect, size: CatVoiceSize = CatVoiceSize(), take: Int = 0) -> Data {
    let sampleRate = 44100.0
    let duration: Double
    switch effect {
    case .tapLeft: duration = 0.065
    case .tapRight: duration = 0.058
    case .meow: duration = 0.38
    case .purr: duration = 0.82
    case .roll: duration = 0.19
    case .fall: duration = 0.52
    case .yarn: duration = 0.14
    case .snip: duration = 0.075
    case .clack: duration = 0.42
    case .bubbles: duration = 0.7
    case .scuttle: duration = 0.2
    default:
      let sung = CatVoices.samples(for: effect, size: size, take: take) ?? []
      return encodeWAV(samples: sung.map { Int16(max(-1, min(1, $0)) * 32000) }, sampleRate: UInt32(sampleRate))
    }

    let count = Int(sampleRate * duration)
    var pcm = [Int16](repeating: 0, count: count)
    var phase = 0.0
    var phase2 = 0.0
    var seed: UInt32 = 0x9E37_79B9
    // White noise in -1...1, the same every time.
    func noise() -> Double {
      seed ^= seed << 13
      seed ^= seed >> 17
      seed ^= seed << 5
      return Double(seed) / Double(UInt32.max) * 2.0 - 1.0
    }
    // A dry click of shell on shell.
    func click(_ x: Double, _ pitch: Double) -> Double {
      guard x >= 0 else { return 0 }
      return (0.55 * sin(2.0 * .pi * pitch * x) + 0.45 * noise()) * exp(-x * 150.0)
    }

    for i in 0..<count {
      let t = Double(i) / sampleRate
      let u = t / duration
      var sample = 0.0

      switch effect {
      case .tapLeft, .tapRight:
        let baseFreq = effect == .tapLeft ? 210.0 : 275.0
        let freq = baseFreq + 340.0 * exp(-t * 85.0)
        phase += 2.0 * .pi * freq / sampleRate
        let env = exp(-t * 58.0) * min(1.0, t / 0.003)
        sample = (0.78 * sin(phase) + 0.22 * sin(phase * 2.3)) * env * 0.55

      case .meow:
        // Expressive feline "mew~" pitch contour with warm vocal harmonics
        let rise = min(1.0, u / 0.24)
        let decay = max(0.0, (u - 0.24) / 0.76)
        let freq = 510.0 + 310.0 * sin(rise * .pi * 0.5) - 250.0 * pow(decay, 1.35)
          + 9.0 * sin(t * 36.0)
        phase += 2.0 * .pi * freq / sampleRate
        let env = sin(min(1.0, u / 0.12) * .pi * 0.5) * pow(max(0.0, 1.0 - u), 0.75)
        sample =
          (0.62 * sin(phase) + 0.26 * sin(phase * 2.0) + 0.12 * sin(phase * 3.0)) * env * 0.48

      case .purr:
        let rattle = 0.5 + 0.5 * sin(2.0 * .pi * 25.5 * t)
        let freq = 115.0 + 18.0 * rattle
        phase += 2.0 * .pi * freq / sampleRate
        phase2 += 2.0 * .pi * (freq * 1.5) / sampleRate
        let env = sin(u * .pi)
        sample = (0.7 * sin(phase) + 0.3 * sin(phase2)) * (0.35 + 0.65 * rattle) * env * 0.34

      case .roll:
        let freq = 320.0 + 190.0 * sin(u * .pi) + 45.0 * sin(t * 95.0)
        phase += 2.0 * .pi * freq / sampleRate
        let env = sin(u * .pi)
        sample = sin(phase) * env * 0.30

      case .fall:
        let freq = 660.0 * pow(0.38, u) + 32.0 * sin(t * 48.0)
        phase += 2.0 * .pi * freq / sampleRate
        let env = min(1.0, u / 0.06) * pow(1.0 - u, 0.65)
        sample = (0.75 * sin(phase) + 0.25 * sin(phase * 2.0)) * env * 0.42

      case .yarn:
        let freq = 260.0 + 220.0 * sin(u * .pi * 0.85)
        phase += 2.0 * .pi * freq / sampleRate
        let env = min(1.0, u / 0.08) * exp(-t * 22.0)
        sample = sin(phase) * env * 0.42

      case .snip:
        sample = (click(t, 1750.0) + 0.7 * click(t - 0.028, 2300.0)) * 0.6

      case .clack:
        for (n, at) in [0.0, 0.09, 0.2, 0.29].enumerated() {
          sample += click(t - at, n % 2 == 0 ? 1350.0 : 1800.0) * 0.6
        }

      case .bubbles:
        for (n, at) in [0.0, 0.12, 0.21, 0.36, 0.47].enumerated() where t >= at && t < at + 0.1 {
          let b = t - at
          let base = 480.0 + 130.0 * Double((n * 3) % 5)
          sample += sin(2.0 * .pi * (base * b + base * 4.0 * b * b)) * sin(b / 0.1 * .pi) * 0.3
        }

      case .scuttle:
        for k in 0..<5 {
          sample += click(t - Double(k) * 0.038, 2500.0 + 260.0 * Double(k % 3)) * 0.22
        }

      default: break
      }

      let clampedVal = max(-1.0, min(1.0, sample))
      pcm[i] = Int16(clampedVal * 32000.0)
    }

    return encodeWAV(samples: pcm, sampleRate: UInt32(sampleRate))
  }

  private static func encodeWAV(samples: [Int16], sampleRate: UInt32) -> Data {
    let dataSize = UInt32(samples.count * 2)
    let riffSize = 36 + dataSize
    var d = Data(capacity: Int(44 + dataSize))
    func putASCII(_ s: String) { d.append(contentsOf: s.utf8) }
    func putU32(_ v: UInt32) {
      var le = v.littleEndian
      withUnsafeBytes(of: &le) { d.append(contentsOf: $0) }
    }
    func putU16(_ v: UInt16) {
      var le = v.littleEndian
      withUnsafeBytes(of: &le) { d.append(contentsOf: $0) }
    }
    putASCII("RIFF")
    putU32(riffSize)
    putASCII("WAVE")
    putASCII("fmt ")
    putU32(16)
    putU16(1)  // PCM
    putU16(1)  // Mono
    putU32(sampleRate)
    putU32(sampleRate * 2)
    putU16(2)
    putU16(16)
    putASCII("data")
    putU32(dataSize)
    samples.withUnsafeBufferPointer { buf in
      d.append(UnsafeBufferPointer(
        start: UnsafeRawPointer(buf.baseAddress)?.assumingMemoryBound(to: UInt8.self),
        count: Int(dataSize)))
    }
    return d
  }
}
