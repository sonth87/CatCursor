import Foundation

// From Fletch, https://github.com/dttdrv/fletch, Copyright (c) 2026 Fletch contributors, MIT License: see THIRD_PARTY_NOTICES.md.
// Changed for Cat Cursor: it reads and writes hex colours by itself.

/// Paints a pack in another color. `pack.json` names the one that may change, in `color`.
struct PointerRecolor {
    private let base: Tone, chosen: Tone
    private let baseHex: String, chosenHex: String
    /// A light or dark edge that would disappear next to the new color takes the opposite side.
    private let flipsLight: Bool, flipsDark: Bool

    init?(from base: String?, to chosen: String?) {
        guard let base, let chosen, let old = Tone(base), let new = Tone(chosen) else { return nil }
        (self.base, self.chosen, baseHex, chosenHex) = (old, new, base.uppercased(), chosen.uppercased())
        flipsDark = new.lightness < 0.35 && old.lightness >= 0.35
        // yellow is close to white too. It takes a dark edge from a plain pack, but patterns in a colored one turn muddy.
        flipsLight = hypot(1 - new.lightness, new.chroma) < (old.isGray ? 0.24 : 0.18) && old.lightness <= 0.82
    }

    func callAsFunction(_ svg: Data) -> Data {
        var svg = [UInt8](svg)
        let colors = Self.colors(in: svg).map { ($0, hex: String(decoding: svg[$0..<$0 + 7], as: UTF8.self)) }
        // a rain cloud that only shares its outline with the pack stays a white cloud
        let hasBody = colors.contains { _, hex in
            painted(hex) != nil && Tone(hex).map { abs($0.lightness - base.lightness) < 0.2 } == true
        }
        for (place, hex) in colors {
            // white in a gradient is a gleam and not an edge
            let kept = hasBody && !svg[..<place].suffix(12).elementsEqual("stop-color=\"".utf8) ? edge(hex) : hex
            svg.replaceSubrange(place..<place + 7, with: (painted(hex) ?? kept).utf8)
        }
        return Data(svg)
    }

    /// Where the colors like #1A2B3C start. A regex takes forty times as long, and the color picker asks for every cursor many times a second.
    private static func colors(in svg: [UInt8]) -> [Int] {
        func isPart(_ byte: UInt8, _ test: (Character) -> Bool) -> Bool { test(Character(Unicode.Scalar(byte))) }
        return svg.indices.filter { place in
            svg[place] == UInt8(ascii: "#") && place + 7 <= svg.count && svg[place + 1..<place + 7].allSatisfy { isPart($0, \.isHexDigit) }
                && !(place + 7 < svg.count && isPart(svg[place + 7]) { $0.isLetter || $0.isNumber || $0 == "_" })
        }
    }

    /// Nil for a color that is not the pack's.
    private func painted(_ hex: String) -> String? {
        guard hex.uppercased() != baseHex else { return chosenHex }
        guard let tone = Tone(hex) else { return nil }
        // drawings often have a second white that is almost the first
        if base.isGray { return tone.isGray && abs(tone.lightness - base.lightness) < 0.04 ? chosenHex : nil }
        return tone.chroma > 0.012 && tone.distance(to: base) < 30 ? shade(tone).hex : nil
    }

    private func edge(_ hex: String) -> String {
        guard let tone = Tone(hex), tone.chroma < 0.06 else { return hex }
        if flipsLight, tone.lightness > 0.88 { return "#17171B" }
        if flipsDark, tone.lightness < 0.4 { return "#FFFFFF" }
        return hex
    }

    /// Lighter and darker shades of the pack's color move with it, and keep their place between black and white.
    private func shade(_ tone: Tone) -> Tone {
        let room = 1 - chosen.lightness, darker = 1 - tone.lightness / base.lightness, lighter = tone.lightness - base.lightness
        let lightness = if lighter > 0 {
            chosen.lightness + min(room * lighter / (1 - base.lightness), lighter * 1.5)
        } else if flipsDark {
            chosen.lightness + room * min(darker * 1.25, 1)
        } else {
            chosen.lightness * (1 - darker)
        }
        return Tone(lightness: lightness, chroma: chosen.chroma * min(tone.chroma / base.chroma, 1.2), hue: chosen.hue)
    }
}

/// A color as people see it (OKLCH), so that a step in lightness looks the same in yellow and in blue.
private struct Tone {
    var lightness: Double, chroma: Double, hue: Double

    var isGray: Bool { chroma < 0.03 }

    func distance(to other: Tone) -> Double {
        let distance = abs(hue - other.hue)
        return min(distance, 360 - distance)
    }

    init(lightness: Double, chroma: Double, hue: Double) { (self.lightness, self.chroma, self.hue) = (lightness, chroma, hue) }

    init?(_ hex: String) {
        guard hex.count == 7, let value = Int(hex.dropFirst(), radix: 16) else { return nil }
        let rgb = [16, 8, 0].map { shift -> Double in
            let part = Double(value >> shift & 255) / 255
            return part <= 0.04045 ? part / 12.92 : pow((part + 0.055) / 1.055, 2.4)
        }
        let l = cbrt(0.4122214708 * rgb[0] + 0.5363325363 * rgb[1] + 0.0514459929 * rgb[2])
        let m = cbrt(0.2119034982 * rgb[0] + 0.6806995451 * rgb[1] + 0.1073969566 * rgb[2])
        let s = cbrt(0.0883024619 * rgb[0] + 0.2817188376 * rgb[1] + 0.6299787005 * rgb[2])
        let a = 1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s, b = 0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s
        self.init(lightness: 0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s, chroma: hypot(a, b), hue: (atan2(b, a) * 180 / .pi + 360).truncatingRemainder(dividingBy: 360))
    }

    /// Less colorful where a screen has no such color.
    var hex: String {
        var chroma = chroma
        while true {
            let a = chroma * cos(hue * .pi / 180), b = chroma * sin(hue * .pi / 180)
            let l = pow(lightness + 0.3963377774 * a + 0.2158037573 * b, 3)
            let m = pow(lightness - 0.1055613458 * a - 0.0638541728 * b, 3)
            let s = pow(lightness - 0.0894841775 * a - 1.2914855480 * b, 3)
            let rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
                       -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s]
            if chroma < 0.002 || rgb.allSatisfy({ (-0.001...1.001).contains($0) }) {
                let parts = rgb.map { min(max($0, 0), 1) }.map { $0 <= 0.0031308 ? $0 * 12.92 : 1.055 * pow($0, 1 / 2.4) - 0.055 }
                return "#" + parts.map { String(format: "%02X", Int(($0 * 255).rounded())) }.joined()
            }
            chroma *= 0.95
        }
    }
}
