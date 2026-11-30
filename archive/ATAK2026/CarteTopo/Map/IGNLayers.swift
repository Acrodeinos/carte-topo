import Foundation
import MapKit
import UIKit

/// Couches raster de la Géoplateforme IGN (WMTS public, sans clé, TileMatrixSet PM).
enum IGNLayer: String, CaseIterable, Codable, Identifiable {
    case plan, ortho, lidar, cadastre, contours, slopes

    var id: String { rawValue }

    var wmtsName: String {
        switch self {
        case .plan: return "GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2"
        case .ortho: return "ORTHOIMAGERY.ORTHOPHOTOS"
        case .lidar: return "IGNF_LIDAR-HD_MNS_ELEVATION.ELEVATIONGRIDCOVERAGE.SHADOW"
        case .cadastre: return "CADASTRALPARCELS.PARCELLAIRE_EXPRESS"
        case .contours: return "ELEVATION.CONTOUR.LINE"
        case .slopes: return "ELEVATION.SLOPES"
        }
    }

    var format: String {
        switch self {
        case .ortho, .slopes: return "image/jpeg"
        default: return "image/png"
        }
    }

    var fileExtension: String { format == "image/jpeg" ? "jpg" : "png" }

    /// Zoom natif maximal ; au-delà les tuiles sont agrandies (sur-zoom).
    var maxZoom: Int {
        switch self {
        case .plan, .ortho, .cadastre: return 19
        case .lidar, .contours: return 18
        case .slopes: return 14
        }
    }

    var minZoom: Int {
        switch self {
        case .contours, .slopes: return 6
        default: return 0
        }
    }

    var label: String {
        switch self {
        case .plan: return "Plan IGN v2"
        case .ortho: return "Orthophoto"
        case .lidar: return "Relief LiDAR HD"
        case .cadastre: return "Cadastre"
        case .contours: return "Courbes de niveau"
        case .slopes: return "Pentes"
        }
    }

    var subtitle: String {
        switch self {
        case .plan: return "IGN · rues, bâti, hydrographie"
        case .ortho: return "IGN · photographies aériennes"
        case .lidar: return "IGN · modèle de surface, ombrage"
        case .cadastre: return "IGN Parcellaire Express (PCI)"
        case .contours: return "IGN · équidistance 5–10 m"
        case .slopes: return "IGN · classes de pente"
        }
    }

    var swatch: UIColor {
        switch self {
        case .plan: return UIColor(hex: 0xF2E6C9)
        case .ortho: return UIColor(hex: 0x5E6B45)
        case .lidar: return UIColor(hex: 0x8E8A7E)
        case .cadastre: return .white
        case .contours: return UIColor(hex: 0xB9814A)
        case .slopes: return UIColor(hex: 0xD9774B)
        }
    }

    /// Ombrage et pentes se combinent en « produit » sur le fond.
    var multiply: Bool { self == .lidar || self == .slopes }

    func url(z: Int, x: Int, y: Int) -> URL {
        var c = URLComponents(string: "https://data.geopf.fr/wmts")!
        c.queryItems = [
            .init(name: "SERVICE", value: "WMTS"), .init(name: "REQUEST", value: "GetTile"),
            .init(name: "VERSION", value: "1.0.0"), .init(name: "LAYER", value: wmtsName),
            .init(name: "STYLE", value: "normal"), .init(name: "TILEMATRIXSET", value: "PM"),
            .init(name: "FORMAT", value: format), .init(name: "TILEMATRIX", value: "\(z)"),
            .init(name: "TILEROW", value: "\(y)"), .init(name: "TILECOL", value: "\(x)")
        ]
        return c.url!
    }
}

/// Réglage d'une couche (affichée ou non, opacité).
struct LayerSetting: Codable, Equatable, Identifiable {
    var layer: IGNLayer
    var on: Bool
    var opacity: Double  // 0…1
    var id: IGNLayer { layer }
    var effective: Double { on ? opacity : 0 }
}

// MARK: - Cache disque

struct TileKey: Hashable {
    let layer: IGNLayer, z: Int, x: Int, y: Int
}

/// Cache de tuiles sur disque : la carte lit d'abord le disque, donc tout ce qui a été
/// vu ou téléchargé reste disponible hors ligne.
actor TileStore {
    static let shared = TileStore()

    let root: URL
    private let session: URLSession
    private var inflight: [TileKey: Task<Data, Error>] = [:]

    init() {
        let base = FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
        root = base.appendingPathComponent("Tiles", isDirectory: true)
        try? FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
        let cfg = URLSessionConfiguration.default
        cfg.httpMaximumConnectionsPerHost = 6
        cfg.timeoutIntervalForRequest = 20
        cfg.httpAdditionalHeaders = ["User-Agent": "CarteTopo-iOS/1.0"]
        session = URLSession(configuration: cfg)
    }

    nonisolated func fileURL(_ k: TileKey) -> URL {
        root.appendingPathComponent(k.layer.rawValue)
            .appendingPathComponent("\(k.z)/\(k.x)/\(k.y).\(k.layer.fileExtension)")
    }

    nonisolated func cached(_ k: TileKey) -> Data? { try? Data(contentsOf: fileURL(k)) }

    /// Fond de carte France livré avec l'app (Plan IGN, zooms 5 à 10) : disponible sans Internet.
    static let bundledZoom = 5...10
    nonisolated func bundled(_ k: TileKey) -> Data? {
        guard k.layer == .plan, Self.bundledZoom.contains(k.z),
              let base = Bundle.main.resourceURL?.appendingPathComponent("BaseMap/plan") else { return nil }
        return try? Data(contentsOf: base.appendingPathComponent("\(k.z)/\(k.x)/\(k.y).jpg"))
    }

    /// Tuile disponible sans réseau (cache disque, puis carte intégrée).
    nonisolated func local(_ k: TileKey) -> Data? { cached(k) ?? bundled(k) }

    /// Hors ligne, pour un zoom non disponible : agrandit la tuile parente la plus proche
    /// trouvée localement (jusqu'à 8 niveaux au-dessus), pour ne jamais afficher de vide.
    nonisolated func localFallback(_ layer: IGNLayer, z: Int, x: Int, y: Int) -> UIImage? {
        for dz in 1...8 where z - dz >= 0 {
            let f = 1 << dz
            guard let d = local(TileKey(layer: layer, z: z - dz, x: x / f, y: y / f)),
                  let src = UIImage(data: d)?.cgImage else { continue }
            let sub = CGFloat(src.width) / CGFloat(f)
            let rect = CGRect(x: CGFloat(x % f) * sub, y: CGFloat(y % f) * sub, width: sub, height: sub).integral
            guard let crop = src.cropping(to: rect) else { continue }
            return UIGraphicsImageRenderer(size: CGSize(width: 256, height: 256)).image { _ in
                UIImage(cgImage: crop).draw(in: CGRect(x: 0, y: 0, width: 256, height: 256))
            }
        }
        return nil
    }

    nonisolated func isCached(_ k: TileKey) -> Bool { FileManager.default.fileExists(atPath: fileURL(k).path) }

    /// Cache d'abord, réseau ensuite (et mise en cache).
    func tile(_ k: TileKey) async throws -> Data {
        if let d = local(k) { return d }
        guard NetworkStatus.shared.online else { throw URLError(.notConnectedToInternet) }
        if let t = inflight[k] { return try await t.value }
        let t = Task { () throws -> Data in
            let (data, resp) = try await session.data(from: k.layer.url(z: k.z, x: k.x, y: k.y))
            guard let http = resp as? HTTPURLResponse, http.statusCode == 200, !data.isEmpty else {
                throw URLError(.badServerResponse)
            }
            let url = fileURL(k)
            try? FileManager.default.createDirectory(at: url.deletingLastPathComponent(), withIntermediateDirectories: true)
            try? data.write(to: url, options: .atomic)
            return data
        }
        inflight[k] = t
        defer { inflight[k] = nil }
        return try await t.value
    }

    /// Tuile au zoom demandé ; au-delà du zoom natif, découpe et agrandit la tuile parente.
    func image(_ layer: IGNLayer, z: Int, x: Int, y: Int) async throws -> UIImage {
        if z <= layer.maxZoom {
            guard let img = UIImage(data: try await tile(TileKey(layer: layer, z: z, x: x, y: y))) else { throw URLError(.cannotDecodeContentData) }
            return img
        }
        let dz = z - layer.maxZoom
        let f = 1 << dz
        let parent = TileKey(layer: layer, z: layer.maxZoom, x: x / f, y: y / f)
        guard let src = UIImage(data: try await tile(parent))?.cgImage else { throw URLError(.cannotDecodeContentData) }
        let sub = CGFloat(src.width) / CGFloat(f)
        let rect = CGRect(x: CGFloat(x % f) * sub, y: CGFloat(y % f) * sub, width: sub, height: sub)
        guard let crop = src.cropping(to: rect.integral) else { throw URLError(.cannotDecodeContentData) }
        let r = UIGraphicsImageRenderer(size: CGSize(width: 256, height: 256))
        return r.image { ctx in
            ctx.cgContext.interpolationQuality = .medium
            UIImage(cgImage: crop).draw(in: CGRect(x: 0, y: 0, width: 256, height: 256))
        }
    }

    func clear(layer: IGNLayer? = nil) {
        let url = layer.map { root.appendingPathComponent($0.rawValue) } ?? root
        try? FileManager.default.removeItem(at: url)
        try? FileManager.default.createDirectory(at: root, withIntermediateDirectories: true)
    }

    nonisolated func diskUsage() -> Int64 {
        guard let en = FileManager.default.enumerator(at: root, includingPropertiesForKeys: [.fileSizeKey]) else { return 0 }
        var total: Int64 = 0
        for case let url as URL in en {
            total += Int64((try? url.resourceValues(forKeys: [.fileSizeKey]).fileSize) ?? 0)
        }
        return total
    }
}

// MARK: - Overlays MapKit

final class IGNTileOverlay: MKTileOverlay {
    let layer: IGNLayer

    init(layer: IGNLayer) {
        self.layer = layer
        super.init(urlTemplate: nil)
        canReplaceMapContent = false
        minimumZ = layer.minZoom
        maximumZ = 21
        tileSize = CGSize(width: 256, height: 256)
    }

    /// Mode nuit figé à la création (la carte est recréée quand on bascule).
    private let night = Theme.night

    override func loadTile(at path: MKTileOverlayPath, result: @escaping (Data?, Error?) -> Void) {
        let layer = layer, night = night
        Task {
            do {
                var data: Data?
                if path.z <= layer.maxZoom {
                    data = try await TileStore.shared.tile(TileKey(layer: layer, z: path.z, x: path.x, y: path.y))
                } else {
                    data = try await TileStore.shared.image(layer, z: path.z, x: path.x, y: path.y).pngData()
                }
                // le cache disque garde les tuiles d'origine ; le rouge est appliqué à l'affichage
                if night, let d = data { data = NightTiles.process(d) ?? d }
                result(data, nil)
            } catch {
                // sans réseau : tuile parente agrandie depuis le cache ou la carte intégrée
                if var d = TileStore.shared.localFallback(layer, z: path.z, x: path.x, y: path.y)?.pngData() {
                    if night { d = NightTiles.process(d) ?? d }
                    result(d, nil)
                } else {
                    result(nil, error)
                }
            }
        }
    }
}

/// Rendu avec mode de fusion « produit » pour l'ombrage LiDAR, comme dans la maquette.
final class BlendTileRenderer: MKTileOverlayRenderer {
    var blend: CGBlendMode = .normal
    override func draw(_ mapRect: MKMapRect, zoomScale: MKZoomScale, in context: CGContext) {
        context.setBlendMode(blend)
        super.draw(mapRect, zoomScale: zoomScale, in: context)
    }
}

// MARK: - Mathématiques des tuiles (Web Mercator)

enum TileMath {
    static func tileXY(_ c: CLLocationCoordinate2D, z: Int) -> (x: Int, y: Int) {
        let n = Double(1 << z)
        let x = Int(floor((c.longitude + 180) / 360 * n))
        let lr = c.latitude * .pi / 180
        let y = Int(floor((1 - log(tan(lr) + 1 / cos(lr)) / .pi) / 2 * n))
        return (min(max(x, 0), Int(n) - 1), min(max(y, 0), Int(n) - 1))
    }

    /// Position en pixels « monde » au zoom z (tuiles de 256 px).
    static func worldPixel(_ c: CLLocationCoordinate2D, z: Int) -> CGPoint {
        let n = 256 * Double(1 << z)
        let x = (c.longitude + 180) / 360 * n
        let lr = c.latitude * .pi / 180
        let y = (1 - log(tan(lr) + 1 / cos(lr)) / .pi) / 2 * n
        return CGPoint(x: x, y: y)
    }

    static func tiles(in region: MKCoordinateRegion, z: Int) -> [(x: Int, y: Int)] {
        let nw = CLLocationCoordinate2D(latitude: region.center.latitude + region.span.latitudeDelta / 2,
                                        longitude: region.center.longitude - region.span.longitudeDelta / 2)
        let se = CLLocationCoordinate2D(latitude: region.center.latitude - region.span.latitudeDelta / 2,
                                        longitude: region.center.longitude + region.span.longitudeDelta / 2)
        let a = tileXY(nw, z: z), b = tileXY(se, z: z)
        var out: [(Int, Int)] = []
        for x in a.x...b.x { for y in a.y...b.y { out.append((x, y)) } }
        return out
    }

    /// Mètres par pixel au zoom z à la latitude donnée.
    static func metersPerPixel(lat: Double, z: Int) -> Double {
        156_543.033_92 * cos(lat * .pi / 180) / Double(1 << z)
    }
}
