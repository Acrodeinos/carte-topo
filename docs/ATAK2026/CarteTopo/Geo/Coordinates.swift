import CoreLocation
import Foundation

/// Conversions WGS84 ↔ UTM / MGRS et WGS84 → Lambert 93 (RGF93 ≈ WGS84 au mètre près).
enum Geo {
    // WGS84 / GRS80 (identiques à <1 mm pour nos usages)
    static let a = 6378137.0
    static let f = 1 / 298.257223563
    static let e2 = f * (2 - f)
    static let e = sqrt(e2)
    static let ep2 = e2 / (1 - e2)
    static let k0 = 0.9996
    static let deg = Double.pi / 180

    // MARK: UTM

    struct UTM: Equatable {
        var zone: Int
        var band: Character
        var easting: Double
        var northing: Double
        var isNorth: Bool { band >= "N" }
    }

    static func zone(for c: CLLocationCoordinate2D) -> Int {
        var z = Int(floor((c.longitude + 180) / 6)) + 1
        if c.latitude >= 56 && c.latitude < 64 && c.longitude >= 3 && c.longitude < 12 { z = 32 }
        if c.latitude >= 72 && c.latitude < 84 {
            switch c.longitude {
            case 0..<9: z = 31
            case 9..<21: z = 33
            case 21..<33: z = 35
            case 33..<42: z = 37
            default: break
            }
        }
        return min(max(z, 1), 60)
    }

    static let bands: [Character] = Array("CDEFGHJKLMNPQRSTUVWX")

    static func band(for lat: Double) -> Character {
        let i = Int(floor((lat + 80) / 8))
        return bands[min(max(i, 0), bands.count - 1)]
    }

    static func toUTM(_ c: CLLocationCoordinate2D, forceZone: Int? = nil) -> UTM {
        let z = forceZone ?? zone(for: c)
        let lat = c.latitude * deg
        let lon = c.longitude * deg
        let lon0 = Double(z * 6 - 183) * deg
        let e4 = e2 * e2, e6 = e4 * e2
        let N = a / sqrt(1 - e2 * pow(sin(lat), 2))
        let T = pow(tan(lat), 2)
        let C = ep2 * pow(cos(lat), 2)
        let A = cos(lat) * (lon - lon0)
        let M = a * ((1 - e2 / 4 - 3 * e4 / 64 - 5 * e6 / 256) * lat
                     - (3 * e2 / 8 + 3 * e4 / 32 + 45 * e6 / 1024) * sin(2 * lat)
                     + (15 * e4 / 256 + 45 * e6 / 1024) * sin(4 * lat)
                     - (35 * e6 / 3072) * sin(6 * lat))
        let x = k0 * N * (A + (1 - T + C) * pow(A, 3) / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep2) * pow(A, 5) / 120) + 500_000
        var y = k0 * (M + N * tan(lat) * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * pow(A, 4) / 24
                                          + (61 - 58 * T + T * T + 600 * C - 330 * ep2) * pow(A, 6) / 720))
        if c.latitude < 0 { y += 10_000_000 }
        return UTM(zone: z, band: band(for: c.latitude), easting: x, northing: y)
    }

    static func fromUTM(zone z: Int, north: Bool, easting: Double, northing: Double) -> CLLocationCoordinate2D {
        let e4 = e2 * e2, e6 = e4 * e2
        let x = easting - 500_000
        let y = north ? northing : northing - 10_000_000
        let lon0 = Double(z * 6 - 183) * deg
        let M = y / k0
        let mu = M / (a * (1 - e2 / 4 - 3 * e4 / 64 - 5 * e6 / 256))
        let e1 = (1 - sqrt(1 - e2)) / (1 + sqrt(1 - e2))
        let phi1 = mu + (3 * e1 / 2 - 27 * pow(e1, 3) / 32) * sin(2 * mu)
            + (21 * e1 * e1 / 16 - 55 * pow(e1, 4) / 32) * sin(4 * mu)
            + (151 * pow(e1, 3) / 96) * sin(6 * mu)
            + (1097 * pow(e1, 4) / 512) * sin(8 * mu)
        let C1 = ep2 * pow(cos(phi1), 2)
        let T1 = pow(tan(phi1), 2)
        let N1 = a / sqrt(1 - e2 * pow(sin(phi1), 2))
        let R1 = a * (1 - e2) / pow(1 - e2 * pow(sin(phi1), 2), 1.5)
        let D = x / (N1 * k0)
        let lat = phi1 - (N1 * tan(phi1) / R1) * (D * D / 2
            - (5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * ep2) * pow(D, 4) / 24
            + (61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * ep2 - 3 * C1 * C1) * pow(D, 6) / 720)
        let lon = lon0 + (D - (1 + 2 * T1 + C1) * pow(D, 3) / 6
            + (5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * ep2 + 24 * T1 * T1) * pow(D, 5) / 120) / cos(phi1)
        return CLLocationCoordinate2D(latitude: lat / deg, longitude: lon / deg)
    }

    // MARK: MGRS

    private static let colSets = ["ABCDEFGH", "JKLMNPQR", "STUVWXYZ"].map(Array.init)
    private static let rowOdd = Array("ABCDEFGHJKLMNPQRSTUV")
    private static let rowEven = Array("FGHJKLMNPQRSTUVABCDE")

    struct MGRS {
        var zone: Int
        var band: Character
        var square: String
        var easting: Int   // dans le carré de 100 km, en mètres
        var northing: Int

        func formatted(digits: Int = 5) -> String {
            let div = Int(pow(10, Double(5 - digits)))
            let e = String(format: "%0\(digits)ld", easting / div)
            let n = String(format: "%0\(digits)ld", northing / div)
            return "\(zone)\(band) \(square) \(e) \(n)"
        }
    }

    static func toMGRS(_ c: CLLocationCoordinate2D) -> MGRS {
        let u = toUTM(c)
        let col = Int(floor(u.easting / 100_000))
        let set = colSets[(u.zone - 1) % 3]
        let colLetter = set[(col - 1 + 8) % 8]
        let rows = u.zone % 2 == 0 ? rowEven : rowOdd
        let rowLetter = rows[Int(floor(u.northing / 100_000)) % 20]
        return MGRS(zone: u.zone, band: u.band, square: String([colLetter, rowLetter]),
                    easting: Int(u.easting.truncatingRemainder(dividingBy: 100_000)),
                    northing: Int(u.northing.truncatingRemainder(dividingBy: 100_000)))
    }

    /// Analyse « 32U LU 77713 26200 », « 32ULU7771326200 », etc.
    static func parseMGRS(_ raw: String) -> CLLocationCoordinate2D? {
        let s = raw.uppercased().filter { !$0.isWhitespace }
        guard let m = s.wholeMatch(of: #/(\d{1,2})([C-HJ-NP-X])([A-HJ-NP-Z])([A-HJ-NP-V])(\d*)/#) else { return nil }
        guard let zone = Int(m.1), (1...60).contains(zone) else { return nil }
        let digits = String(m.5)
        guard digits.count % 2 == 0, digits.count <= 10 else { return nil }
        let half = digits.count / 2
        let scale = pow(10, Double(5 - half))
        let e = (Double(digits.prefix(half)) ?? 0) * scale
        let n = (Double(digits.suffix(half)) ?? 0) * scale
        let band = Character(String(m.2))
        let set = colSets[(zone - 1) % 3]
        guard let ci = set.firstIndex(of: Character(String(m.3))) else { return nil }
        let rows = zone % 2 == 0 ? rowEven : rowOdd
        guard let ri = rows.firstIndex(of: Character(String(m.4))) else { return nil }
        let easting = Double(ci + 1) * 100_000 + e
        var northing = Double(ri) * 100_000 + n
        // Lève l'ambiguïté des 2 000 km à l'aide de la bande de latitude.
        guard let bi = bands.firstIndex(of: band) else { return nil }
        let bandLat = -80 + Double(bi) * 8
        let lon0 = Double(zone * 6 - 183)
        let minN = toUTM(CLLocationCoordinate2D(latitude: bandLat, longitude: lon0), forceZone: zone).northing
        while northing < minN - 100_000 { northing += 2_000_000 }
        return fromUTM(zone: zone, north: band >= "N", easting: easting, northing: northing)
    }

    // MARK: Lambert 93

    static func toLambert93(_ c: CLLocationCoordinate2D) -> (x: Double, y: Double) {
        func m(_ p: Double) -> Double { cos(p) / sqrt(1 - e2 * pow(sin(p), 2)) }
        func t(_ p: Double) -> Double { tan(.pi / 4 - p / 2) / pow((1 - e * sin(p)) / (1 + e * sin(p)), e / 2) }
        let p1 = 44 * deg, p2 = 49 * deg, p0 = 46.5 * deg, l0 = 3 * deg
        let n = (log(m(p1)) - log(m(p2))) / (log(t(p1)) - log(t(p2)))
        let F = m(p1) / (n * pow(t(p1), n))
        let rho0 = a * F * pow(t(p0), n)
        let rho = a * F * pow(t(c.latitude * deg), n)
        let th = n * (c.longitude * deg - l0)
        return (700_000 + rho * sin(th), 6_600_000 + rho0 - rho * cos(th))
    }

    // MARK: Mesures

    /// Distance géodésique (m).
    static func distance(_ a: CLLocationCoordinate2D, _ b: CLLocationCoordinate2D) -> Double {
        CLLocation(latitude: a.latitude, longitude: a.longitude)
            .distance(from: CLLocation(latitude: b.latitude, longitude: b.longitude))
    }

    /// Azimut vrai initial (°, 0–360).
    static func bearing(_ a: CLLocationCoordinate2D, _ b: CLLocationCoordinate2D) -> Double {
        let p1 = a.latitude * deg, p2 = b.latitude * deg, dl = (b.longitude - a.longitude) * deg
        let y = sin(dl) * cos(p2)
        let x = cos(p1) * sin(p2) - sin(p1) * cos(p2) * cos(dl)
        let br = atan2(y, x) / deg
        return (br + 360).truncatingRemainder(dividingBy: 360)
    }

    /// Millièmes OTAN (6400).
    static func mils(_ degrees: Double) -> Int { Int((degrees * 6400 / 360).rounded()) % 6400 }

    /// Convergence des méridiens (angle nord grille / nord vrai), en degrés.
    static func gridConvergence(_ c: CLLocationCoordinate2D) -> Double {
        let lon0 = Double(zone(for: c) * 6 - 183)
        return (c.longitude - lon0) * sin(c.latitude * deg)
    }

    static func interpolate(_ a: CLLocationCoordinate2D, _ b: CLLocationCoordinate2D, _ t: Double) -> CLLocationCoordinate2D {
        CLLocationCoordinate2D(latitude: a.latitude + (b.latitude - a.latitude) * t,
                               longitude: a.longitude + (b.longitude - a.longitude) * t)
    }
}

// MARK: - Formats d'affichage

enum CoordFormat: String, CaseIterable, Codable, Identifiable {
    case mgrs = "MGRS", utm = "UTM", wgs84 = "WGS84", lambert93 = "Lambert 93"
    var id: String { rawValue }

    func format(_ c: CLLocationCoordinate2D) -> String {
        switch self {
        case .mgrs: return Geo.toMGRS(c).formatted()
        case .utm:
            let u = Geo.toUTM(c)
            return "\(u.zone)\(u.band) \(Int(u.easting.rounded())) E \(Int(u.northing.rounded())) N"
        case .wgs84:
            return String(format: "%.5f° %@ · %.5f° %@", abs(c.latitude), c.latitude >= 0 ? "N" : "S",
                          abs(c.longitude), c.longitude >= 0 ? "E" : "O")
        case .lambert93:
            let l = Geo.toLambert93(c)
            return "X \(Fmt.grouped(l.x)) · Y \(Fmt.grouped(l.y))"
        }
    }

    /// Préfixe court affiché dans la barre de coordonnées.
    var shortLabel: String { self == .lambert93 ? "L93" : rawValue }
}

enum Fmt {
    private static let grouping: NumberFormatter = {
        let f = NumberFormatter()
        f.locale = Locale(identifier: "fr_FR")
        f.numberStyle = .decimal
        f.maximumFractionDigits = 0
        f.groupingSeparator = " "
        return f
    }()

    static func grouped(_ v: Double) -> String { grouping.string(from: NSNumber(value: v.rounded())) ?? "\(Int(v))" }

    static func distance(_ m: Double) -> String {
        if m < 1000 { return "\(Int(m.rounded())) m" }
        if m < 10_000 { return String(format: "%.2f km", m / 1000).replacingOccurrences(of: ".", with: ",") }
        return String(format: "%.1f km", m / 1000).replacingOccurrences(of: ".", with: ",")
    }

    static func altitude(_ z: Double?) -> String { z.map { "\(Int($0.rounded())) m" } ?? "— m" }

    static func signed(_ v: Double) -> String {
        let r = Int(v.rounded())
        return r > 0 ? "+\(r) m" : r < 0 ? "−\(-r) m" : "0 m"
    }

    static func scale(_ denom: Int) -> String { "1:" + grouped(Double(denom)) }
}

/// Coordonnée sérialisable / comparable (évite les conformités rétroactives sur CoreLocation).
struct Coord: Codable, Hashable {
    var lat: Double
    var lon: Double
    init(_ c: CLLocationCoordinate2D) { lat = c.latitude; lon = c.longitude }
    var cl: CLLocationCoordinate2D { CLLocationCoordinate2D(latitude: lat, longitude: lon) }
}

extension CLLocationCoordinate2D {
    var coord: Coord { Coord(self) }
}
