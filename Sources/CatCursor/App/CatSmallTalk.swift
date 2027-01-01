import Foundation

/// What the animals say among themselves while nobody asks them to: a mew, a purr that comes and goes with the breath, a whimper, a snore.
/// Sung with the throat of CatVoices, and softer than their calls.
enum CatSmallTalk {
  private typealias Call = CatThroat.Call
  private typealias Mouth = [(CatThroat.Line, Double, Double)]

  /// From lips that are shut over a wide open mouth to lips that close again. `open`: how wide.
  private static func miaow(_ open: Double, _ a: Double, _ b: Double) -> Mouth {
    [
      ([(0, 330), (a, 620 + 480 * open), (b, 560 + 380 * open), (1, 400)], 150, 1.0),
      ([(0, 1150), (a * 0.8, 2350), (a + 0.12, 1700 + 250 * open), (b, 1500), (1, 950)], 210, 0.75),
      ([(0, 2900), (a, 3350), (1, 2800)], 320, 0.42), ([(0, 4600)], 500, 0.16),
    ]
  }

  static func samples(for effect: CatSoundEffect, size: CatVoiceSize, take: Int, seed: UInt32, tone: CatVoiceTone) -> [Double]? {
    func throat(_ seconds: Double, level: Double = 0.13, _ make: (inout CatThroat) -> Void) -> [Double] {
      var v = CatThroat(seconds: seconds, seed: seed, tone: tone)
      make(&v)
      return v.finished(level: level)
    }
    let n = take % 3

    switch effect {
    case .meow:
      // "Mee-aow": once plain, once short and asking, once drawn out
      let long = [0.72, 0.52, 0.95][n]
      return throat(long + 0.05) { v in
        v.add(
          Call(
            long: long, pitch: [[(0, 480), (0.22, 700), (0.5, 660), (1, 430)], [(0, 520), (0.3, 690), (1, 740)], [(0, 440), (0.16, 640), (0.55, 700), (1, 400)]][n],
            loud: [(0, 0), (0.12, 0.55), (0.34, 1), (0.66, 0.75), (1, 0)], mouth: miaow(0.9, 0.34, 0.62), bare: 0.04, breath: 0.06, rough: 0.05,
            jitter: 0.008, shake: (6, 0.008, 0.05), edge: 5200, force: 1.3), size: size)
      }

    case .mew:
      let long = [0.3, 0.38, 0.26][n]
      return throat(long + 0.05, level: 0.1) { v in
        v.add(
          Call(
            long: long, pitch: [[(0, 640), (0.35, 860), (1, 700)], [(0, 600), (0.5, 800), (1, 880)], [(0, 760), (0.3, 840), (1, 620)]][n],
            loud: [(0, 0), (0.18, 0.8), (0.45, 1), (1, 0)], mouth: miaow(0.45, 0.4, 0.7), bare: 0.06, breath: 0.08, rough: 0.02, jitter: 0.008, edge: 4800),
          size: size)
      }

    case .ask:
      // it is hungry, and that has to be known in the whole house
      let long = [1.15, 0.9, 1.35][n]
      return throat(long + 0.05, level: 0.14) { v in
        v.add(
          Call(
            long: long, pitch: [[(0, 400), (0.15, 590), (0.6, 640), (0.85, 560), (1, 420)], [(0, 430), (0.2, 620), (0.7, 700), (1, 610)], [(0, 380), (0.12, 560), (0.45, 610), (0.7, 660), (1, 390)]][n],
            loud: [(0, 0), (0.08, 0.5), (0.25, 0.9), (0.6, 1), (0.85, 0.5), (1, 0)], mouth: miaow(1.1, 0.24, 0.74), bare: 0.03, breath: 0.09, rough: 0.16,
            jitter: 0.012, shake: (7, 0.014, 0.1), edge: 5600, force: 1.6), size: size)
      }

    case .trill:
      // "Prrrt?": the tongue rolls, lips shut, and up it goes
      return throat(0.5, level: 0.09) { v in
        v.add(
          Call(
            long: [0.42, 0.34, 0.48][n], pitch: [(0, 360), (0.55, 470), (1, 720)], loud: [(0, 0), (0.15, 0.8), (0.75, 1), (1, 0)],
            mouth: [([(0, 380), (0.7, 480), (1, 700)], 140, 1.0), ([(0, 1250), (1, 1900)], 240, 0.4), ([(0, 2900)], 400, 0.14)],
            bare: 0.08, breath: 0.08, jitter: 0.012, shake: (27, 0.05, 0.8), edge: 3200), size: size)
      }

    case .chatter:
      // teeth going like a sewing machine, at something with wings
      return throat(1.1, level: 0.075) { v in
        for k in 0..<9 {
          let at = 0.02 + Double(k) * 0.098 + 0.02 * sin(Double(k * 7 + n)), up = 1 + 0.08 * sin(Double(k) * 1.7 + Double(n))
          v.add(
            Call(
              at: at, long: 0.05, pitch: [(0, 620 * up), (0.4, 840 * up), (1, 560 * up)], loud: [(0, 0), (0.25, 1), (1, 0)],
              mouth: [([(0, 850)], 260, 1.0), ([(0, 2100)], 320, 0.7), ([(0, 3600)], 500, 0.3)], breath: 0.35, rough: 0.3, jitter: 0.03, force: 1.5), size: size)
        }
      }

    case .spit:
      // ears flat, all teeth: "Khhhh!"
      return throat(0.95, level: 0.085) { v in
        v.puff(
          at: 0, long: 0.9, loud: [(0, 0), (0.05, 1), (0.3, 0.75), (0.7, 0.5), (1, 0)],
          mouth: [([(0, 2400), (0.3, 3100), (1, 2600)], 1500, 1.0), ([(0, 5200), (1, 4600)], 2600, 0.8), ([(0, 1100)], 600, 0.35)])
      }

    case .yowl:
      // two of them on the floor: half a growl, half a wail
      return throat(0.95, level: 0.1) { v in
        v.add(
          Call(
            long: [0.8, 0.6, 0.9][n], pitch: [[(0, 300), (0.3, 430), (0.7, 390), (1, 280)], [(0, 420), (0.3, 560), (1, 380)], [(0, 240), (0.5, 330), (1, 410)]][n],
            loud: [(0, 0), (0.12, 0.8), (0.5, 1), (1, 0)], mouth: miaow(0.5, 0.3, 0.75), bare: 0.03, breath: 0.16, rough: 0.5, jitter: 0.03, shake: (19, 0.03, 0.3),
            edge: 4200, force: 2.1), size: size)
      }

    case .purr, .purring:
      // five and twenty beats a second, on the way out and a little slower on the way in
      let breaths = effect == .purr ? 2 : 4
      return throat(Double(breaths) * 0.78 + 0.1, level: effect == .purr ? 0.11 : 0.09) { v in
        for k in 0..<breaths {
          let out = k % 2 == 0, hz = (out ? 26.5 : 23.5) * (1 + 0.02 * Double(n))
          v.add(
            Call(
              at: Double(k) * 0.78, long: out ? 0.74 : 0.68, pitch: [(0, hz), (0.5, hz * 1.05), (1, hz * 0.97)], loud: [(0, 0), (0.18, out ? 1 : 0.7), (0.78, out ? 0.9 : 0.6), (1, 0)],
              mouth: [([(0, out ? 190 : 230)], 110, 1.0), ([(0, out ? 420 : 520)], 190, 0.8), ([(0, 950)], 380, 0.5), ([(0, 2100)], 800, 0.22)],
              breath: out ? 0.25 : 0.4, rough: 0.1, jitter: 0.03, edge: 2600, force: 1.3), size: CatVoiceSize(pitch: sqrt(size.pitch), body: size.body))
        }
      }

    case .snore:
      // in with a rattle, out with a sigh
      return throat(2.3, level: 0.06) { v in
        v.add(
          Call(
            long: 0.95, pitch: [(0, 46), (0.5, 62), (1, 54)], loud: [(0, 0), (0.35, 0.8), (0.8, 1), (1, 0)],
            mouth: [([(0, 260), (0.6, 420), (1, 340)], 120, 1.0), ([(0, 820), (0.6, 1150)], 260, 0.55), ([(0, 2300)], 600, 0.25)],
            breath: 0.55, rough: 0.35, jitter: 0.06, edge: 2600, force: 1.6), size: size)
        v.puff(at: 1.25, long: 0.9, loud: [(0, 0), (0.25, 0.5), (1, 0)], mouth: [([(0, 620), (1, 420)], 400, 1.0), ([(0, 1700)], 900, 0.35)])
      }

    case .lap:
      return throat(0.95, level: 0.055) { v in
        for k in 0..<4 {
          let at = Double(k) * 0.225
          v.knock(at: at, tones: [(820 + 60 * Double(k % 2), 60, 0.8), (1500, 90, 0.4)], click: 0.5, gain: 0.8)
          v.puff(at: at + 0.02, long: 0.08, loud: [(0, 0), (0.3, 1), (1, 0)], mouth: [([(0, 900), (1, 1900)], 380, 0.9), ([(0, 3400)], 1200, 0.35)])
        }
      }

    case .yawn:
      return throat(1.5, level: 0.07) { v in
        v.add(
          Call(
            long: 1.35, pitch: [(0, 420), (0.3, 620), (0.6, 540), (1, 300)], loud: [(0, 0), (0.25, 0.4), (0.5, 1), (1, 0)], mouth: miaow(1.2, 0.35, 0.7),
            bare: 0.02, breath: 0.6, rough: 0.1, jitter: 0.02, edge: 2600), size: size)
      }

    case .sneeze:
      return throat(0.5, level: 0.1) { v in
        v.puff(at: 0, long: 0.16, loud: [(0, 0), (0.8, 0.3), (1, 0)], mouth: [([(0, 1600), (1, 2200)], 900, 1.0)])
        v.puff(at: 0.19, long: 0.2, loud: [(0, 0), (0.06, 1), (0.3, 0.5), (1, 0)], mouth: [([(0, 2600), (1, 1700)], 1300, 1.0), ([(0, 5200)], 2600, 0.6)])
        v.add(
          Call(
            at: 0.19, long: 0.1, pitch: [(0, 700), (1, 420)], loud: [(0, 0), (0.1, 0.6), (1, 0)], mouth: [([(0, 900)], 300, 1.0), ([(0, 2200)], 500, 0.5)],
            breath: 0.5, rough: 0.2), size: size)
      }

    case .sniff:
      return throat(0.62, level: 0.045) { v in
        for k in 0..<3 {
          v.puff(
            at: Double(k) * 0.18, long: 0.11, loud: [(0, 0), (0.55, 1), (1, 0)], mouth: [([(0, 1300), (1, 2300)], 700, 1.0), ([(0, 4300)], 1800, 0.5)])
        }
      }

    case .yip:
      // a small one, out of sheer joy
      return throat(0.36, level: 0.12) { v in
        for (k, at) in [0.0, 0.17].prefix(n == 1 ? 1 : 2).enumerated() {
          let up = 1 + 0.07 * Double(k)
          v.add(
            Call(
              at: at, long: 0.12, pitch: [(0, 480 * up), (0.3, 900 * up), (1, 560 * up)], loud: [(0, 0), (0.14, 1), (0.5, 0.6), (1, 0)],
              mouth: [([(0, 600), (0.3, 1150), (1, 600)], 210, 1.0), ([(0, 1700)], 300, 0.7), ([(0, 3100)], 450, 0.35)], bare: 0.05, breath: 0.2, rough: 0.14,
              jitter: 0.015, force: 1.8), size: size)
        }
      }

    case .whine:
      // through the nose: "mmm-hiii?"
      return throat(0.95, level: 0.07) { v in
        v.add(
          Call(
            long: [0.8, 0.6, 0.9][n], pitch: [(0, 640), (0.3, 930), (0.65, 880), (1, 620)], loud: [(0, 0), (0.2, 0.7), (0.6, 1), (1, 0)],
            mouth: [([(0, 750), (0.5, 980)], 200, 0.8), ([(0, 2300)], 350, 0.3)], bare: 0.4, breath: 0.05, jitter: 0.014, shake: (8, 0.03, 0.2), edge: 2600), size: size)
      }

    case .growl:
      return throat(1.05, level: 0.09) { v in
        v.add(
          Call(
            long: [0.95, 0.7, 0.85][n], pitch: [(0, 84), (0.4, 108), (1, 90)], loud: [(0, 0), (0.15, 0.8), (0.75, 1), (1, 0)],
            mouth: [([(0, 360), (0.5, 480), (1, 380)], 150, 1.0), ([(0, 1050)], 250, 0.7), ([(0, 2400)], 450, 0.3)], breath: 0.35, rough: 0.6, jitter: 0.05,
            shake: (24, 0.02, 0.3), edge: 3000, force: 2.4), size: size)
      }

    default: return nil
    }
  }
}
