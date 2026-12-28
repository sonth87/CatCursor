import Foundation

/// Horns, engines, blades and water, made sample by sample. `size.pitch` makes the machine smaller or larger.
enum CatEngines {
  private static let rate = 44100.0

  static func samples(for effect: CatSoundEffect, size: CatVoiceSize = CatVoiceSize()) -> [Double]? {
    let p = size.pitch
    switch effect {
    case .blinker:  // the relay: tick, tock
      return make(0.13, level: 0.05) { t, noise, m in
        func tick(_ x: Double, _ hz: Double) -> Double { x < 0 ? 0 : (sin(2 * .pi * hz * x) + 0.5 * noise) * exp(-x * 260) }
        return tick(t, 1900) + 0.8 * tick(t - 0.075, 1350)
      }
    case .horn:  // two short ones, two notes a third apart
      return make(0.46, level: 0.075) { t, noise, m in
        let on = gate(t, 0, 0.15) + gate(t, 0.22, 0.44)
        return m.soft(reed(m.turn(0, 415 * p), 7) + 0.9 * reed(m.turn(1, 523 * p), 7), 3200) * on
      }
    case .airhorn:  // three trumpets on the roof, blown with much air
      return make(1.0, level: 0.08) { t, noise, m in
        let bend = 1 - 0.05 * exp(-t * 22) - 0.04 * max(0, t - 0.86) / 0.14
        let chord = reed(m.turn(0, 220 * p * bend), 12) + 0.9 * reed(m.turn(1, 277 * p * bend), 12) + 0.8 * reed(m.turn(2, 330 * p * bend), 11)
        return m.soft(chord + 0.35 * noise, 2600) * gate(t, 0, 0.96)
      }
    case .shiphorn:
      return make(1.15, level: 0.075) { t, noise, m in
        let on = gate(t, 0, 0.32) + gate(t, 0.44, 1.12)
        return m.soft(reed(m.turn(0, 174 * p), 9) + 0.8 * reed(m.turn(1, 176.4 * p), 9) + 0.5 * reed(m.turn(2, 262 * p), 6) + 0.2 * noise, 1500) * on
      }
    case .sonar:
      return make(1.5, level: 0.05) { t, noise, m in
        func ping(_ x: Double) -> Double { x < 0 ? 0 : (sin(2 * .pi * 1180 * p * x) + 0.3 * sin(2 * .pi * 2362 * p * x) * exp(-x * 9)) * min(1, x / 0.004) * exp(-x * 4.6) }
        return ping(t) + 0.26 * ping(t - 0.42) + 0.1 * ping(t - 0.84)
      }
    case .engine:  // blipped twice
      return make(1.0, level: 0.07) { t, noise, m in
        let push = bump(t, 0.02, 0.16, 0.42) + 1.25 * bump(t, 0.4, 0.62, 1.0)
        let phase = m.turn(0, (34 + 74 * push) * p)
        let fire = pow(1 - phase, 3) * (1 + 0.5 * noise) + 0.55 * pow(1 - (phase * 2).truncatingRemainder(dividingBy: 1), 4)
        return m.body(fire - 0.32, 150 * sqrt(p), 420 * sqrt(p)) * (0.35 + 0.65 * min(1, push)) * gate(t, 0, 0.97)
      }
    case .propeller:  // comes nearer, passes, goes: lower as it leaves
      return make(1.15, level: 0.06) { t, noise, m in
        let away = 1 / (1 + exp(-(t - 0.55) * 11)), near = 1 / (1 + pow((t - 0.55) / 0.24, 2))
        let f = (112 - 30 * away) * p
        return m.soft(reed(m.turn(0, f), 14) + 0.7 * reed(m.turn(1, f * 1.52), 10) + 0.35 * noise, 900 + 1900 * near) * (0.12 + 0.88 * near) * gate(t, 0, 1.12)
      }
    case .chopper:
      return make(1.05, level: 0.06) { t, noise, m in
        let phase = m.turn(0, 13.5 * p), slap = pow(1 - phase, 5)
        let air = m.body(noise * (0.12 + slap) + 1.6 * slap * sin(2 * .pi * 82 * t), 170, 620)
        return (air + 0.02 * sin(2 * .pi * 940 * t)) * bump(t, 0, 0.5, 1.04)
      }
    case .skid:  // rubber that sings on the road
      return make(0.62, level: 0.045) { t, noise, m in
        let f = (930 + 210 * exp(-t * 9) - 170 * t + 26 * sin(2 * .pi * 31 * t)) * p
        return (reed(m.turn(0, f), 4) * (0.7 + 0.3 * noise) + 0.45 * reed(m.turn(1, f * 1.34), 3) + 0.5 * m.soft(noise, 3400)) * gate(t, 0, 0.5) * exp(-t * 1.6)
      }
    case .splash:
      return make(0.7, level: 0.05) { t, noise, m in
        let f = 700 + 2600 * exp(-t * 6)
        return m.soft(noise, f) * min(1, t / 0.02) * exp(-t * 5.2) + 0.25 * m.soft2(noise, 5200) * bump(t, 0.12, 0.26, 0.68)
      }
    default: return nil
    }
  }

  /// What a sound remembers from one sample to the next.
  private struct Memory {
    private var phase = [0.0, 0.0, 0.0]
    private var low = [0.0, 0.0, 0.0, 0.0]
    private var ring = [(0.0, 0.0), (0.0, 0.0)]

    /// Where the wheel of oscillator `n` stands, 0..<1.
    mutating func turn(_ n: Int, _ hz: Double) -> Double {
      phase[n] = (phase[n] + hz / rate).truncatingRemainder(dividingBy: 1)
      return phase[n]
    }
    private mutating func pass(_ x: Double, _ hz: Double, _ n: Int) -> Double {
      let k = 1 - exp(-2 * .pi * hz / rate)
      low[n] += (x - low[n]) * k
      low[n + 1] += (low[n] - low[n + 1]) * k
      return low[n + 1]
    }
    mutating func soft(_ x: Double, _ hz: Double) -> Double { pass(x, hz, 0) }
    mutating func soft2(_ x: Double, _ hz: Double) -> Double { pass(x, hz, 2) }
    /// The pipe and the bonnet: two notes at which everything rings.
    mutating func body(_ x: Double, _ a: Double, _ b: Double) -> Double {
      var y = 0.12 * x
      for (n, hz) in [a, b].enumerated() {
        let r = exp(-.pi * hz * 0.55 / rate)
        let v = (1 - r) * x + 2 * r * cos(2 * .pi * hz / rate) * ring[n].0 - r * r * ring[n].1
        ring[n] = (v, ring[n].0)
        y += v * (n == 0 ? 5 : 2.4)
      }
      return y
    }
  }

  /// A reed: many overtones, each weaker than the one below.
  private static func reed(_ phase: Double, _ overtones: Int) -> Double {
    (1...overtones).reduce(0) { $0 + sin(2 * .pi * phase * Double($1)) / Double($1) }
  }
  private static func gate(_ t: Double, _ from: Double, _ to: Double) -> Double {
    min(1, max(0, (t - from) / 0.012)) * min(1, max(0, (to - t) / 0.03))
  }
  private static func bump(_ t: Double, _ from: Double, _ top: Double, _ to: Double) -> Double {
    guard t > from, t < to else { return 0 }
    let k = t < top ? (t - from) / (top - from) : (to - t) / (to - top)
    return k * k * (3 - 2 * k)
  }

  /// All of them end up equally loud: the loudest 60 ms reach `level`.
  private static func make(_ seconds: Double, level: Double, _ f: (Double, Double, inout Memory) -> Double) -> [Double] {
    var seed: UInt32 = 0x9E37_79B9
    var memory = Memory()
    var y = (0..<Int(seconds * rate)).map { i -> Double in
      seed ^= seed << 13
      seed ^= seed >> 17
      seed ^= seed << 5
      return f(Double(i) / rate, Double(seed) / Double(UInt32.max) * 2 - 1, &memory)
    }
    let window = Int(0.06 * rate)
    var sum = 0.0
    var most = 1e-9
    var low = 0.0
    for i in y.indices {
      low += (y[i] - low) * 0.008  // no rumble below what a small speaker can give
      y[i] -= low
      sum += y[i] * y[i]
      if i >= window { sum -= y[i - window] * y[i - window] }
      most = max(most, sum / Double(window))
    }
    let gain = level / sqrt(most)
    let fade = min(y.count / 4, Int(0.01 * rate))
    for i in y.indices {
      y[i] = tanh(y[i] * gain * 1.1) / 1.1
      let end = y.count - 1 - i
      if end < fade { y[i] *= Double(end) / Double(fade) }
    }
    return y
  }
}
