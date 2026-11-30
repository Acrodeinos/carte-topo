import CoreLocation
import Foundation
import MapKit
import Observation
import UIKit

/// Affichage des azimuts.
enum AngleUnit: String, CaseIterable, Codable, Identifiable {
    case degrees = "Degrés", mils = "Millièmes", both = "Les deux"
    var id: String { rawValue }
    func format(_ deg: Double) -> String {
        switch self {
        case .degrees: return "\(Int(deg.rounded()))°"
        case .mils: return "\(Geo.mils(deg)) mil"
        case .both: return "\(Int(deg.rounded()))° · \(Geo.mils(deg)) mil"
        }
    }
}

enum AppTab: String, CaseIterable, Identifiable {
    // ordre de la barre du bas, de gauche à droite (Réglages tout à droite)
    case map, layers, export, offline, settings
    var id: String { rawValue }
    var title: String {
        switch self {
        case .map: return "CARTE"
        case .export: return "EXPORT"
        case .offline: return "HORS LIGNE"
        case .layers: return "CALQUES"
        case .settings: return "RÉGLAGES"
        }
    }
    var icon: String {
        switch self {
        case .map: return "map"
        case .export: return "printer"
        case .offline: return "arrow.down.to.line"
        case .layers: return "square.3.layers.3d"
        case .settings: return "gearshape"
        }
    }
}

/// Types proposés quand on pose un repère avec le pin.
enum WaypointKind: String, Codable, CaseIterable, Identifiable {
    case point, rendezvous, observation, danger
    var id: String { rawValue }
    var label: String {
        switch self {
        case .point: return "Point"
        case .rendezvous: return "Rendez-vous"
        case .observation: return "Observation"
        case .danger: return "Danger"
        }
    }
    var symbol: String {
        switch self {
        case .point: return "mappin"
        case .rendezvous: return "flag.fill"
        case .observation: return "binoculars.fill"
        case .danger: return "exclamationmark.triangle.fill"
        }
    }

    /// Les repères enregistrés avec un ancien type (point d'eau, pont…) redeviennent « Point »
    /// au lieu de faire échouer le chargement des données.
    init(from decoder: Decoder) throws {
        let raw = try decoder.singleValueContainer().decode(String.self)
        self = WaypointKind(rawValue: raw) ?? .point
    }
}

struct Waypoint: Codable, Identifiable, Hashable {
    var id = UUID()
    var name: String
    var kind: WaypointKind
    var position: Coord
    var altitude: Double?
    var created = Date()
}

/// État partagé de l'application (calques, points, navigation entre onglets).
@Observable
final class AppState {
    var tab: AppTab = .map
    /// Mode « marquer » : toucher la carte pose un marqueur légendé.
    var marking = false

    /// Du haut vers le bas, comme dans la fiche Calques.
    var layers: [LayerSetting] { didSet { save() } }
    var showGrid = true { didSet { save() } }
    var showPOI = true { didSet { save() } }
    var coordFormat: CoordFormat = .mgrs { didSet { save() } }
    var angleUnit: AngleUnit = .both { didSet { save() } }
    var keepAwake = false { didSet { UIApplication.shared.isIdleTimerDisabled = keepAwake; save() } }
    var waypoints: [Waypoint] = [] { didSet { save() } }
    /// Mode nuit noir et rouge.
    var nightMode = false { didSet { Theme.night = nightMode; save() } }
    var northRef: NorthRef = .trueNorth { didSet { save() } }
    /// Déclinaison magnétique saisie (°, est positif), utilisée si la boussole ne la fournit pas.
    var manualDeclination: Double = 2.0 { didSet { save() } }

    /// Point sélectionné (appui long ou outil de mesure) → fiche point.
    var selectedPoint: Coord?
    /// Demande de recentrage de la carte principale.
    var focusRequest: Coord?
    /// Dernière vue de la carte principale (restaurée au retour sur l'onglet).
    @ObservationIgnored var lastMapCenter = Coord(CLLocationCoordinate2D(latitude: 48.07734, longitude: 7.3582))
    @ObservationIgnored var lastMapMeters: Double = 390

    init() {
        layers = [
            LayerSetting(layer: .contours, on: false, opacity: 0.8),
            LayerSetting(layer: .ortho, on: false, opacity: 1),
            LayerSetting(layer: .lidar, on: true, opacity: 0.35),
            LayerSetting(layer: .cadastre, on: true, opacity: 0.7),
            LayerSetting(layer: .plan, on: true, opacity: 1)
        ]
        load()
    }

    /// Ordre de superposition, du haut vers le bas.
    static let layerOrder: [IGNLayer] = [.contours, .slopes, .ortho, .lidar, .cadastre, .plan]

    func binding(for layer: IGNLayer) -> LayerSetting? { layers.first { $0.layer == layer } }

    func update(_ layer: IGNLayer, _ f: (inout LayerSetting) -> Void) {
        guard let i = layers.firstIndex(where: { $0.layer == layer }) else { return }
        f(&layers[i])
    }

    func addWaypoint(_ name: String, kind: WaypointKind = .point, at c: CLLocationCoordinate2D, altitude: Double?) {
        waypoints.append(Waypoint(name: name, kind: kind, position: c.coord, altitude: altitude))
    }

    // MARK: Azimuts selon le nord de référence

    /// Déclinaison mesurée par la boussole de l'iPhone (nord vrai − nord magnétique), si disponible.
    @ObservationIgnored var deviceDeclination: Double?

    var declination: Double { deviceDeclination ?? manualDeclination }

    /// Convertit un azimut vrai vers le nord choisi dans les réglages.
    func bearing(_ trueDeg: Double, at c: CLLocationCoordinate2D) -> Double {
        let d: Double
        switch northRef {
        case .trueNorth: d = trueDeg
        case .grid: d = trueDeg - Geo.gridConvergence(c)
        case .magnetic: d = trueDeg - declination
        }
        return (d.truncatingRemainder(dividingBy: 360) + 360).truncatingRemainder(dividingBy: 360)
    }

    /// « 325° · 5778 mil M » selon l'unité et le nord choisis.
    func bearingText(_ trueDeg: Double, at c: CLLocationCoordinate2D) -> String {
        angleUnit.format(bearing(trueDeg, at: c)) + " " + northRef.letter
    }

    // MARK: Persistance (et fichier de sauvegarde, même format)

    struct Backup: Codable {
        var version: Int? = 2
        var date: Date? = Date()
        var layers: [LayerSetting]
        var showGrid: Bool
        var showPOI: Bool
        var coordFormat: CoordFormat
        var waypoints: [Waypoint]
        var angleUnit: AngleUnit?
        var keepAwake: Bool?
        var nightMode: Bool?
        var northRef: NorthRef?
        var manualDeclination: Double?
    }

    private var loading = false
    private static var fileURL: URL {
        FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("etat.json")
    }

    private var snapshot: Backup {
        Backup(layers: layers, showGrid: showGrid, showPOI: showPOI, coordFormat: coordFormat, waypoints: waypoints,
               angleUnit: angleUnit, keepAwake: keepAwake, nightMode: nightMode, northRef: northRef, manualDeclination: manualDeclination)
    }

    private func save() {
        guard !loading else { return }
        try? JSONEncoder().encode(snapshot).write(to: Self.fileURL, options: .atomic)
    }

    private func load() {
        guard let d = try? Data(contentsOf: Self.fileURL), let s = try? JSONDecoder().decode(Backup.self, from: d) else { return }
        apply(s, mergeWaypoints: false)
    }

    private func apply(_ s: Backup, mergeWaypoints: Bool) {
        loading = true
        // conserve les couches ajoutées dans une version plus récente
        var merged = s.layers
        for l in layers where !merged.contains(where: { $0.layer == l.layer }) { merged.append(l) }
        // l'ordre de superposition est fixé par l'app (orthophoto > LiDAR > cadastre > plan) ;
        // on ne garde du fichier que l'état et l'opacité de chaque couche
        let order = Self.layerOrder
        merged.sort { (order.firstIndex(of: $0.layer) ?? 99) < (order.firstIndex(of: $1.layer) ?? 99) }
        layers = merged
        showGrid = s.showGrid
        showPOI = s.showPOI
        coordFormat = s.coordFormat
        if mergeWaypoints {
            let known = Set(waypoints.map(\.id))
            waypoints += s.waypoints.filter { !known.contains($0.id) }
        } else {
            waypoints = s.waypoints
        }
        angleUnit = s.angleUnit ?? .both
        keepAwake = s.keepAwake ?? false
        nightMode = s.nightMode ?? false
        northRef = s.northRef ?? .trueNorth
        manualDeclination = s.manualDeclination ?? 2.0
        Theme.night = nightMode        // au cas où didSet ne serait pas appelé pendant init
        UIApplication.shared.isIdleTimerDisabled = keepAwake
        loading = false
        save()
    }

    /// Fichier de sauvegarde (JSON lisible) : repères + réglages.
    func backupData() throws -> Data {
        let enc = JSONEncoder()
        enc.outputFormatting = [.prettyPrinted, .sortedKeys]
        enc.dateEncodingStrategy = .iso8601
        return try enc.encode(snapshot)
    }

    /// Restaure un fichier de sauvegarde. Les repères sont ajoutés à ceux déjà présents
    /// (aucun doublon) ; les réglages sont remplacés. Renvoie le nombre de repères ajoutés.
    @discardableResult
    func restore(from data: Data) throws -> Int {
        let dec = JSONDecoder()
        dec.dateDecodingStrategy = .iso8601
        let s = try dec.decode(Backup.self, from: data)
        let before = waypoints.count
        apply(s, mergeWaypoints: true)
        return waypoints.count - before
    }
}

/// Nord utilisé pour afficher les azimuts.
enum NorthRef: String, CaseIterable, Codable, Identifiable {
    case trueNorth = "Vrai", grid = "Grille", magnetic = "Magnétique"
    var id: String { rawValue }
    var letter: String {
        switch self {
        case .trueNorth: return "V"
        case .grid: return "G"
        case .magnetic: return "M"
        }
    }
}

/// Position et cap de l'appareil.
@Observable
final class LocationService: NSObject, CLLocationManagerDelegate {
    var location: CLLocation?
    var heading: Double?   // nord vrai, °
    var authorized = false
    var status: CLAuthorizationStatus = .notDetermined
    var denied: Bool { status == .denied || status == .restricted }
    private let manager = CLLocationManager()

    override init() {
        super.init()
        manager.delegate = self
        manager.desiredAccuracy = kCLLocationAccuracyBest
        manager.headingFilter = 1
        status = manager.authorizationStatus
        authorized = [.authorizedWhenInUse, .authorizedAlways].contains(status)
    }

    /// Au lancement : reprend le GPS seulement si l'utilisateur l'a déjà autorisé (aucune demande affichée).
    func resumeIfAuthorized() {
        if authorized { startUpdates() }
    }

    /// Appui sur « Ma position » : affiche la demande d'autorisation iOS la première fois,
    /// puis démarre le GPS.
    func requestAccess() {
        switch status {
        case .notDetermined: manager.requestWhenInUseAuthorization()
        case .authorizedWhenInUse, .authorizedAlways: startUpdates()
        default: break
        }
    }

    private func startUpdates() {
        manager.startUpdatingLocation()
        if CLLocationManager.headingAvailable() { manager.startUpdatingHeading() }
    }

    func locationManagerDidChangeAuthorization(_ m: CLLocationManager) {
        status = m.authorizationStatus
        authorized = [.authorizedWhenInUse, .authorizedAlways].contains(status)
        if authorized { startUpdates() }
    }

    func locationManager(_ m: CLLocationManager, didUpdateLocations locs: [CLLocation]) { location = locs.last }

    /// Déclinaison magnétique au lieu courant, calculée par iOS (nord vrai − nord magnétique).
    var declination: Double?

    func locationManager(_ m: CLLocationManager, didUpdateHeading h: CLHeading) {
        heading = h.trueHeading >= 0 ? h.trueHeading : h.magneticHeading
        if h.trueHeading >= 0 {
            var d = h.trueHeading - h.magneticHeading
            if d > 180 { d -= 360 } else if d < -180 { d += 360 }
            if declination.map({ abs($0 - d) > 0.2 }) ?? true { declination = d }
        }
    }

    func locationManager(_ m: CLLocationManager, didFailWithError error: Error) {}
}
