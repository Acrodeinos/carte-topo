import MapKit
import SwiftUI
import UIKit

/// Formes vectorielles posées sur la carte (mesure, parcelle, profil…).
enum MapShape: Hashable {
    case line([Coord], dashed: Bool)
    case polygon([Coord])
    case dot(Coord)
    case label(Coord, String)
}

/// Emprise navigable : France métropolitaine + Corse, avec une marge pour les frontières.
enum FranceBounds {
    static let north = 51.6, south = 41.0, west = -5.8, east = 10.2
    static var region: MKCoordinateRegion {
        MKCoordinateRegion(center: CLLocationCoordinate2D(latitude: (north + south) / 2, longitude: (west + east) / 2),
                           span: MKCoordinateSpan(latitudeDelta: north - south, longitudeDelta: east - west))
    }
}

/// Pilote de la carte : position courante, échelle, commandes de caméra.
@Observable
final class MapController {
    @ObservationIgnored fileprivate(set) weak var mapView: MKMapView?
    var center = CLLocationCoordinate2D(latitude: 48.07734, longitude: 7.3582)
    var metersPerPoint: Double = 0.8
    var cameraHeading: Double = 0
    var gridLabels: [GridLabel] = []
    var labelTopInset: CGFloat = 0

    /// Échelle approximative (1 pt ≈ 0,156 mm sur iPhone).
    var scaleDenominator: Int {
        let raw = metersPerPoint / 0.000156
        let nice = [500, 1000, 1250, 2500, 5000, 10_000, 15_000, 25_000, 50_000, 100_000, 250_000, 500_000, 1_000_000]
        return nice.min(by: { abs(Double($0) - raw) < abs(Double($1) - raw) }) ?? Int(raw)
    }

    func setCenter(_ c: CLLocationCoordinate2D, metersAcross: Double? = nil, animated: Bool = true) {
        guard let m = mapView else { center = c; return }
        if let d = metersAcross {
            m.setRegion(MKCoordinateRegion(center: c, latitudinalMeters: d, longitudinalMeters: d), animated: animated)
        } else {
            m.setCenter(c, animated: animated)
        }
    }

    func setRegion(_ r: MKCoordinateRegion, animated: Bool = true) { mapView?.setRegion(r, animated: animated) }

    func resetNorth() {
        guard let m = mapView else { return }
        let cam = m.camera.copy() as! MKMapCamera
        cam.heading = 0
        m.setCamera(cam, animated: true)
    }

    /// Fixe la largeur au sol (m) couverte par `points` points écran.
    func setGroundWidth(_ meters: Double, overPoints points: CGFloat) {
        guard let m = mapView, m.bounds.width > 0 else { return }
        let across = meters * Double(m.bounds.width / points)
        let r = MKCoordinateRegion(center: m.centerCoordinate, latitudinalMeters: across * Double(m.bounds.height / m.bounds.width), longitudinalMeters: across)
        m.setRegion(r, animated: true)
    }

    func region(of rect: CGRect) -> MKCoordinateRegion? {
        guard let m = mapView else { return nil }
        return m.convert(rect, toRegionFrom: m)
    }

    func coordinate(at p: CGPoint) -> CLLocationCoordinate2D? {
        guard let m = mapView else { return nil }
        return m.convert(p, toCoordinateFrom: m)
    }
}

struct TopoMapView: UIViewRepresentable {
    let controller: MapController
    var layers: [LayerSetting]
    var showGrid: Bool
    var waypoints: [Waypoint] = []
    var shapes: [MapShape] = []
    var initialCenter = CLLocationCoordinate2D(latitude: 48.07734, longitude: 7.3582)
    var initialMeters: Double = 700
    var showsUser = true
    var interactive = true
    var onLongPress: ((CLLocationCoordinate2D) -> Void)?
    var onSelectWaypoint: ((Waypoint) -> Void)?
    /// Toucher simple sur la carte (mode « marquer »). nil = ignoré.
    var onTap: ((CLLocationCoordinate2D) -> Void)?

    func makeCoordinator() -> Coordinator { Coordinator(self) }

    func makeUIView(context: Context) -> MKMapView {
        let map = MKMapView()
        map.delegate = context.coordinator
        let cfg = MKStandardMapConfiguration(emphasisStyle: .muted)
        cfg.pointOfInterestFilter = .excludingAll
        map.preferredConfiguration = cfg
        map.overrideUserInterfaceStyle = Theme.night ? .dark : .light
        if Theme.night { map.backgroundColor = .black }
        map.showsCompass = false
        map.showsScale = false
        map.showsUserLocation = showsUser
        map.isRotateEnabled = interactive
        map.isScrollEnabled = interactive
        map.isZoomEnabled = interactive
        map.isPitchEnabled = false
        // Navigation libre sur toute la France métropolitaine (Corse comprise) :
        // glisser gauche/droite = est/ouest, haut/bas = nord/sud, sans pouvoir s'égarer hors du pays.
        map.setCameraBoundary(MKMapView.CameraBoundary(coordinateRegion: FranceBounds.region), animated: false)
        map.setCameraZoomRange(MKMapView.CameraZoomRange(minCenterCoordinateDistance: 60,
                                                         maxCenterCoordinateDistance: 2_600_000), animated: false)
        map.setRegion(MKCoordinateRegion(center: initialCenter, latitudinalMeters: initialMeters * 2, longitudinalMeters: initialMeters), animated: false)
        map.register(MKAnnotationView.self, forAnnotationViewWithReuseIdentifier: "img")
        if interactive {
            let lp = UILongPressGestureRecognizer(target: context.coordinator, action: #selector(Coordinator.longPress(_:)))
            lp.minimumPressDuration = 0.45
            map.addGestureRecognizer(lp)

            // Toucher simple : attend l'échec du double-tap (zoom) pour ne pas le confondre.
            let tap = UITapGestureRecognizer(target: context.coordinator, action: #selector(Coordinator.tap(_:)))
            func doubleTaps(_ v: UIView) -> [UITapGestureRecognizer] {
                (v.gestureRecognizers ?? []).compactMap { $0 as? UITapGestureRecognizer }.filter { $0.numberOfTapsRequired == 2 }
                    + v.subviews.flatMap(doubleTaps)
            }
            doubleTaps(map).forEach { tap.require(toFail: $0) }
            map.addGestureRecognizer(tap)
        }
        controller.mapView = map
        context.coordinator.sync(map)
        return map
    }

    func updateUIView(_ map: MKMapView, context: Context) {
        context.coordinator.parent = self
        if controller.mapView !== map { controller.mapView = map }
        context.coordinator.sync(map)
    }

    // MARK: - Coordinator

    final class Coordinator: NSObject, MKMapViewDelegate {
        var parent: TopoMapView
        private var tileOverlays: [IGNLayer: IGNTileOverlay] = [:]
        private var activeOrder: [IGNLayer] = []
        private var gridOverlay: MGRSGridOverlay?
        private var shapeSignature: [MapShape] = []
        private var shapeOverlays: [MKOverlay] = []
        private var shapeAnnotations: [MKAnnotation] = []
        private var waypointSignature: [Waypoint] = []

        init(_ p: TopoMapView) { parent = p }

        func sync(_ map: MKMapView) {
            syncTiles(map)
            syncGrid(map)
            syncShapes(map)
            syncWaypoints(map)
        }

        private func syncTiles(_ map: MKMapView) {
            // ordre de dessin : du bas vers le haut
            let wanted = parent.layers.reversed().filter { $0.on && $0.opacity > 0 }.map(\.layer)
            if wanted != activeOrder {
                map.removeOverlays(Array(tileOverlays.values))
                tileOverlays.removeAll()
                for l in wanted {
                    let o = IGNTileOverlay(layer: l)
                    tileOverlays[l] = o
                    map.addOverlay(o, level: .aboveLabels)
                }
                activeOrder = wanted
                // la grille et les formes restent au-dessus
                if let g = gridOverlay { map.removeOverlay(g); map.addOverlay(g, level: .aboveLabels) }
                if !shapeOverlays.isEmpty { map.removeOverlays(shapeOverlays); map.addOverlays(shapeOverlays, level: .aboveLabels) }
            }
            for s in parent.layers {
                if let o = tileOverlays[s.layer], let r = map.renderer(for: o) as? MKTileOverlayRenderer, abs(r.alpha - s.opacity) > 0.001 {
                    r.alpha = s.opacity
                    r.setNeedsDisplay()
                }
            }
        }

        private func syncGrid(_ map: MKMapView) {
            if parent.showGrid, gridOverlay == nil {
                let g = MGRSGridOverlay()
                gridOverlay = g
                map.addOverlay(g, level: .aboveLabels)
                if !shapeOverlays.isEmpty { map.removeOverlays(shapeOverlays); map.addOverlays(shapeOverlays, level: .aboveLabels) }
            } else if !parent.showGrid, let g = gridOverlay {
                map.removeOverlay(g)
                gridOverlay = nil
            }
            // hors du cycle de mise à jour SwiftUI
            DispatchQueue.main.async { [weak self, weak map] in
                guard let self, let map else { return }
                self.updateLabels(map)
            }
        }

        private func syncShapes(_ map: MKMapView) {
            guard parent.shapes != shapeSignature else { return }
            shapeSignature = parent.shapes
            map.removeOverlays(shapeOverlays)
            map.removeAnnotations(shapeAnnotations)
            shapeOverlays = []
            shapeAnnotations = []
            for s in parent.shapes {
                switch s {
                case let .line(pts, dashed):
                    let c = pts.map(\.cl)
                    let halo = StyledPolyline(coordinates: c, count: c.count); halo.style = .halo
                    let line = StyledPolyline(coordinates: c, count: c.count); line.style = dashed ? .dashed : .solid
                    shapeOverlays += [halo, line]
                case let .polygon(pts):
                    let c = pts.map(\.cl)
                    shapeOverlays.append(MKPolygon(coordinates: c, count: c.count))
                case let .dot(p):
                    let a = ImageAnnotation(coordinate: p.cl, image: MarkerImages.dot()); shapeAnnotations.append(a)
                case let .label(p, text):
                    let a = ImageAnnotation(coordinate: p.cl, image: MarkerImages.badge(text)); shapeAnnotations.append(a)
                }
            }
            map.addOverlays(shapeOverlays, level: .aboveLabels)
            map.addAnnotations(shapeAnnotations)
        }

        private func syncWaypoints(_ map: MKMapView) {
            guard parent.waypoints != waypointSignature else { return }
            waypointSignature = parent.waypoints
            map.removeAnnotations(map.annotations.filter { $0 is WaypointAnnotation })
            map.addAnnotations(parent.waypoints.map(WaypointAnnotation.init))
        }

        private func updateLabels(_ map: MKMapView) {
            let labels = parent.showGrid ? GridLabels.compute(for: map, topInset: parent.controller.labelTopInset) : []
            if labels != parent.controller.gridLabels { parent.controller.gridLabels = labels }
        }

        @objc func longPress(_ g: UILongPressGestureRecognizer) {
            guard g.state == .began, let map = g.view as? MKMapView else { return }
            let c = map.convert(g.location(in: map), toCoordinateFrom: map)
            UIImpactFeedbackGenerator(style: .medium).impactOccurred()
            parent.onLongPress?(c)
        }

        @objc func tap(_ g: UITapGestureRecognizer) {
            guard let onTap = parent.onTap, let map = g.view as? MKMapView else { return }
            let p = g.location(in: map)
            // un toucher sur un marqueur existant ouvre sa fiche, il ne pose pas de nouveau point
            var v = map.hitTest(p, with: nil)
            while let cur = v { if cur is MKAnnotationView { return }; v = cur.superview }
            UIImpactFeedbackGenerator(style: .light).impactOccurred()
            onTap(map.convert(p, toCoordinateFrom: map))
        }

        // MARK: Delegate

        func mapViewDidChangeVisibleRegion(_ map: MKMapView) {
            let ctl = parent.controller
            ctl.center = map.centerCoordinate
            if map.bounds.width > 0 {
                ctl.metersPerPoint = map.region.span.longitudeDelta * 111_320 * cos(map.centerCoordinate.latitude * .pi / 180) / Double(map.bounds.width)
            }
            ctl.cameraHeading = map.camera.heading
            updateLabels(map)
        }

        func mapView(_ map: MKMapView, rendererFor overlay: MKOverlay) -> MKOverlayRenderer {
            if let t = overlay as? IGNTileOverlay {
                let r = BlendTileRenderer(tileOverlay: t)
                // en mode nuit les tuiles sont en négatif : le « produit » noircirait tout
                r.blend = t.layer.multiply && !Theme.night ? .multiply : .normal
                r.alpha = parent.layers.first { $0.layer == t.layer }?.opacity ?? 1
                return r
            }
            if overlay is MGRSGridOverlay { return MGRSGridRenderer(overlay: overlay) }
            if let p = overlay as? StyledPolyline {
                let r = MKPolylineRenderer(polyline: p)
                r.lineCap = .round
                r.lineJoin = .round
                switch p.style {
                case .halo: r.strokeColor = Theme.uiBg.withAlphaComponent(0.4); r.lineWidth = 6
                case .solid: r.strokeColor = Theme.uiAccent; r.lineWidth = 3
                case .dashed: r.strokeColor = Theme.uiAccent; r.lineWidth = 2.5; r.lineDashPattern = [7, 5]
                }
                return r
            }
            if let p = overlay as? MKPolygon {
                let r = MKPolygonRenderer(polygon: p)
                r.fillColor = Theme.uiAccent.withAlphaComponent(0.28)
                r.strokeColor = Theme.uiAccent
                r.lineWidth = 2.5
                r.lineJoin = .round
                return r
            }
            return MKOverlayRenderer(overlay: overlay)
        }

        func mapView(_ map: MKMapView, viewFor annotation: MKAnnotation) -> MKAnnotationView? {
            if annotation is MKUserLocation { return nil }
            let v = map.dequeueReusableAnnotationView(withIdentifier: "img", for: annotation)
            v.annotation = annotation
            v.canShowCallout = false
            if let a = annotation as? ImageAnnotation {
                v.image = a.image
                v.centerOffset = .zero
                v.isEnabled = false
                v.displayPriority = .required
            } else if let w = annotation as? WaypointAnnotation {
                let (img, anchor) = MarkerImages.waypoint(w.waypoint)
                v.image = img
                v.centerOffset = CGPoint(x: img.size.width / 2 - anchor.x, y: img.size.height / 2 - anchor.y)
                v.isEnabled = true
                v.displayPriority = .defaultHigh
                v.accessibilityLabel = w.waypoint.name
            }
            return v
        }

        func mapView(_ map: MKMapView, didSelect annotation: MKAnnotation) {
            if let w = annotation as? WaypointAnnotation { parent.onSelectWaypoint?(w.waypoint) }
            map.deselectAnnotation(annotation, animated: false)
        }
    }
}

// MARK: - Annotations & styles

final class StyledPolyline: MKPolyline {
    enum Style { case halo, solid, dashed }
    var style: Style = .solid
}

final class ImageAnnotation: NSObject, MKAnnotation {
    let coordinate: CLLocationCoordinate2D
    let image: UIImage
    init(coordinate: CLLocationCoordinate2D, image: UIImage) { self.coordinate = coordinate; self.image = image }
}

final class WaypointAnnotation: NSObject, MKAnnotation {
    let waypoint: Waypoint
    var coordinate: CLLocationCoordinate2D { waypoint.position.cl }
    var title: String? { waypoint.name }
    init(_ w: Waypoint) { waypoint = w }
}

enum MarkerImages {
    /// Point ambre avec halo (cible de mesure).
    static func dot() -> UIImage {
        UIGraphicsImageRenderer(size: CGSize(width: 28, height: 28)).image { ctx in
            let c = ctx.cgContext
            c.setFillColor(Theme.uiAccent.withAlphaComponent(0.25).cgColor)
            c.fillEllipse(in: CGRect(x: 0, y: 0, width: 28, height: 28))
            c.setFillColor(Theme.uiAccent.cgColor)
            c.setStrokeColor(Theme.uiBg.cgColor)
            c.setLineWidth(2.5)
            let r = CGRect(x: 7, y: 7, width: 14, height: 14)
            c.fillEllipse(in: r); c.strokeEllipse(in: r)
        }
    }

    /// Étiquette sombre à bord ambre (« 249 m · 325° · 5772 mil »).
    static func badge(_ text: String) -> UIImage {
        let font = AppFont.uiMono(11)
        let attrs: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: Theme.uiText]
        let size = (text as NSString).size(withAttributes: attrs)
        let box = CGSize(width: ceil(size.width) + 16, height: ceil(size.height) + 8)
        return UIGraphicsImageRenderer(size: box).image { _ in
            let p = UIBezierPath(roundedRect: CGRect(origin: .zero, size: box).insetBy(dx: 0.5, dy: 0.5), cornerRadius: 8)
            Theme.uiBg.setFill(); p.fill()
            Theme.uiAccent.setStroke(); p.lineWidth = 1; p.stroke()
            (text as NSString).draw(at: CGPoint(x: 8, y: 4), withAttributes: attrs)
        }
    }

    /// Repère carré 22 pt avec pictogramme + nom à droite. Renvoie l'image et le point d'ancrage.
    static func waypoint(_ w: Waypoint) -> (UIImage, CGPoint) {
        let font = AppFont.uiCondensed(12)
        let attrs: [NSAttributedString.Key: Any] = [.font: font, .foregroundColor: Theme.uiText]
        let name = w.name.count > 26 ? String(w.name.prefix(25)) + "…" : w.name
        let ts = (name as NSString).size(withAttributes: attrs)
        let labelW = ceil(ts.width) + 12
        let size = CGSize(width: 22 + 4 + labelW, height: 22)
        let img = UIGraphicsImageRenderer(size: size).image { _ in
            let sq = UIBezierPath(roundedRect: CGRect(x: 1, y: 1, width: 20, height: 20), cornerRadius: 4)
            Theme.uiBg.setFill(); sq.fill()
            Theme.uiAccent.setStroke(); sq.lineWidth = 2; sq.stroke()
            let cfg = UIImage.SymbolConfiguration(pointSize: 10, weight: .bold)
            if let sym = UIImage(systemName: w.kind.symbol, withConfiguration: cfg)?.withTintColor(Theme.uiAccent, renderingMode: .alwaysOriginal) {
                sym.draw(in: CGRect(x: 11 - sym.size.width / 2, y: 11 - sym.size.height / 2, width: sym.size.width, height: sym.size.height))
            }
            let lr = CGRect(x: 26, y: 1, width: labelW, height: 20)
            let lp = UIBezierPath(roundedRect: lr, cornerRadius: 4)
            Theme.uiBg.withAlphaComponent(0.9).setFill(); lp.fill()
            (name as NSString).draw(at: CGPoint(x: 32, y: 11 - ts.height / 2), withAttributes: attrs)
        }
        return (img, CGPoint(x: 11, y: 11))
    }
}

// MARK: - Étiquettes de carroyage (SwiftUI)

struct GridLabelsLayer: View {
    let labels: [GridLabel]
    var body: some View {
        ZStack(alignment: .topLeading) {
            ForEach(labels) { l in
                Text(l.text)
                    .font(AppFont.mono(8.5))
                    .foregroundStyle(.white)
                    .padding(.horizontal, 3)
                    .frame(minWidth: 30, minHeight: 12)
                    .background(Theme.gridBlue, in: RoundedRectangle(cornerRadius: 2))
                    .position(x: l.edge == .top ? l.position.x + 18 : l.position.x + 15,
                              y: l.edge == .top ? l.position.y + 6 : l.position.y - 8)
            }
        }
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

/// Barre d'échelle alternée noir/blanc.
struct ScaleBar: View {
    let metersPerPoint: Double
    let denominator: Int
    var gridStep: Double?

    private var spec: (meters: Double, width: CGFloat) {
        let target = 125 * metersPerPoint
        let mag = pow(10, floor(log10(max(target, 1))))
        let nice = [1.0, 2, 5, 10].map { $0 * mag }.last { $0 <= target } ?? mag
        return (nice, CGFloat(nice / metersPerPoint))
    }

    var body: some View {
        let s = spec
        VStack(alignment: .leading, spacing: 4) {
            HStack(spacing: 0) {
                Rectangle().fill(Theme.text).frame(width: s.width / 2, height: 6)
                Rectangle().fill(Theme.bg).frame(width: s.width / 2, height: 6).overlay(Rectangle().stroke(Theme.text, lineWidth: 1))
            }
            HStack {
                Text("0"); Spacer(); Text(Fmt.distance(s.meters / 2).replacingOccurrences(of: " m", with: "")); Spacer(); Text(Fmt.distance(s.meters))
            }
            .font(AppFont.mono(10))
            .foregroundStyle(Theme.textSecondary)
            .frame(width: s.width)
            Text(Fmt.scale(denominator) + (gridStep.map { " · grille \(Fmt.distance($0))" } ?? ""))
                .font(AppFont.mono(11))
                .foregroundStyle(Theme.accent)
                .fixedSize()
        }
        .padding(.horizontal, 10).padding(.vertical, 8)
        .panel(radius: 10)
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("Échelle \(Fmt.scale(denominator))")
    }
}
