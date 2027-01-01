import Foundation

/// How large the animal is that makes a sound: `pitch` moves the voice, `body` the hollow of the mouth and throat.
struct CatVoiceSize: Hashable, Sendable {
  var pitch = 1.0
  var body = 1.0
}

/// The colour of one voice, on top of the call it sings. Factors unless it says otherwise.
struct CatVoiceTone: Sendable {
  var pitch = 1.0
  /// How far the voice bends: below 1 flatter, above 1 wilder.
  var bend = 1.0
  /// The three resonances: how high they lie ...
  var low = 1.0
  var middle = 1.0
  var high = 1.0
  /// ... how blurred they are, and how strong the upper two.
  var width = 1.0
  var middleGain = 1.0
  var highGain = 1.0
  var breath = 1.0
  /// Added.
  var rough = 0.0
  var jitter = 1.0
  var shakeRate = 1.0
  var shake = 1.0
  var edge = 1.0
  var force = 1.0
  var time = 1.0
  /// Added: how unsteady the breath behind the voice is.
  var waver = 0.05
  /// Added: how much of the surroundings answers.
  var room = 0.1
}

/// Animal calls, made the way a throat makes them: vocal folds (a buzzing pulse) and breath (noise),
/// both shaped by the resonances of throat and mouth, which open and close during the call.
struct CatThroat {
  /// Values over time: (moment, value), eased from one to the next.
  typealias Line = [(Double, Double)]

  /// One uninterrupted call. Moments run 0...1 over its length.
  struct Call {
    var at = 0.0
    var long: Double
    /// Height of the voice in Hz.
    var pitch: Line
    /// Loudness.
    var loud: Line
    /// Resonances: how high (Hz), how wide (Hz), how strong.
    var mouth: [(Line, Double, Double)] = []
    /// Share of the bare voice beside the resonances. A whistle is nothing else.
    var bare = 0.0
    /// Breath among the voice, 0...1.
    var breath = 0.05
    /// Folds that beat unevenly: 0 clear, 1 a growl.
    var rough = 0.0
    var jitter = 0.006
    /// Trembling: how fast, how much in height, how much in loudness.
    var shake = (rate: 0.0, pitch: 0.0, loud: 0.0)
    /// Above this the folds lose their edge (Hz).
    var edge = 5000.0
    /// Overdriven like a throat at full force.
    var force = 1.0
    /// A pure tone rather than a buzz.
    var whistle = false
  }

  static let rate = 44100.0
  private var seed: UInt32
  private let tone: CatVoiceTone
  private(set) var out: [Double]

  init(seconds: Double, seed: UInt32, tone: CatVoiceTone = CatVoiceTone()) {
    self.seed = seed
    self.tone = tone
    // the last bit is for the echo to die away
    out = [Double](repeating: 0, count: Int((seconds * tone.time + 0.18) * Self.rate))
  }

  /// White noise in -1...1, the same for the same seed.
  mutating func noise() -> Double {
    seed ^= seed << 13
    seed ^= seed >> 17
    seed ^= seed << 5
    return Double(seed) / Double(UInt32.max) * 2.0 - 1.0
  }

  static func value(_ line: Line, _ x: Double) -> Double {
    guard let first = line.first, let last = line.last else { return 0 }
    if x <= first.0 { return first.1 }
    if x >= last.0 { return last.1 }
    for i in 1..<line.count where x <= line[i].0 {
      let (a, b) = (line[i - 1], line[i])
      let k = (x - a.0) / max(1e-6, b.0 - a.0)
      return a.1 + (b.1 - a.1) * k * k * (3 - 2 * k)
    }
    return last.1
  }

  /// A resonance: rings at `hz`, the narrower the longer.
  struct Ring {
    var y1 = 0.0
    var y2 = 0.0
    mutating func pass(_ x: Double, hz: Double, width: Double) -> Double {
      let r = exp(-.pi * width / CatThroat.rate)
      let w = 2 * .pi * min(hz, 18000) / CatThroat.rate
      let gain = (1 - r) * sqrt(1 - 2 * r * cos(2 * w) + r * r)
      let y = gain * x + 2 * r * cos(w) * y1 - r * r * y2
      y2 = y1
      y1 = y
      return y
    }
  }

  mutating func add(_ c: Call, size: CatVoiceSize) {
    let start = Int(c.at * tone.time * Self.rate)
    let long = c.long * tone.time
    let count = Int(long * Self.rate)
    let middle = exp(c.pitch.map { log($0.1) }.reduce(0, +) / Double(max(1, c.pitch.count)))
    let place = [tone.low, tone.middle, tone.high, tone.high]
    let strong = [1, tone.middleGain, tone.highGain, tone.highGain]
    let rough = min(1, max(0, c.rough + tone.rough))
    let breath = min(1, c.breath * tone.breath)
    let force = c.force * tone.force
    var waver = 0.0
    var rings = [Ring](repeating: Ring(), count: c.mouth.count)
    var phase = 0.0
    var beat = 1.0
    var odd = false
    var drift = 0.0
    var soft = 0.0
    for i in 0..<count where start + i < out.count {
      let t = Double(i) / Self.rate
      let u = Double(i) / Double(count)
      drift += (noise() - drift) * 0.004
      waver += (noise() - waver) * 0.0016
      let wave = c.shake.rate > 0 ? sin(2 * .pi * c.shake.rate * tone.shakeRate * t) : 0
      let hz =
        middle * pow(Self.value(c.pitch, u) / middle, tone.bend) * tone.pitch * size.pitch
        * (1 + c.shake.pitch * tone.shake * wave) * (1 + c.jitter * tone.jitter * drift * 16)
      let step = hz / Self.rate
      phase += step
      if phase >= 1 {
        phase -= 1
        odd.toggle()
        // no two beats of the folds are alike; in a growl every other one is weak
        beat = 1 - (odd ? rough * 0.75 : 0) - (0.06 + 0.3 * rough) * abs(noise())
      }
      var folds: Double
      if c.whistle {
        folds = sin(2 * .pi * phase) + 0.12 * sin(4 * .pi * phase)
      } else {
        // a falling ramp, its corner rounded so that nothing folds back
        folds = 1 - 2 * phase
        if phase < step {
          let q = phase / step
          folds += q + q - q * q - 1
        } else if phase > 1 - step {
          let q = (phase - 1) / step
          folds += q * q + q + q + 1
        }
        soft += (folds - soft) * (1 - exp(-2 * .pi * c.edge * tone.edge / Self.rate))
        folds = soft
      }
      let air = noise() * breath * (0.45 + 0.55 * (1 - phase))
      let source = folds * beat * (1 - 0.6 * breath) + air * 1.6
      var sound = source * c.bare
      for k in rings.indices {
        let (line, width, gain) = c.mouth[k]
        let y = rings[k].pass(source, hz: Self.value(line, u) * size.body * place[min(k, 3)], width: width * size.body * tone.width)
        sound += (k % 2 == 0 ? y : -y) * gain * strong[min(k, 3)]
      }
      if force > 1 { sound = tanh(sound * force) }
      let tremble = (1 - min(0.95, c.shake.loud * tone.shake) * (0.5 + 0.5 * wave)) * max(0.1, 1 + tone.waver * waver * 40)
      let ends = min(1, t / 0.004) * min(1, (long - t) / 0.012)
      out[start + i] += sound * Self.value(c.loud, u) * tremble * max(0, ends)
    }
  }

  /// A knock: something hollow that rings for a moment.
  mutating func knock(at: Double, tones: [(Double, Double, Double)], click: Double, gain: Double) {
    let start = Int(at * tone.time * Self.rate)
    for i in 0..<Int(0.22 * Self.rate) where start + i < out.count {
      let t = Double(i) / Self.rate
      var y = click * tone.breath * noise() * exp(-t * 420)
      for (hz, decay, g) in tones { y += g * sin(2 * .pi * hz * tone.pitch * t * (1 + 0.12 * exp(-t * 60))) * exp(-t * decay * tone.width) }
      out[start + i] += y * gain * min(1, t / 0.0012)
    }
  }

  /// A puff of air or grit through one or two resonances.
  mutating func puff(at: Double, long: Double, loud: Line, mouth: [(Line, Double, Double)], grain: Double = 0) {
    let start = Int(at * tone.time * Self.rate)
    let count = Int(long * tone.time * Self.rate)
    let place = [tone.low, tone.middle, tone.high]
    let strong = [1, tone.middleGain, tone.highGain]
    var waver = 0.0
    var rings = [Ring](repeating: Ring(), count: mouth.count)
    var hold = 0.0
    for i in 0..<count where start + i < out.count {
      let u = Double(i) / Double(count)
      // grain: single crumbs instead of an even stream
      if grain > 0 { hold = abs(noise()) > grain ? noise() * 5 : 0 } else { hold = noise() }
      var y = 0.0
      for k in rings.indices {
        y += rings[k].pass(hold, hz: Self.value(mouth[k].0, u) * place[min(k, 2)], width: mouth[k].1 * tone.width) * mouth[k].2 * strong[min(k, 2)]
      }
      waver += (noise() - waver) * 0.0016
      out[start + i] += y * Self.value(loud, u) * max(0.1, 1 + tone.waver * waver * 40)
    }
  }

  /// The finished sound. All of them end up equally loud to the ear: the loudest 60 ms reach `level`.
  func finished(level: Double) -> [Double] {
    var y = out
    if tone.room > 0 {  // a wall here, a tree there, each answer duller than the call
      var dull = 0.0
      let answers = [(0.0113, 0.8), (0.0191, -0.62), (0.0277, 0.55), (0.0412, -0.42), (0.0589, 0.36), (0.0797, -0.27), (0.1031, 0.2), (0.1397, -0.13)]
        .map { (Int($0.0 * Self.rate), $0.1 * tone.room) }
      for i in y.indices {
        var sum = 0.0
        for (late, gain) in answers where i >= late { sum += out[i - late] * gain }
        dull += (sum - dull) * 0.35
        y[i] += dull
      }
    }
    var low = 0.0
    let window = Int(0.06 * Self.rate)
    var sum = 0.0
    var most = 1e-9
    for i in y.indices {
      low += (y[i] - low) * 0.006  // no rumble that a small speaker only turns into rattle
      y[i] -= low
      sum += y[i] * y[i]
      if i >= window { sum -= y[i - window] * y[i - window] }
      most = max(most, sum / Double(window))
    }
    let gain = level / sqrt(most)
    let fade = min(y.count / 4, Int(0.01 * Self.rate))
    for i in y.indices {
      y[i] = tanh(y[i] * gain * 1.1) / 1.1
      let end = y.count - 1 - i
      if end < fade { y[i] *= Double(end) / Double(fade) }
    }
    return y
  }
}

/// The calls themselves. The numbers follow what is measured on the living animals: height and length of the call, its bend and its tremble.
enum CatVoices {
  private typealias Call = CatThroat.Call

  /// Found by letting a sound classifier listen, starting from the measured calls below.
  static let tones: [CatSoundEffect: CatVoiceTone] = [
    .mew: CatVoiceTone(
      pitch: 1.12, bend: 0.5, low: 0.65, middle: 1.55, high: 0.94, width: 1.65, middleGain: 3,
      highGain: 1.17, breath: 2.56, rough: -0.4, jitter: 3, shakeRate: 0.62, shake: 0.443,
      edge: 1.15, force: 1.17, time: 1.4, waver: 0.208, room: 0.131),
    .trill: CatVoiceTone(
      pitch: 0.702, bend: 0.634, low: 1.16, middle: 1.55, high: 0.916, width: 1.19, middleGain: 1.67,
      highGain: 0.527, breath: 1, rough: 0.102, jitter: 1.61, shakeRate: 0.876, shake: 1.1,
      edge: 0.634, force: 2.34, time: 1.4, waver: 0.215, room: 0.137),
    .spit: CatVoiceTone(
      pitch: 1.38, bend: 0.847, low: 1.39, middle: 1.55, high: 0.735, width: 0.5, middleGain: 0.384,
      highGain: 1.38, breath: 0.388, rough: 0.0461, jitter: 1.12, shakeRate: 1.13, shake: 0.394,
      edge: 1.14, force: 1.78, time: 1.4, waver: 0, room: 0.0103),
    .meow: CatVoiceTone(
      pitch: 1.27, bend: 0.5, low: 1.13, middle: 1.27, high: 1.13, width: 1.23, middleGain: 3,
      highGain: 0.223, breath: 1.09, rough: -0.0299, jitter: 1.58, shakeRate: 0.671, shake: 2,
      edge: 0.4, force: 1.21, time: 1.4, waver: 0.413, room: 0.374),
    .yowl: CatVoiceTone(
      pitch: 1.26, bend: 0.607, low: 1.24, middle: 1.28, high: 1.35, width: 2.09, middleGain: 2.86,
      highGain: 0.237, breath: 1.83, rough: 0.116, jitter: 1.39, shakeRate: 0.6, shake: 1.3,
      edge: 1.62, force: 0.722, time: 1.4, waver: 0.0808, room: 0),
    .snore: CatVoiceTone(
      pitch: 1.29, bend: 0.718, low: 0.689, middle: 0.666, high: 1.2, width: 0.549, middleGain: 2.31,
      highGain: 0.491, breath: 0.898, rough: -0.0253, jitter: 1.25, shakeRate: 1.03, shake: 0.903,
      edge: 0.938, force: 0.826, time: 0.7, waver: 0.6, room: 0.0498),
    .ask: CatVoiceTone(
      pitch: 0.852, bend: 0.812, low: 1.45, middle: 1.24, high: 1.2, width: 0.814, middleGain: 1.47,
      highGain: 0.199, breath: 0.467, rough: 0.00758, jitter: 1.12, shakeRate: 0.762, shake: 0.998,
      edge: 0.58, force: 1.88, time: 1.21, waver: 0.203, room: 0.00361),
    .yip: CatVoiceTone(
      pitch: 1.02, bend: 0.5, low: 1.17, middle: 1.33, high: 0.727, width: 0.602, middleGain: 0.86,
      highGain: 0.11, breath: 2.93, rough: -0.31, jitter: 0.5, shakeRate: 1.6, shake: 0.618,
      edge: 1.86, force: 0.716, time: 1.19, waver: 0.37, room: 0.239),
    .sneeze: CatVoiceTone(
      pitch: 0.833, bend: 1.48, low: 0.65, middle: 0.958, high: 1.24, width: 0.5, middleGain: 1.64,
      highGain: 0.776, breath: 0.792, rough: -0.4, jitter: 1.44, shakeRate: 0.821, shake: 1.5,
      edge: 2.23, force: 1.72, time: 1.03, waver: 0.00473, room: 0.0768),
    .chatter: CatVoiceTone(
      pitch: 0.641, bend: 1.33, low: 0.798, middle: 1.32, high: 1.03, width: 1.77, middleGain: 0.906,
      highGain: 0.36, breath: 1.01, rough: -0.4, jitter: 2.77, shakeRate: 0.6, shake: 1.81,
      edge: 2.18, force: 0.6, time: 0.991, waver: 0.013, room: 0.206),
    .whine: CatVoiceTone(
      pitch: 1.57, bend: 0.962, low: 0.689, middle: 0.65, high: 0.65, width: 0.954, middleGain: 0.885,
      highGain: 1.67, breath: 0.711, rough: 0.462, jitter: 1.06, shakeRate: 0.868, shake: 1.02,
      edge: 2.21, force: 0.965, time: 0.993, waver: 0.485, room: 0.119),
    .growl: CatVoiceTone(
      pitch: 1.6, bend: 0.539, low: 0.97, middle: 1.08, high: 0.683, width: 0.5, middleGain: 0.457,
      highGain: 0.151, breath: 1.61, rough: 0.293, jitter: 0.802, shakeRate: 1.07, shake: 2,
      edge: 0.867, force: 0.841, time: 1.39, waver: 0.0345, room: 0.037),
    .yawn: CatVoiceTone(
      pitch: 1.33, bend: 0.883, low: 1.52, middle: 1.48, high: 1.1, width: 0.514, middleGain: 1.53,
      highGain: 1.63, breath: 0.372, rough: 0.0876, jitter: 1.3, shakeRate: 0.748, shake: 0.3,
      edge: 0.936, force: 1.22, time: 1.2, waver: 0.0415, room: 0.0249),
    .howl: CatVoiceTone(
      pitch: 1.33, bend: 1.31, low: 0.924, middle: 1.55, high: 1.29, width: 1.73, middleGain: 1.02, highGain: 0.295,
      breath: 2.12, rough: 0.6, jitter: 1.02, shakeRate: 1.05, shake: 0.359, edge: 0.857, force: 0.884, time: 0.7,
      waver: 0.506, room: 0.7),
    .roar: CatVoiceTone(
      pitch: 1.55, bend: 0.55, low: 0.722, middle: 0.935, high: 0.65, width: 0.5, middleGain: 0.629, highGain: 0.119,
      breath: 0.39, rough: 0.6, jitter: 0.721, shakeRate: 1.0, shake: 0.381, edge: 1.38, force: 1.12, time: 0.7, waver: 0.545,
      room: 0.7),
    .moo: CatVoiceTone(
      pitch: 0.943, bend: 1.04, low: 0.65, middle: 1.28, high: 0.65, width: 0.742, middleGain: 2.89, highGain: 2.78,
      breath: 1.45, rough: -0.337, jitter: 1.1, shakeRate: 1.04, shake: 0.582, edge: 0.791, force: 1.9, time: 0.7,
      waver: 0.208, room: 0.211),
    .bark: CatVoiceTone(
      pitch: 1.17, bend: 1.29, low: 1.55, middle: 1.55, high: 0.65, width: 0.65, middleGain: 0.763, highGain: 1.15,
      breath: 0.658, rough: 0.24, jitter: 2.05, shakeRate: 0.899, shake: 0.656, edge: 0.444, force: 0.854, time: 0.936,
      waver: 0.0, room: 0.137),
    .dragonRoar: CatVoiceTone(
      pitch: 1.6, bend: 0.715, low: 1.5, middle: 0.927, high: 0.65, width: 0.71, middleGain: 0.44, highGain: 0.665,
      breath: 0.447, rough: -0.0828, jitter: 1.22, shakeRate: 0.661, shake: 0.761, edge: 0.523, force: 3.0, time: 0.725,
      waver: 0.129, room: 0.604),
    .neigh: CatVoiceTone(
      pitch: 1.42, bend: 1.22, low: 0.987, middle: 0.65, high: 1.5, width: 0.5, middleGain: 1.42, highGain: 0.814,
      breath: 1.34, rough: 0.6, jitter: 1.0, shakeRate: 0.841, shake: 1.12, edge: 0.751, force: 0.607, time: 1.0, waver: 0.0,
      room: 0.133),
    .bleat: CatVoiceTone(
      pitch: 0.6, bend: 1.71, low: 1.18, middle: 1.43, high: 0.769, width: 1.44, middleGain: 0.964, highGain: 0.713,
      breath: 1.15, rough: 0.46, jitter: 3.2, shakeRate: 1.5, shake: 0.984, edge: 0.999, force: 1.74, time: 1.21, waver: 0.0,
      room: 0.0),
    .baa: CatVoiceTone(
      pitch: 0.913, bend: 1.0, low: 1.33, middle: 0.886, high: 1.0, width: 1.0, middleGain: 1.0, highGain: 1.08, breath: 2.01,
      rough: 0.367, jitter: 1.25, shakeRate: 1.6, shake: 1.27, edge: 1.0, force: 1.0, time: 0.7, waver: 0.415, room: 0.0),
    .cluck: CatVoiceTone(
      pitch: 0.6, bend: 1.8, low: 1.11, middle: 1.13, high: 1.26, width: 0.786, middleGain: 0.764, highGain: 0.648,
      breath: 0.569, rough: -0.264, jitter: 2.55, shakeRate: 0.784, shake: 1.47, edge: 1.24, force: 0.722, time: 0.7,
      waver: 0.5, room: 0.136),
    .gobble: CatVoiceTone(
      pitch: 0.882, bend: 0.94, low: 0.857, middle: 0.65, high: 1.28, width: 0.94, middleGain: 0.931, highGain: 0.421,
      breath: 0.891, rough: 0.0458, jitter: 1.56, shakeRate: 1.12, shake: 0.739, edge: 0.916, force: 2.06, time: 1.26,
      waver: 0.274, room: 0.0),
    .crow: CatVoiceTone(
      pitch: 1.0, bend: 0.5, low: 1.55, middle: 1.55, high: 0.675, width: 1.06, middleGain: 0.718, highGain: 0.348,
      breath: 1.26, rough: 0.0167, jitter: 1.33, shakeRate: 1.17, shake: 2.0, edge: 2.5, force: 0.622, time: 0.7,
      waver: 0.472, room: 0.0),
    .oink: CatVoiceTone(
      pitch: 0.6, bend: 1.21, low: 0.764, middle: 0.706, high: 1.11, width: 0.723, middleGain: 0.734, highGain: 0.405,
      breath: 1.5, rough: 0.38, jitter: 0.547, shakeRate: 1.03, shake: 1.44, edge: 0.532, force: 1.58, time: 0.7,
      waver: 0.389, room: 0.0),
    .peacock: CatVoiceTone(
      width: 1.5, breath: 1.6, rough: 0.12, jitter: 2.0, force: 1.3, waver: 0.3, room: 0.3),
    .hiss: CatVoiceTone(
      pitch: 1.32, bend: 1.8, low: 1.11, middle: 0.79, high: 1.5, width: 0.5, middleGain: 0.786, highGain: 2.01,
      breath: 0.775, rough: -0.381, jitter: 0.777, shakeRate: 1.05, shake: 0.551, edge: 0.615, force: 1.57, time: 1.4,
      waver: 0.0, room: 0.19),
    .cheep: CatVoiceTone(
      pitch: 0.6, bend: 1.8, low: 0.65, middle: 0.989, high: 1.04, width: 0.795, middleGain: 1.48, highGain: 1.05,
      breath: 0.67, rough: -0.0717, jitter: 1.01, shakeRate: 0.792, shake: 0.853, edge: 0.699, force: 1.24, time: 0.7,
      waver: 0.0, room: 0.656),
    .chest: CatVoiceTone(
      pitch: 0.978, bend: 1.8, low: 0.65, middle: 0.65, high: 0.824, width: 2.6, middleGain: 0.729, highGain: 1.08,
      breath: 0.778, rough: -0.442, jitter: 0.926, shakeRate: 0.6, shake: 2.0, edge: 1.3, force: 1.02, time: 0.707,
      waver: 0.667, room: 0.317),
    .hoot: CatVoiceTone(
      width: 1.3, breath: 1.7, rough: 0.12, jitter: 2.0, force: 1.3, waver: 0.3, room: 0.3),
    .whistle: CatVoiceTone(
      breath: 1.5, jitter: 1.6, waver: 0.25, room: 0.25),
  ]

  /// nil: not an animal's call; CatAudio has its own way with it.
  static func samples(for effect: CatSoundEffect, size: CatVoiceSize = CatVoiceSize(), take: Int = 0) -> [Double]? {
    // no animal says the same thing twice in exactly the same way
    let lilt = [1.0, 0.955, 1.04][take % 3]
    var s = size
    s.pitch *= lilt
    let seed: UInt32 = 0x9E37_79B9 &+ UInt32(take % 3) &* 7919

    func throat(_ seconds: Double, level: Double = 0.17, _ make: (inout CatThroat) -> Void) -> [Double] {
      var v = CatThroat(seconds: seconds, seed: seed, tone: tones[effect] ?? CatVoiceTone())
      make(&v)
      return v.finished(level: level)
    }

    switch effect {
    case .bark:
      // "Woof! Woof!": the jaw snaps open and shut, the voice leaps up and drops within a sixth of a second
      return throat(0.62) { v in
        for (n, at) in [0.0, 0.34 / lilt].enumerated() {
          let k = n == 0 ? 1.0 : 1.07
          v.add(
            Call(
              at: at, long: 0.2, pitch: [(0, 260 * k), (0.16, 520 * k), (0.4, 455 * k), (1, 215 * k)],
              loud: [(0, 0.2), (0.07, 1), (0.42, 0.75), (0.75, 0.16), (1, 0)],
              mouth: [
                ([(0, 430), (0.2, 880), (0.55, 720), (1, 420)], 190, 1.0),
                ([(0, 950), (0.2, 1480), (0.55, 1250), (1, 900)], 260, 0.75), ([(0, 2700)], 420, 0.4),
              ],
              bare: 0.05, breath: 0.42, rough: 0.35, jitter: 0.02, force: 2.4), size: s)
        }
      }

    case .howl:
      return throat(2.1) { v in
        v.add(
          Call(
            long: 2.05, pitch: [(0, 330), (0.2, 590), (0.32, 640), (0.7, 625), (0.86, 560), (1, 370)],
            loud: [(0, 0), (0.12, 0.7), (0.35, 1), (0.72, 0.9), (1, 0)],
            mouth: [
              ([(0, 420), (0.25, 640), (0.8, 620), (1, 420)], 150, 1.0), ([(0, 900), (0.3, 1230), (1, 850)], 200, 0.4),
              ([(0, 2600)], 350, 0.1),
            ],
            bare: 0.04, breath: 0.05, rough: 0.03, jitter: 0.008, shake: (5.2, 0.012, 0.08), edge: 1800), size: s)
      }

    case .pant:
      // in (sharp) and out (hollow), a good four times a second
      return throat(1.0, level: 0.07) { v in
        for k in 0..<4 {
          let at = Double(k) * 0.24
          v.puff(at: at, long: 0.1, loud: [(0, 0), (0.4, 0.7), (1, 0)], mouth: [([(0, 1500)], 500, 0.8), ([(0, 3100)], 900, 0.7)])
          v.puff(at: at + 0.11, long: 0.125, loud: [(0, 0), (0.25, 1), (1, 0)], mouth: [([(0, 850)], 350, 1.0), ([(0, 1750)], 600, 0.6)])
        }
      }

    case .moo:
      // "Mmm-ooOOooh": begins behind closed lips, then the mouth opens
      return throat(1.75) { v in
        v.add(
          Call(
            long: 1.7, pitch: [(0, 112), (0.18, 126), (0.42, 172), (0.7, 160), (1, 104)],
            loud: [(0, 0), (0.07, 0.4), (0.24, 0.5), (0.4, 1), (0.74, 0.85), (1, 0)],
            mouth: [
              ([(0, 240), (0.2, 260), (0.42, 520), (0.75, 470), (1, 300)], 90, 1.0),
              ([(0, 800), (0.2, 820), (0.42, 960), (1, 760)], 130, 0.6), ([(0, 2300)], 260, 0.22), ([(0, 3200)], 400, 0.1),
            ],
            bare: 0.03, breath: 0.07, rough: 0.12, jitter: 0.012, shake: (5.5, 0.008, 0.05), edge: 2600, force: 1.5), size: s)
      }

    case .roar:
      // a growl that swells into an open throat and sinks back
      return throat(1.75, level: 0.2) { v in
        v.add(
          Call(
            long: 1.7, pitch: [(0, 82), (0.2, 150), (0.36, 178), (0.62, 150), (1, 66)],
            loud: [(0, 0), (0.1, 0.4), (0.3, 1), (0.58, 0.9), (0.82, 0.36), (1, 0)],
            mouth: [
              ([(0, 320), (0.32, 690), (0.6, 600), (1, 300)], 170, 1.0),
              ([(0, 850), (0.32, 1240), (0.6, 1100), (1, 760)], 240, 0.75), ([(0, 2400)], 420, 0.35), ([(0, 3500)], 700, 0.14),
            ],
            bare: 0.06, breath: 0.6, rough: 0.72, jitter: 0.05, shake: (27, 0.03, 0.34), edge: 3800, force: 3.4), size: s)
      }

    case .dragonRoar:
      // deeper than any lion, with the rush of the fire on top
      return throat(2.1, level: 0.2) { v in
        v.add(
          Call(
            long: 1.95, pitch: [(0, 58), (0.24, 118), (0.5, 104), (1, 46)],
            loud: [(0, 0), (0.12, 0.5), (0.3, 1), (0.6, 0.85), (1, 0)],
            mouth: [
              ([(0, 260), (0.3, 540), (0.65, 470), (1, 240)], 170, 1.0), ([(0, 700), (0.3, 1020), (1, 620)], 240, 0.8),
              ([(0, 2000)], 420, 0.35),
            ],
            bare: 0.05, breath: 0.55, rough: 0.8, jitter: 0.06, shake: (19, 0.04, 0.4), edge: 3200, force: 3.8), size: s)
        v.puff(
          at: 0.35, long: 1.7, loud: [(0, 0), (0.3, 0.55), (0.6, 0.4), (1, 0)],
          mouth: [([(0, 420), (0.4, 950), (1, 380)], 600, 1.4), ([(0, 2600)], 1500, 0.5)])
      }

    case .hiss:
      return throat(1.05, level: 0.075) { v in
        v.puff(
          at: 0, long: 1.05, loud: [(0, 0), (0.1, 0.9), (0.35, 0.75), (0.5, 1), (1, 0)],
          mouth: [([(0, 5200), (0.5, 6800), (1, 5600)], 2600, 1.0), ([(0, 9500)], 3500, 0.55), ([(0, 3300)], 1200, 0.22)])
      }

    case .neigh:
      // a squeal that shivers its way down and ends in a nicker
      return throat(1.95) { v in
        v.add(
          Call(
            long: 1.3, pitch: [(0, 620), (0.1, 1120), (0.3, 1190), (0.62, 860), (1, 520)],
            loud: [(0, 0), (0.08, 0.8), (0.3, 1), (0.7, 0.8), (1, 0.3)],
            mouth: [
              ([(0, 950), (0.3, 1250), (1, 800)], 260, 1.0), ([(0, 2100), (1, 1700)], 340, 0.7), ([(0, 3300)], 500, 0.4),
            ],
            bare: 0.08, breath: 0.16, rough: 0.16, jitter: 0.012, shake: (11.5, 0.075, 0.42), edge: 6500, force: 1.6), size: s)
        for k in 0..<6 {
          let u = Double(k) / 6
          v.add(
            Call(
              at: 1.29 + Double(k) * 0.092, long: 0.085, pitch: [(0, 330 - 120 * u), (0.4, 380 - 130 * u), (1, 260 - 90 * u)],
              loud: [(0, 0), (0.25, 0.75 * (1 - 0.7 * u)), (1, 0)],
              mouth: [([(0, 620)], 200, 1.0), ([(0, 1350)], 300, 0.55), ([(0, 2500)], 450, 0.2)],
              breath: 0.4, rough: 0.4, jitter: 0.03, force: 1.6), size: s)
        }
      }

    case .bleat, .baa:
      // the goat's is high and quick, the sheep's low, long and wide open
      let sheep = effect == .baa
      return throat(sheep ? 1.15 : 0.95) { v in
        v.add(
          Call(
            long: sheep ? 1.1 : 0.9,
            pitch: sheep ? [(0, 150), (0.15, 188), (0.6, 176), (1, 140)] : [(0, 270), (0.16, 345), (0.6, 318), (1, 250)],
            loud: [(0, 0), (0.06, 0.3), (0.16, 1), (0.7, 0.8), (1, 0)],
            mouth: [
              ([(0, 300), (0.16, sheep ? 760 : 660), (0.8, sheep ? 720 : 620), (1, 450)], 130, 1.0),
              ([(0, 1200), (0.16, sheep ? 1450 : 1850), (1, sheep ? 1350 : 1700)], 180, 0.8), ([(0, 2750)], 260, 0.5),
              ([(0, 3700)], 400, 0.22),
            ],
            bare: 0.03, breath: 0.08, rough: 0.1, jitter: 0.012, shake: (sheep ? 7.4 : 10.5, sheep ? 0.035 : 0.05, sheep ? 0.5 : 0.68),
            edge: 5200, force: 1.5), size: s)
      }

    case .hoot:
      // "Ooh, ooh, ooh - ah! ah! ah!"
      return throat(1.6) { v in
        for (k, at) in [0.0, 0.25, 0.48].enumerated() {
          let up = 1 + 0.09 * Double(k)
          v.add(
            Call(
              at: at, long: 0.18, pitch: [(0, 290 * up), (0.45, 440 * up), (1, 310 * up)], loud: [(0, 0), (0.3, 0.7), (0.65, 0.6), (1, 0)],
              mouth: [([(0, 380), (0.5, 480), (1, 380)], 110, 1.0), ([(0, 860)], 150, 0.45), ([(0, 2500)], 300, 0.06)],
              breath: 0.1, rough: 0.06, jitter: 0.01, edge: 2400), size: s)
        }
        for (k, at) in [0.74, 0.93, 1.1, 1.27].enumerated() {
          let up = 1 + 0.06 * Double(k == 3 ? 0 : k)
          v.add(
            Call(
              at: at, long: k == 3 ? 0.24 : 0.14, pitch: [(0, 520 * up), (0.3, 790 * up), (1, 500 * up)],
              loud: [(0, 0), (0.16, 1), (0.55, 0.8), (1, 0)],
              mouth: [([(0, 700), (0.35, 1050), (1, 750)], 180, 1.0), ([(0, 1650)], 240, 0.75), ([(0, 2950)], 380, 0.4)],
              bare: 0.04, breath: 0.22, rough: 0.24, jitter: 0.02, force: 1.9), size: s)
        }
      }

    case .chest:
      // the gorilla drums on its chest with cupped hands
      return throat(1.25, level: 0.16) { v in
        for k in 0..<10 {
          let u = Double(k) / 9
          let left = k % 2 == 0
          v.knock(
            at: 0.02 + Double(k) * 0.102,
            tones: [(left ? 285 : 330, 34, 1.0), (left ? 610 : 690, 55, 0.5), (1250, 110, 0.18)],
            click: 0.35, gain: 0.55 + 0.45 * sin(.pi * (0.15 + 0.75 * u)))
        }
      }

    case .cheep:
      return throat(0.62, level: 0.075) { v in
        for (k, at) in [0.0, 0.19, 0.4].enumerated() {
          let up = [1.0, 1.05, 0.96][k]
          v.add(
            Call(
              at: at, long: 0.12, pitch: [(0, 3300 * up), (0.14, 4500 * up), (0.5, 3900 * up), (1, 2900 * up)],
              loud: [(0, 0), (0.16, 1), (0.5, 0.75), (1, 0)], bare: 1, breath: 0.02, whistle: true), size: s)
        }
      }

    case .cluck:
      // "Bok, bok, bok, b'GAAWK"
      return throat(1.2) { v in
        for (k, at) in [0.0, 0.17, 0.33].enumerated() {
          v.add(
            Call(
              at: at, long: 0.075, pitch: [(0, 370), (0.35, 470 + 25 * Double(k)), (1, 340)], loud: [(0, 0), (0.2, 0.75), (0.5, 0.5), (1, 0)],
              mouth: [([(0, 620), (0.4, 900), (1, 650)], 170, 1.0), ([(0, 1750)], 260, 0.55), ([(0, 3100)], 420, 0.25)],
              breath: 0.18, rough: 0.2, jitter: 0.02, force: 1.8), size: s)
        }
        v.add(
          Call(
            at: 0.52, long: 0.58, pitch: [(0, 420), (0.14, 520), (0.3, 890), (0.6, 840), (1, 560)],
            loud: [(0, 0), (0.05, 0.6), (0.13, 0.35), (0.28, 1), (0.65, 0.8), (1, 0)],
            mouth: [
              ([(0, 700), (0.28, 1180), (1, 900)], 200, 1.0), ([(0, 1900), (0.3, 2250), (1, 1900)], 280, 0.8), ([(0, 3400)], 450, 0.45),
            ],
            bare: 0.03, breath: 0.16, rough: 0.26, jitter: 0.02, force: 2.0), size: s)
      }

    case .gobble:
      // a rattle of quick gulps that tumbles downwards
      return throat(1.15) { v in
        for k in 0..<13 {
          let u = Double(k) / 12
          let top = 980 - 330 * u
          v.add(
            Call(
              at: 0.02 + Double(k) * 0.078, long: 0.07, pitch: [(0, top * 0.62), (0.3, top), (1, top * 0.55)],
              loud: [(0, 0), (0.22, 0.55 + 0.45 * sin(.pi * min(1, u * 1.2 + 0.1))), (0.6, 0.4), (1, 0)],
              mouth: [([(0, 750), (0.35, 1150), (1, 700)], 220, 1.0), ([(0, 2050)], 300, 0.7), ([(0, 3200)], 450, 0.3)],
              breath: 0.16, rough: 0.2, jitter: 0.02, force: 1.9), size: s)
        }
      }

    case .crow:
      // "Cock-a-doodle-DOOO": the last note is the longest, and it falls and frays
      let notes: [(Double, Double, CatThroat.Line, Double)] = [
        (0.0, 0.17, [(0, 430), (0.4, 590), (1, 540)], 0.7), (0.22, 0.12, [(0, 560), (0.5, 640), (1, 600)], 0.65),
        (0.37, 0.34, [(0, 640), (0.35, 910), (1, 850)], 0.9),
        (0.74, 1.1, [(0, 860), (0.12, 1010), (0.5, 960), (0.78, 800), (1, 470)], 1.0),
      ]
      return throat(1.9) { v in
        for (k, n) in notes.enumerated() {
          let last = k == 3
          v.add(
            Call(
              at: n.0, long: n.1, pitch: n.2, loud: [(0, 0), (last ? 0.05 : 0.14, n.3), (0.7, n.3 * 0.85), (1, 0)],
              mouth: [
                ([(0, 900), (0.3, 1250), (1, last ? 850 : 1100)], 230, 1.0), ([(0, 2150), (1, 1900)], 300, 0.85), ([(0, 3300)], 420, 0.5),
              ],
              bare: 0.05, breath: 0.12, rough: last ? 0.2 : 0.1, jitter: 0.012, shake: (last ? 17 : 0, 0.008, 0.1), edge: 7000, force: 1.9),
            size: s)
        }
      }

    case .peacock:
      // "May-AWE!", twice, the loudest voice in the park
      return throat(1.95) { v in
        for (at, long, k) in [(0.0, 0.92, 1.0), (1.05, 0.8, 0.95)] {
          v.add(
            Call(
              at: at, long: long, pitch: [(0, 560 * k), (0.2, 760 * k), (0.42, 1130 * k), (0.62, 1080 * k), (1, 620 * k)],
              loud: [(0, 0), (0.08, 0.6), (0.24, 0.55), (0.42, 1), (0.7, 0.8), (1, 0)],
              mouth: [
                ([(0, 650), (0.25, 720), (0.45, 1250), (1, 800)], 170, 1.0), ([(0, 2300), (0.25, 2450), (0.5, 1900), (1, 1500)], 230, 0.9),
                ([(0, 3400)], 380, 0.55),
              ],
              bare: 0.05, breath: 0.07, rough: 0.1, jitter: 0.01, edge: 7500, force: 1.7), size: s)
        }
      }

    case .boom:
      // the ostrich, beak shut, its throat blown up like a balloon
      return throat(1.7) { v in
        for (at, long, k) in [(0.0, 0.24, 1.0), (0.32, 0.24, 1.04), (0.66, 1.0, 1.1)] {
          v.add(
            Call(
              at: at, long: long, pitch: [(0, 168 * k), (0.3, 208 * k), (0.7, 200 * k), (1, 160 * k)],
              loud: [(0, 0), (0.25, 1), (0.65, 0.85), (1, 0)],
              mouth: [([(0, 230)], 90, 1.0), ([(0, 440)], 130, 0.6), ([(0, 900)], 250, 0.12)], breath: 0.05, jitter: 0.008, edge: 900),
            size: s)
        }
      }

    case .oink:
      // a grunt, then a snort drawn in through the snout
      return throat(0.82) { v in
        v.add(
          Call(
            long: 0.24, pitch: [(0, 88), (0.4, 122), (1, 80)], loud: [(0, 0), (0.18, 0.9), (0.6, 0.7), (1, 0)],
            mouth: [([(0, 420), (0.5, 520), (1, 400)], 130, 1.0), ([(0, 1150)], 220, 0.8), ([(0, 2350)], 350, 0.4)],
            breath: 0.5, rough: 0.55, jitter: 0.07, edge: 3500, force: 2.6), size: s)
        v.add(
          Call(
            at: 0.33, long: 0.42, pitch: [(0, 120), (0.3, 255), (0.55, 310), (1, 170)],
            loud: [(0, 0), (0.14, 0.8), (0.45, 1), (1, 0)],
            mouth: [
              ([(0, 420), (0.45, 640), (1, 420)], 140, 1.0), ([(0, 900), (0.5, 1950), (1, 1700)], 240, 0.9), ([(0, 2800)], 380, 0.5),
            ],
            breath: 0.5, rough: 0.6, jitter: 0.05, shake: (38, 0.03, 0.5), edge: 4500, force: 2.6), size: s)
      }

    case .squeak:
      return throat(0.52, level: 0.07) { v in
        for (at, long, k) in [(0.0, 0.07, 1.0), (0.13, 0.06, 1.08), (0.25, 0.16, 0.98)] {
          v.add(
            Call(
              at: at, long: long, pitch: [(0, 3100 * k), (0.35, 4300 * k), (0.7, 3950 * k), (1, 3000 * k)],
              loud: [(0, 0), (0.2, 1), (0.7, 0.7), (1, 0)], bare: 1, breath: 0.05, jitter: 0.01, shake: (46, 0.018, 0.25), whistle: true),
            size: s)
        }
      }

    case .whistle:
      // the capybara: a string of small clear whistles with a chuckle in between
      return throat(1.0, level: 0.11) { v in
        for (k, at) in [0.0, 0.2, 0.42, 0.62].enumerated() {
          let long = k == 3 ? 0.32 : 0.13
          v.add(
            Call(
              at: at, long: long, pitch: [(0, 900), (0.45, 1420), (1, 1180)], loud: [(0, 0), (0.25, 1), (0.7, 0.7), (1, 0)],
              mouth: [([(0, 1250)], 350, 0.6), ([(0, 2700)], 500, 0.25)], bare: 0.35, breath: 0.08, rough: 0.05, jitter: 0.01, edge: 2500),
            size: s)
        }
      }

    case .munch:
      return throat(0.85, level: 0.08) { v in
        for k in 0..<4 {
          v.puff(
            at: Double(k) * 0.2, long: 0.14, loud: [(0, 0), (0.08, 1), (0.4, 0.35), (1, 0)],
            mouth: [([(0, 900 + 90 * Double(k % 2))], 400, 1.0), ([(0, 2600)], 900, 0.6)], grain: 0.93)
        }
      }

    case .flap:
      return throat(0.7, level: 0.09) { v in
        for k in 0..<2 {
          v.puff(
            at: Double(k) * 0.33, long: 0.3, loud: [(0, 0), (0.35, 1), (1, 0)],
            mouth: [([(0, 180), (0.4, 420), (1, 160)], 260, 1.0), ([(0, 900)], 700, 0.25)])
        }
      }

    case .dig:
      return throat(0.24, level: 0.06) { v in
        for at in [0.0, 0.115] {
          v.puff(
            at: at, long: 0.11, loud: [(0, 0), (0.25, 1), (1, 0)], mouth: [([(0, 700), (1, 1100)], 500, 1.0), ([(0, 2300)], 900, 0.4)],
            grain: 0.55)
        }
      }

    case .slither:
      return throat(0.42, level: 0.035) { v in
        v.puff(at: 0, long: 0.42, loud: [(0, 0), (0.4, 1), (1, 0)], mouth: [([(0, 2300), (0.5, 3100), (1, 2400)], 1500, 1.0)], grain: 0.35)
      }

    default:
      return CatSmallTalk.samples(for: effect, size: s, take: take, seed: seed, tone: tones[effect] ?? CatVoiceTone())
        ?? CatEngines.samples(for: effect, size: size)
    }
  }
}
