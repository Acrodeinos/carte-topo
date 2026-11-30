import CoreImage
import SwiftUI
import UIKit

extension Color {
    init(hex: UInt32, opacity: Double = 1) {
        self.init(.sRGB,
                  red: Double((hex >> 16) & 0xFF) / 255,
                  green: Double((hex >> 8) & 0xFF) / 255,
                  blue: Double(hex & 0xFF) / 255,
                  opacity: opacity)
    }
}

extension UIColor {
    convenience init(hex: UInt32, alpha: CGFloat = 1) {
        self.init(red: CGFloat((hex >> 16) & 0xFF) / 255,
                  green: CGFloat((hex >> 8) & 0xFF) / 255,
                  blue: CGFloat(hex & 0xFF) / 255,
                  alpha: alpha)
    }
}

/// Palette « olive / ambre » de la maquette, ou noir et rouge en mode nuit
/// (préserve la vision nocturne). `night` est réglé par AppState ; la vue racine est
/// reconstruite à chaque bascule (`.id(nightMode)`), donc toutes les couleurs suivent.
enum Theme {
    static var night = false

    private static func pick(_ day: UInt32, _ nite: UInt32, _ o: Double = 1) -> Color {
        Color(hex: night ? nite : day, opacity: o)
    }
    private static func uiPick(_ day: UInt32, _ nite: UInt32) -> UIColor { UIColor(hex: night ? nite : day) }

    static var bg: Color { pick(0x181B14, 0x000000) }
    static var panel: Color { pick(0x181B14, 0x000000, 0.94) }
    static var sheet: Color { pick(0x181B14, 0x000000, 0.97) }
    static var card: Color { pick(0x20241A, 0x140000) }
    static var control: Color { pick(0x2A2F22, 0x220404) }
    static var stroke: Color { pick(0x3A3F2E, 0x3C0B0B) }
    static var handle: Color { pick(0x4A4F3C, 0x551212) }
    static var text: Color { pick(0xECE8D8, 0xFF4A3D) }
    static var textSecondary: Color { pick(0xC9C7B2, 0xD63A30) }
    static var muted: Color { pick(0xA9A893, 0xB02E26) }
    static var dim: Color { pick(0x6B6E5C, 0x6E1A16) }
    static var accent: Color { pick(0xE4A72B, 0xFF2A1A) }
    static var accentDeep: Color { pick(0x3A3018, 0x2E0503) }
    static var paper: Color { pick(0xF1EAD6, 0x000000) }
    static var gridBlue: Color { pick(0x1F4E7A, 0x8A1A12) }
    static var mask: Color { pick(0x0C0E0A, 0x000000, night ? 0.65 : 0.55) }
    // Couleurs ponctuelles du white paper §2.1 (jusqu'ici en dur dans les écrans)
    static var halo: Color { pick(0x1F1D1A, 0x000000, 0.35) }
    static var franceMap: Color { pick(0xEDE5CF, 0x000000) }   // cadre de la carte de France (écran 1)
    static var terrainBg: Color { pick(0x2B2A22, 0x000000) }   // fond sous le relief LiDAR (écran 5)
    static var zoneOutline: Color { pick(0xB97E0D, 0xB3241A) } // contour des zones hors ligne
    static var warn: Color { pick(0xD9774B, 0xFF4A3D) }        // ligne de vue masquée

    static var uiAccent: UIColor { uiPick(0xE4A72B, 0xFF2A1A) }
    static var uiBg: UIColor { uiPick(0x181B14, 0x000000) }
    static var uiText: UIColor { uiPick(0xECE8D8, 0xFF4A3D) }
    static var uiGrid: UIColor { uiPick(0x1F4E7A, 0xB3241A) }
}

/// Mode nuit pour les tuiles : négatif puis passage en rouge (fond noir, traits rouges).
enum NightTiles {
    private static let context = CIContext(options: [.useSoftwareRenderer: false])

    static func process(_ data: Data) -> Data? {
        guard let input = CIImage(data: data) else { return nil }
        let inverted = input.applyingFilter("CIColorInvert")
        // luminance → canal rouge uniquement, atténué
        let red = inverted.applyingFilter("CIColorMatrix", parameters: [
            "inputRVector": CIVector(x: 0.25, y: 0.55, z: 0.12, w: 0),
            "inputGVector": CIVector(x: 0, y: 0, z: 0, w: 0),
            "inputBVector": CIVector(x: 0, y: 0, z: 0, w: 0),
            "inputAVector": CIVector(x: 0, y: 0, z: 0, w: 1)
        ])
        guard let cg = context.createCGImage(red, from: input.extent) else { return nil }
        return UIImage(cgImage: cg).pngData()
    }
}

/// Barlow / Barlow Condensed / IBM Plex Mono si les polices sont embarquées
/// (voir scripts/fetch-fonts.sh), sinon repli sur SF Pro équivalent.
enum AppFont {
    private static func has(_ name: String) -> Bool { UIFont(name: name, size: 12) != nil }

    static func body(_ size: CGFloat, _ weight: Font.Weight = .regular) -> Font {
        let name: String
        switch weight {
        case .semibold, .bold, .heavy, .black: name = "Barlow-SemiBold"
        case .medium: name = "Barlow-Medium"
        default: name = "Barlow-Regular"
        }
        return has(name) ? .custom(name, size: size) : .system(size: size, weight: weight)
    }

    static func condensed(_ size: CGFloat, _ weight: Font.Weight = .bold) -> Font {
        let name = weight == .semibold ? "BarlowCondensed-SemiBold" : "BarlowCondensed-Bold"
        return has(name) ? .custom(name, size: size) : .system(size: size, weight: weight).width(.condensed)
    }

    static func mono(_ size: CGFloat, _ weight: Font.Weight = .regular) -> Font {
        let name = weight == .medium || weight == .semibold ? "IBMPlexMono-Medium" : "IBMPlexMono-Regular"
        return has(name) ? .custom(name, size: size) : .system(size: size, weight: weight, design: .monospaced)
    }

    /// Taille des pictogrammes SF Symbols (seul endroit autorisé pour `.system(size:)`, white paper §8).
    static func icon(_ size: CGFloat, _ weight: Font.Weight = .regular) -> Font {
        .system(size: size, weight: weight)
    }

    static func uiMono(_ size: CGFloat) -> UIFont {
        UIFont(name: "IBMPlexMono-Regular", size: size) ?? .monospacedSystemFont(ofSize: size, weight: .regular)
    }

    static func uiCondensed(_ size: CGFloat) -> UIFont {
        if let f = UIFont(name: "BarlowCondensed-SemiBold", size: size) { return f }
        let base = UIFont.systemFont(ofSize: size, weight: .semibold)
        let d = base.fontDescriptor.addingAttributes([.traits: [UIFontDescriptor.TraitKey.width: -0.2]])
        return UIFont(descriptor: d, size: size)
    }
}
