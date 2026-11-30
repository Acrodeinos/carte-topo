import MapKit
import UIKit

/// Carroyage UTM/MGRS dessiné par MapKit (lignes uniquement ; les étiquettes sont posées
/// en marge de l'écran par `GridLabels`).
final class MGRSGridOverlay: NSObject, MKOverlay {
    var coordinate: CLLocationCoordinate2D { CLLocationCoordinate2D(latitude: 46.5, longitude: 2.5) }
    var boundingMapRect: MKMapRect { .world }
}

enum GridStep {
    /// Pas du carroyage (m) pour un nombre de mètres par point écran.
    static func step(metersPerPoint mpp: Double) -> Double? {
        for s in [100.0, 1000, 10_000, 100_000] where s / mpp >= 55 { return s }
        return nil
    }
}

final class MGRSGridRenderer: MKOverlayRenderer {
    var color: UIColor = Theme.uiGrid

    override func draw(_ mapRect: MKMapRect, zoomScale: MKZoomScale, in context: CGContext) {
        let center = mapRect.origin.coordinate
        let mpp = 1 / (Double(zoomScale) * MKMapPointsPerMeterAtLatitude(center.latitude))
        guard let step = GridStep.step(metersPerPoint: mpp) else { return }

        let r = mapRect.insetBy(dx: -mapRect.size.width * 0.05, dy: -mapRect.size.height * 0.05)
        // La France couvre les fuseaux UTM 30, 31 et 32 : chaque fuseau est dessiné
        // dans sa propre bande de longitude, comme sur les cartes militaires.
        let lonW = r.origin.coordinate.longitude, lonE = MKMapPoint(x: r.maxX, y: r.minY).coordinate.longitude
        let z0 = min(max(Int(floor((lonW + 180) / 6)) + 1, 1), 60)
        let z1 = min(max(Int(floor((lonE + 180) / 6)) + 1, 1), 60)
        for zone in z0...z1 {
            let w = MKMapPoint(CLLocationCoordinate2D(latitude: 0, longitude: Double(zone * 6 - 186))).x
            let e = MKMapPoint(CLLocationCoordinate2D(latitude: 0, longitude: Double(zone * 6 - 180))).x
            let strip = MKMapRect(x: max(r.minX, w), y: r.minY, width: min(r.maxX, e) - max(r.minX, w), height: r.height)
            guard strip.width > 0 else { continue }
            context.saveGState()
            context.clip(to: rect(for: strip))
            drawZone(zone, in: strip, step: step, zoomScale: zoomScale, context: context)
            context.restoreGState()
        }
    }

    private func drawZone(_ zone: Int, in r: MKMapRect, step: Double, zoomScale: MKZoomScale, context: CGContext) {
        let corners = [MKMapPoint(x: r.minX, y: r.minY), MKMapPoint(x: r.maxX, y: r.minY),
                       MKMapPoint(x: r.minX, y: r.maxY), MKMapPoint(x: r.maxX, y: r.maxY)].map(\.coordinate)
        let mid = MKMapPoint(x: r.midX, y: r.midY).coordinate
        let north = mid.latitude >= 0
        let utms = corners.map { Geo.toUTM($0, forceZone: zone) }
        let minE = utms.map(\.easting).min()!, maxE = utms.map(\.easting).max()!
        let minN = utms.map(\.northing).min()!, maxN = utms.map(\.northing).max()!

        let path = CGMutablePath()
        let samples = 6
        func pt(_ e: Double, _ n: Double) -> CGPoint {
            point(for: MKMapPoint(Geo.fromUTM(zone: zone, north: north, easting: e, northing: n)))
        }
        var e = (minE / step).rounded(.down) * step
        while e <= maxE {
            path.move(to: pt(e, minN))
            for i in 1...samples { path.addLine(to: pt(e, minN + (maxN - minN) * Double(i) / Double(samples))) }
            e += step
        }
        var n = (minN / step).rounded(.down) * step
        while n <= maxN {
            path.move(to: pt(minE, n))
            for i in 1...samples { path.addLine(to: pt(minE + (maxE - minE) * Double(i) / Double(samples), n)) }
            n += step
        }
        context.addPath(path)
        context.setStrokeColor(color.withAlphaComponent(0.7).cgColor)
        context.setLineWidth(1 / zoomScale)
        context.strokePath()
    }
}

/// Étiquette de carroyage positionnée en marge (haut ou gauche) de la carte.
struct GridLabel: Identifiable, Equatable {
    enum Edge { case top, left }
    let id: String
    let text: String
    let position: CGPoint
    let edge: Edge
}

enum GridLabels {
    static func compute(for map: MKMapView, topInset: CGFloat, leftInset: CGFloat = 4) -> [GridLabel] {
        let b = map.bounds
        guard b.width > 0 else { return [] }
        let centerC = map.centerCoordinate
        let mpp = map.region.span.latitudeDelta * 111_320 / Double(b.height)
        guard let step = GridStep.step(metersPerPoint: mpp) else { return [] }
        let zone = Geo.zone(for: centerC)
        let north = centerC.latitude >= 0
        let corners = [CGPoint(x: 0, y: 0), CGPoint(x: b.width, y: 0), CGPoint(x: 0, y: b.height), CGPoint(x: b.width, y: b.height)]
            .map { Geo.toUTM(map.convert($0, toCoordinateFrom: map), forceZone: zone) }
        let minE = corners.map(\.easting).min()!, maxE = corners.map(\.easting).max()!
        let minN = corners.map(\.northing).min()!, maxN = corners.map(\.northing).max()!

        func text(_ v: Double) -> String {
            let inSquare = v.truncatingRemainder(dividingBy: 100_000)
            switch step {
            case 100: return String(format: "%04ld", Int(inSquare / 10))
            case 1000: return String(format: "%02ld", Int(inSquare / 1000))
            default: return String(format: "%03ld", Int(v / 1000))
            }
        }

        // n'étiqueter que les lignes du fuseau courant (pas celles d'un fuseau voisin)
        let zoneW = Double(zone * 6 - 186), zoneE = Double(zone * 6 - 180)
        func inZone(_ p: CGPoint) -> Bool {
            let lon = map.convert(p, toCoordinateFrom: map).longitude
            return lon >= zoneW && lon < zoneE
        }

        var out: [GridLabel] = []
        // Eastings : intersection avec la ligne y = topInset
        let topY = topInset
        var e = (minE / step).rounded(.up) * step
        while e <= maxE {
            // recherche du point de la ligne e = cte au niveau topY par dichotomie sur le nord
            var lo = minN, hi = maxN
            for _ in 0..<24 {
                let m = (lo + hi) / 2
                let p = map.convert(Geo.fromUTM(zone: zone, north: north, easting: e, northing: m), toPointTo: map)
                if p.y > topY { lo = m } else { hi = m }
            }
            let p = map.convert(Geo.fromUTM(zone: zone, north: north, easting: e, northing: (lo + hi) / 2), toPointTo: map)
            if p.x > 40 && p.x < b.width - 20 && inZone(p) { out.append(GridLabel(id: "e\(Int(e))", text: text(e), position: CGPoint(x: p.x, y: topY), edge: .top)) }
            e += step
        }
        var n = (minN / step).rounded(.up) * step
        while n <= maxN {
            var lo = minE, hi = maxE
            for _ in 0..<24 {
                let m = (lo + hi) / 2
                let p = map.convert(Geo.fromUTM(zone: zone, north: north, easting: m, northing: n), toPointTo: map)
                if p.x < leftInset { lo = m } else { hi = m }
            }
            let p = map.convert(Geo.fromUTM(zone: zone, north: north, easting: (lo + hi) / 2, northing: n), toPointTo: map)
            if p.y > topY + 20 && p.y < b.height - 40 && inZone(p) { out.append(GridLabel(id: "n\(Int(n))", text: text(n), position: CGPoint(x: leftInset, y: p.y), edge: .left)) }
            n += step
        }
        return out
    }
}
