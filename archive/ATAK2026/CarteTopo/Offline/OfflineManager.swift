import Foundation
import MapKit
import Observation

struct OfflineRegion: Codable, Identifiable, Hashable {
    enum State: String, Codable { case downloading, done, failed, paused }
    var id = UUID()
    var name: String
    var subtitle: String
    var north: Double, south: Double, east: Double, west: Double
    var minZoom: Int
    var maxZoom: Int
    var layers: [IGNLayer]
    var total: Int
    var completed: Int = 0
    var failedTiles: Int = 0
    var state: State = .downloading
    var created = Date()

    var center: CLLocationCoordinate2D { CLLocationCoordinate2D(latitude: (north + south) / 2, longitude: (east + west) / 2) }
    var progress: Double { total == 0 ? 1 : Double(completed) / Double(total) }
    var ring: [Coord] {
        [Coord(.init(latitude: north, longitude: west)), Coord(.init(latitude: north, longitude: east)),
         Coord(.init(latitude: south, longitude: east)), Coord(.init(latitude: south, longitude: west)),
         Coord(.init(latitude: north, longitude: west))]
    }
}

/// Échelles proposées → zoom maximal téléchargé.
enum OfflineScale: String, CaseIterable, Identifiable {
    case s250k = "1:250k", s100k = "1:100k", s25k = "1:25k", s5k = "1:5k bâti"
    var id: String { rawValue }
    var maxZoom: Int {
        switch self {
        case .s250k: return 11
        case .s100k: return 13
        case .s25k: return 15
        case .s5k: return 17
        }
    }
}

/// Téléchargement de zones pour l'usage hors ligne (les tuiles vont dans le cache disque
/// que lit la carte : rien d'autre à faire pour les utiliser sans réseau).
@Observable
final class OfflineManager {
    static let tileLimit = 60_000
    private(set) var regions: [OfflineRegion] = []
    var cacheBytes: Int64 = 0
    @ObservationIgnored private var tasks: [UUID: Task<Void, Never>] = [:]

    private static var fileURL: URL {
        FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("zones-hors-ligne.json")
    }

    init() {
        if let d = try? Data(contentsOf: Self.fileURL), let r = try? JSONDecoder().decode([OfflineRegion].self, from: d) {
            regions = r.map { var x = $0; if x.state == .downloading { x.state = .paused }; return x }
        }
        refreshSize()
    }

    static func tileCount(north: Double, south: Double, east: Double, west: Double, minZoom: Int, maxZoom: Int, layers: Int) -> Int {
        var n = 0
        for z in minZoom...maxZoom {
            let a = TileMath.tileXY(.init(latitude: north, longitude: west), z: z)
            let b = TileMath.tileXY(.init(latitude: south, longitude: east), z: z)
            n += (b.x - a.x + 1) * (b.y - a.y + 1)
        }
        return n * layers
    }

    /// Estimation grossière : ~22 Ko par tuile.
    static func estimatedBytes(tiles: Int) -> Int64 { Int64(tiles) * 22_000 }

    @discardableResult
    func add(name: String, subtitle: String, region r: MKCoordinateRegion, maxZoom: Int, layers: [IGNLayer]) -> OfflineRegion? {
        let north = r.center.latitude + r.span.latitudeDelta / 2, south = r.center.latitude - r.span.latitudeDelta / 2
        let east = r.center.longitude + r.span.longitudeDelta / 2, west = r.center.longitude - r.span.longitudeDelta / 2
        let minZ = max(5, maxZoom - 8)
        let total = Self.tileCount(north: north, south: south, east: east, west: west, minZoom: minZ, maxZoom: maxZoom, layers: layers.count)
        guard total <= Self.tileLimit else { return nil }
        let reg = OfflineRegion(name: name, subtitle: subtitle, north: north, south: south, east: east, west: west,
                                minZoom: minZ, maxZoom: maxZoom, layers: layers, total: total)
        regions.insert(reg, at: 0)
        save()
        start(reg.id)
        return reg
    }

    func start(_ id: UUID) {
        guard let reg = regions.first(where: { $0.id == id }) else { return }
        mutate(id) { $0.state = .downloading; $0.completed = 0; $0.failedTiles = 0 }
        tasks[id] = Task.detached(priority: .utility) { [weak self] in
            var keys: [TileKey] = []
            for z in reg.minZoom...reg.maxZoom {
                let a = TileMath.tileXY(.init(latitude: reg.north, longitude: reg.west), z: z)
                let b = TileMath.tileXY(.init(latitude: reg.south, longitude: reg.east), z: z)
                for x in a.x...b.x { for y in a.y...b.y { for l in reg.layers where z >= l.minZoom && z <= l.maxZoom {
                    keys.append(TileKey(layer: l, z: z, x: x, y: y))
                } } }
            }
            var done = 0, failed = 0
            await withTaskGroup(of: Bool.self) { group in
                var it = keys.makeIterator()
                for _ in 0..<8 { if let k = it.next() { group.addTask { (try? await TileStore.shared.tile(k)) != nil } } }
                while let ok = await group.next() {
                    if Task.isCancelled { group.cancelAll(); break }
                    done += 1; if !ok { failed += 1 }
                    if done % 25 == 0 || done == keys.count {
                        let d = done, f = failed
                        await MainActor.run { self?.mutate(id) { $0.completed = d; $0.failedTiles = f } }
                    }
                    if let k = it.next() { group.addTask { (try? await TileStore.shared.tile(k)) != nil } }
                }
            }
            let cancelled = Task.isCancelled
            let d = done, f = failed, n = keys.count
            await MainActor.run {
                self?.mutate(id) {
                    $0.total = n
                    $0.completed = d
                    $0.failedTiles = f
                    $0.state = cancelled ? .paused : (f > n / 20 ? .failed : .done)
                }
                self?.tasks[id] = nil
                self?.save()
                self?.refreshSize()
            }
        }
    }

    func pause(_ id: UUID) { tasks[id]?.cancel() }

    func remove(_ id: UUID) {
        tasks[id]?.cancel()
        regions.removeAll { $0.id == id }
        save()
    }

    func clearCache() async {
        for t in tasks.values { t.cancel() }
        await TileStore.shared.clear()
        regions.removeAll()
        save()
        refreshSize()
    }

    func refreshSize() {
        Task.detached(priority: .background) { [weak self] in
            let s = TileStore.shared.diskUsage()
            await MainActor.run { self?.cacheBytes = s }
        }
    }

    private func mutate(_ id: UUID, _ f: (inout OfflineRegion) -> Void) {
        guard let i = regions.firstIndex(where: { $0.id == id }) else { return }
        f(&regions[i])
    }

    private func save() {
        try? JSONEncoder().encode(regions).write(to: Self.fileURL, options: .atomic)
    }
}
