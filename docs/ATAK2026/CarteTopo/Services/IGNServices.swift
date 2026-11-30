import CoreLocation
import Foundation

/// Accès aux API publiques IGN : géocodage, altimétrie (RGE ALTI) et cadastre (API Carto).
enum IGNServices {
    private static let session: URLSession = {
        let c = URLSessionConfiguration.default
        c.timeoutIntervalForRequest = 15
        c.httpAdditionalHeaders = ["User-Agent": "CarteTopo-iOS/1.0"]
        return URLSession(configuration: c)
    }()

    private static func get<T: Decodable>(_ url: URL, as: T.Type) async throws -> T {
        // hors ligne : échec immédiat, les écrans affichent « — » ou « hors ligne »
        guard NetworkStatus.shared.online else { throw URLError(.notConnectedToInternet) }
        let (data, resp) = try await session.data(from: url)
        guard (resp as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
        return try JSONDecoder().decode(T.self, from: data)
    }

    // MARK: Géocodage

    struct Place: Identifiable, Hashable {
        let id = UUID()
        let label: String
        let context: String
        let coordinate: Coord
    }

    private struct GeoFC: Decodable {
        struct F: Decodable {
            struct G: Decodable { let coordinates: [Double] }
            struct P: Decodable { let label: String?; let name: String?; let context: String?; let city: String? }
            let geometry: G; let properties: P
        }
        let features: [F]
    }

    static func search(_ q: String) async throws -> [Place] {
        var c = URLComponents(string: "https://data.geopf.fr/geocodage/search")!
        c.queryItems = [.init(name: "q", value: q), .init(name: "limit", value: "6")]
        let fc = try await get(c.url!, as: GeoFC.self)
        return fc.features.compactMap { f in
            guard f.geometry.coordinates.count >= 2 else { return nil }
            return Place(label: f.properties.label ?? f.properties.name ?? q,
                         context: f.properties.context ?? "",
                         coordinate: Coord(CLLocationCoordinate2D(latitude: f.geometry.coordinates[1], longitude: f.geometry.coordinates[0])))
        }
    }

    static func reverse(_ p: CLLocationCoordinate2D) async -> (name: String, city: String)? {
        var c = URLComponents(string: "https://data.geopf.fr/geocodage/reverse")!
        c.queryItems = [.init(name: "lon", value: "\(p.longitude)"), .init(name: "lat", value: "\(p.latitude)"), .init(name: "limit", value: "1")]
        guard let fc = try? await get(c.url!, as: GeoFC.self), let f = fc.features.first else { return nil }
        return (f.properties.name ?? f.properties.label ?? "", f.properties.city ?? "")
    }

    // MARK: Altimétrie

    private struct ZOnly: Decodable { let elevations: [Double] }
    private struct ZLine: Decodable {
        struct P: Decodable { let lon: Double; let lat: Double; let z: Double }
        let elevations: [P]
    }

    static func elevation(_ p: CLLocationCoordinate2D) async -> Double? {
        var c = URLComponents(string: "https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json")!
        c.queryItems = [.init(name: "lon", value: "\(p.longitude)"), .init(name: "lat", value: "\(p.latitude)"),
                        .init(name: "resource", value: "ign_rge_alti_wld"), .init(name: "zonly", value: "true")]
        guard let r = try? await get(c.url!, as: ZOnly.self), let z = r.elevations.first, z > -500 else { return nil }
        return z
    }

    struct ProfilePoint: Identifiable {
        let id: Int
        let distance: Double   // m depuis le départ
        let z: Double
        let coordinate: CLLocationCoordinate2D
    }

    static func profile(from a: CLLocationCoordinate2D, to b: CLLocationCoordinate2D, samples: Int = 80) async throws -> [ProfilePoint] {
        var c = URLComponents(string: "https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevationLine.json")!
        c.queryItems = [
            .init(name: "lon", value: "\(a.longitude)|\(b.longitude)"),
            .init(name: "lat", value: "\(a.latitude)|\(b.latitude)"),
            .init(name: "resource", value: "ign_rge_alti_wld"),
            .init(name: "sampling", value: "\(samples)"),
            .init(name: "profile_mode", value: "simple")
        ]
        let r = try await get(c.url!, as: ZLine.self)
        var dist = 0.0
        var prev: CLLocationCoordinate2D?
        return r.elevations.enumerated().compactMap { i, p in
            let cc = CLLocationCoordinate2D(latitude: p.lat, longitude: p.lon)
            if let pr = prev { dist += Geo.distance(pr, cc) }
            prev = cc
            guard p.z > -500 else { return nil }
            return ProfilePoint(id: i, distance: dist, z: p.z, coordinate: cc)
        }
    }

    // MARK: Cadastre

    struct Parcel {
        let section: String
        let numero: String
        let feuille: Int
        let commune: String
        let insee: String
        let contenance: Int
        let rings: [[CLLocationCoordinate2D]]
    }

    private struct ParcelFC: Decodable {
        struct F: Decodable {
            struct G: Decodable { let coordinates: [[[[Double]]]] }
            struct P: Decodable {
                let numero: String; let feuille: Int?; let section: String; let nom_com: String?
                let code_insee: String?; let contenance: Int?
            }
            let geometry: G; let properties: P
        }
        let features: [F]
    }

    static func parcel(at p: CLLocationCoordinate2D) async -> Parcel? {
        let geom = #"{"type":"Point","coordinates":[\#(p.longitude),\#(p.latitude)]}"#
        var c = URLComponents(string: "https://apicarto.ign.fr/api/cadastre/parcelle")!
        c.queryItems = [.init(name: "geom", value: geom)]
        guard let fc = try? await get(c.url!, as: ParcelFC.self), let f = fc.features.first else { return nil }
        let rings = f.geometry.coordinates.flatMap { poly in
            poly.prefix(1).map { ring in ring.map { CLLocationCoordinate2D(latitude: $0[1], longitude: $0[0]) } }
        }
        return Parcel(section: f.properties.section, numero: f.properties.numero, feuille: f.properties.feuille ?? 1,
                      commune: f.properties.nom_com ?? "", insee: f.properties.code_insee ?? "",
                      contenance: f.properties.contenance ?? 0, rings: rings)
    }
}
