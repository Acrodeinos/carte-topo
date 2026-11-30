import Foundation
import MapKit
import SQLite3
import UIKit

/// Emprise géographique d'un export.
struct ExportArea {
    var north: Double, south: Double, east: Double, west: Double

    init(region r: MKCoordinateRegion) {
        north = r.center.latitude + r.span.latitudeDelta / 2
        south = r.center.latitude - r.span.latitudeDelta / 2
        east = r.center.longitude + r.span.longitudeDelta / 2
        west = r.center.longitude - r.span.longitudeDelta / 2
    }

    var center: CLLocationCoordinate2D { .init(latitude: (north + south) / 2, longitude: (east + west) / 2) }
    var nw: CLLocationCoordinate2D { .init(latitude: north, longitude: west) }
    var se: CLLocationCoordinate2D { .init(latitude: south, longitude: east) }
    /// Largeur au sol (m) le long du parallèle central.
    var groundWidth: Double { Geo.distance(.init(latitude: center.latitude, longitude: west), .init(latitude: center.latitude, longitude: east)) }
    func contains(_ c: CLLocationCoordinate2D) -> Bool { c.latitude <= north && c.latitude >= south && c.longitude >= west && c.longitude <= east }
}

enum ExportError: LocalizedError {
    case tooLarge(Int), sqlite(String), empty
    var errorDescription: String? {
        switch self {
        case .tooLarge(let n): return "Zone trop grande (\(n) tuiles). Réduisez la zone ou l’échelle."
        case .sqlite(let m): return "Écriture MBTiles impossible : \(m)"
        case .empty: return "Aucune donnée à exporter."
        }
    }
}

// MARK: - Assemblage raster

/// Image de carte assemblée (Web Mercator) avec de quoi reprojeter des coordonnées dessus.
struct ComposedMap {
    let image: UIImage
    let z: Int
    let origin: CGPoint   // pixel monde (coin NO)

    func pixel(_ c: CLLocationCoordinate2D) -> CGPoint {
        let w = TileMath.worldPixel(c, z: z)
        return CGPoint(x: w.x - origin.x, y: w.y - origin.y)
    }

    func coordinate(atPixel p: CGPoint) -> CLLocationCoordinate2D {
        let n = 256 * Double(1 << z)
        let x = Double(p.x + origin.x), y = Double(p.y + origin.y)
        let lon = x / n * 360 - 180
        let lat = atan(sinh(.pi * (1 - 2 * y / n))) * 180 / .pi
        return .init(latitude: lat, longitude: lon)
    }
}

enum MapComposer {
    /// `layers` du haut vers le bas, comme dans l'état de l'application.
    static func render(area: ExportArea, maxPixels: CGFloat, layers: [LayerSetting], gridStep: Double?, waypoints: [Waypoint]) async throws -> ComposedMap {
        let active = layers.reversed().filter { $0.on && $0.opacity > 0 }
        guard !active.isEmpty else { throw ExportError.empty }
        var z = 19
        var a = TileMath.worldPixel(area.nw, z: z), b = TileMath.worldPixel(area.se, z: z)
        while max(b.x - a.x, b.y - a.y) > maxPixels && z > 3 {
            z -= 1
            a = TileMath.worldPixel(area.nw, z: z); b = TileMath.worldPixel(area.se, z: z)
        }
        let size = CGSize(width: (b.x - a.x).rounded(), height: (b.y - a.y).rounded())
        let t0 = TileMath.tileXY(area.nw, z: z), t1 = TileMath.tileXY(area.se, z: z)

        // Téléchargement (ou lecture du cache) de toutes les tuiles nécessaires
        var images: [TileKey: UIImage] = [:]
        try await withThrowingTaskGroup(of: (TileKey, UIImage?).self) { g in
            for s in active { for x in t0.x...t1.x { for y in t0.y...t1.y {
                let k = TileKey(layer: s.layer, z: z, x: x, y: y)
                g.addTask { (k, try? await TileStore.shared.image(s.layer, z: z, x: x, y: y)) }
            } } }
            for try await (k, img) in g { if let img { images[k] = img } }
        }

        let map = ComposedMap(image: UIImage(), z: z, origin: a)
        let fmt = UIGraphicsImageRendererFormat()
        fmt.scale = 1
        fmt.opaque = true
        let image = UIGraphicsImageRenderer(size: size, format: fmt).image { ctx in
            let c = ctx.cgContext
            UIColor(hex: 0xF1EAD6).setFill()
            c.fill(CGRect(origin: .zero, size: size))
            for s in active {
                c.saveGState()
                c.setAlpha(s.opacity)
                c.setBlendMode(s.layer.multiply ? .multiply : .normal)
                for x in t0.x...t1.x { for y in t0.y...t1.y {
                    if let img = images[TileKey(layer: s.layer, z: z, x: x, y: y)] {
                        img.draw(in: CGRect(x: CGFloat(x * 256) - a.x, y: CGFloat(y * 256) - a.y, width: 256, height: 256))
                    }
                } }
                c.restoreGState()
            }
            if let step = gridStep { drawGrid(c, map: map, area: area, step: step, size: size) }
            for w in waypoints where area.contains(w.position.cl) {
                let (img, anchor) = MarkerImages.waypoint(w)
                let p = map.pixel(w.position.cl)
                img.draw(at: CGPoint(x: p.x - anchor.x, y: p.y - anchor.y))
            }
        }
        return ComposedMap(image: image, z: z, origin: a)
    }

    static func gridLines(area: ExportArea, step: Double) -> (zone: Int, eastings: [Double], northings: [Double]) {
        let zone = Geo.zone(for: area.center)
        let cs = [area.nw, area.se, .init(latitude: area.north, longitude: area.east), .init(latitude: area.south, longitude: area.west)]
            .map { Geo.toUTM($0, forceZone: zone) }
        let e0 = (cs.map(\.easting).min()! / step).rounded(.up) * step, e1 = cs.map(\.easting).max()!
        let n0 = (cs.map(\.northing).min()! / step).rounded(.up) * step, n1 = cs.map(\.northing).max()!
        return (zone, Array(stride(from: e0, through: e1, by: step)), Array(stride(from: n0, through: n1, by: step)))
    }

    private static func drawGrid(_ c: CGContext, map: ComposedMap, area: ExportArea, step: Double, size: CGSize) {
        let g = gridLines(area: area, step: step)
        let north = area.center.latitude >= 0
        let cs = [area.nw, area.se].map { Geo.toUTM($0, forceZone: g.zone) }
        let nMin = min(cs[0].northing, cs[1].northing) - step, nMax = max(cs[0].northing, cs[1].northing) + step
        let eMin = min(cs[0].easting, cs[1].easting) - step, eMax = max(cs[0].easting, cs[1].easting) + step
        let path = CGMutablePath()
        for e in g.eastings {
            path.move(to: map.pixel(Geo.fromUTM(zone: g.zone, north: north, easting: e, northing: nMin)))
            for i in 1...8 { path.addLine(to: map.pixel(Geo.fromUTM(zone: g.zone, north: north, easting: e, northing: nMin + (nMax - nMin) * Double(i) / 8))) }
        }
        for n in g.northings {
            path.move(to: map.pixel(Geo.fromUTM(zone: g.zone, north: north, easting: eMin, northing: n)))
            for i in 1...8 { path.addLine(to: map.pixel(Geo.fromUTM(zone: g.zone, north: north, easting: eMin + (eMax - eMin) * Double(i) / 8, northing: n))) }
        }
        c.saveGState()
        c.addPath(path)
        c.setStrokeColor(Theme.uiGrid.withAlphaComponent(0.75).cgColor)
        c.setLineWidth(max(1, size.width / 1600))
        c.strokePath()
        c.restoreGState()
    }

    static func gridStep(forGroundWidth w: Double) -> Double {
        for s in [100.0, 1000, 10_000] where w / s <= 30 { return s }
        return 100_000
    }

    static func label(_ v: Double, step: Double) -> String {
        let inSquare = v.truncatingRemainder(dividingBy: 100_000)
        return step < 1000 ? String(format: "%04ld", Int(inSquare / 10)) : String(format: "%02ld", Int(inSquare / 1000))
    }
}

// MARK: - PDF d'impression

enum PaperFormat: String, CaseIterable, Identifiable {
    case a4 = "A4", a3 = "A3", a2 = "A2", a1 = "A1"
    var id: String { rawValue }
    /// Portrait, en mm.
    var size: (w: Double, h: Double) {
        switch self {
        case .a4: return (210, 297)
        case .a3: return (297, 420)
        case .a2: return (420, 594)
        case .a1: return (594, 841)
        }
    }
    static let margin = 10.0     // mm
    static let legend = 28.0     // mm sous la carte
    /// Zone carte imprimée, en mm.
    var mapSize: (w: Double, h: Double) { (size.w - 2 * Self.margin, size.h - Self.margin - Self.legend) }
}

struct PrintOptions {
    var grid = true
    var legend = true
    var waypoints = false
    var highRes = false
}

enum PDFExporter {
    static let mm: CGFloat = 72 / 25.4

    static func make(area: ExportArea, format: PaperFormat, layers: [LayerSetting], options: PrintOptions, waypoints: [Waypoint]) async throws -> URL {
        let step = MapComposer.gridStep(forGroundWidth: area.groundWidth)
        let dpi: Double = options.highRes ? 300 : 200
        let maxPx = CGFloat(min(options.highRes ? 7000 : 4600, format.mapSize.w / 25.4 * dpi * 1.42))
        let composed = try await MapComposer.render(area: area, maxPixels: maxPx, layers: layers,
                                                    gridStep: options.grid ? step : nil,
                                                    waypoints: options.waypoints ? waypoints : [])
        let page = CGRect(x: 0, y: 0, width: format.size.w * mm, height: format.size.h * mm)
        let mapRect = CGRect(x: PaperFormat.margin * mm, y: PaperFormat.margin * mm,
                             width: format.mapSize.w * mm, height: format.mapSize.h * mm)
        let url = FileManager.default.temporaryDirectory.appendingPathComponent("Carte-\(format.rawValue)-\(stamp()).pdf")
        let realScale = area.groundWidth / (format.mapSize.w / 1000)
        let meta: [String: Any] = [kCGPDFContextTitle as String: "Carte topographique \(format.rawValue)",
                                   kCGPDFContextCreator as String: "Carte Topo iOS"]
        let fmt = UIGraphicsPDFRendererFormat()
        fmt.documentInfo = meta
        try UIGraphicsPDFRenderer(bounds: page, format: fmt).writePDF(to: url) { ctx in
            ctx.beginPage()
            let c = ctx.cgContext
            composed.image.draw(in: mapRect)
            c.setStrokeColor(UIColor.black.cgColor); c.setLineWidth(0.8); c.stroke(mapRect)
            if options.grid { drawMarginLabels(area: area, step: step, composed: composed, mapRect: mapRect) }
            if options.legend { drawLegend(area: area, format: format, scale: realScale, step: options.grid ? step : nil, page: page, mapRect: mapRect) }
            let attr = "© IGN — Plan IGN v2, LiDAR HD, Parcellaire Express · Géoplateforme"
            (attr as NSString).draw(at: CGPoint(x: mapRect.minX, y: page.height - 5 * mm),
                                    withAttributes: [.font: AppFont.uiMono(6), .foregroundColor: UIColor.darkGray])
        }
        return url
    }

    private static func drawMarginLabels(area: ExportArea, step: Double, composed: ComposedMap, mapRect: CGRect) {
        let g = MapComposer.gridLines(area: area, step: step)
        let north = area.center.latitude >= 0
        let sx = mapRect.width / composed.image.size.width, sy = mapRect.height / composed.image.size.height
        let attrs: [NSAttributedString.Key: Any] = [.font: AppFont.uiMono(6.5), .foregroundColor: UIColor(hex: 0x1F4E7A)]
        let topN = Geo.toUTM(area.nw, forceZone: g.zone).northing
        for e in g.eastings {
            let p = composed.pixel(Geo.fromUTM(zone: g.zone, north: north, easting: e, northing: topN))
            let x = mapRect.minX + p.x * sx
            guard x > mapRect.minX + 6, x < mapRect.maxX - 6 else { continue }
            let t = MapComposer.label(e, step: step) as NSString
            let s = t.size(withAttributes: attrs)
            t.draw(at: CGPoint(x: x - s.width / 2, y: mapRect.minY - s.height - 1), withAttributes: attrs)
        }
        let leftE = Geo.toUTM(area.nw, forceZone: g.zone).easting
        for n in g.northings {
            let p = composed.pixel(Geo.fromUTM(zone: g.zone, north: north, easting: leftE, northing: n))
            let y = mapRect.minY + p.y * sy
            guard y > mapRect.minY + 6, y < mapRect.maxY - 6 else { continue }
            let t = MapComposer.label(n, step: step) as NSString
            let s = t.size(withAttributes: attrs)
            UIGraphicsGetCurrentContext()?.saveGState()
            let ctx = UIGraphicsGetCurrentContext()!
            ctx.translateBy(x: mapRect.minX - 2, y: y + s.width / 2)
            ctx.rotate(by: -.pi / 2)
            t.draw(at: CGPoint(x: 0, y: -s.height), withAttributes: attrs)
            ctx.restoreGState()
        }
    }

    private static func drawLegend(area: ExportArea, format: PaperFormat, scale: Double, step: Double?, page: CGRect, mapRect: CGRect) {
        let top = mapRect.maxY + 4 * mm
        let x0 = mapRect.minX
        let title: [NSAttributedString.Key: Any] = [.font: AppFont.uiCondensed(14), .foregroundColor: UIColor.black]
        let small: [NSAttributedString.Key: Any] = [.font: AppFont.uiMono(7), .foregroundColor: UIColor.darkGray]
        let rounded = (scale / 50).rounded() * 50
        let mgrs = Geo.toMGRS(area.center).formatted(digits: 3)
        ("Carte topographique · \(mgrs)" as NSString).draw(at: CGPoint(x: x0, y: top), withAttributes: title)
        var lines = ["Échelle 1:\(Fmt.grouped(rounded)) · \(format.rawValue) portrait · projection Web Mercator",
                     "Carroyage UTM/MGRS zone \(Geo.zone(for: area.center))\(Geo.band(for: area.center.latitude))" + (step.map { " · maille \(Fmt.distance($0))" } ?? ""),
                     String(format: "Convergence des méridiens au centre : %+.2f° · nord vrai en haut", Geo.gridConvergence(area.center))]
        lines.append("Édité le " + Date().formatted(date: .abbreviated, time: .shortened))
        for (i, l) in lines.enumerated() {
            (l as NSString).draw(at: CGPoint(x: x0, y: top + 20 + CGFloat(i) * 9.5), withAttributes: small)
        }
        // Barre d'échelle
        let metersPerPt = scale / 1000 / Double(mm)   // m au sol par point papier
        let targetM = metersPerPt * 120
        let mag = pow(10, floor(log10(targetM)))
        let niceM = [1.0, 2, 5].map { $0 * mag }.last { $0 <= targetM } ?? mag
        let barW = CGFloat(niceM / metersPerPt)
        let bx = mapRect.maxX - barW - 30, by = top + 24
        let c = UIGraphicsGetCurrentContext()!
        for i in 0..<4 {
            let r = CGRect(x: bx + barW / 4 * CGFloat(i), y: by, width: barW / 4, height: 4)
            (i % 2 == 0 ? UIColor.black : UIColor.white).setFill(); c.fill(r)
        }
        c.setStrokeColor(UIColor.black.cgColor); c.setLineWidth(0.5); c.stroke(CGRect(x: bx, y: by, width: barW, height: 4))
        ("0" as NSString).draw(at: CGPoint(x: bx - 2, y: by + 6), withAttributes: small)
        let endLabel = Fmt.distance(niceM) as NSString
        endLabel.draw(at: CGPoint(x: bx + barW - endLabel.size(withAttributes: small).width / 2, y: by + 6), withAttributes: small)
        // Flèche nord
        let nx = mapRect.maxX - 10, ny = top + 6
        let arrow = UIBezierPath()
        arrow.move(to: CGPoint(x: nx, y: ny)); arrow.addLine(to: CGPoint(x: nx + 5, y: ny + 16)); arrow.addLine(to: CGPoint(x: nx, y: ny + 12))
        arrow.addLine(to: CGPoint(x: nx - 5, y: ny + 16)); arrow.close()
        UIColor.black.setFill(); arrow.fill()
        ("N" as NSString).draw(at: CGPoint(x: nx - 3, y: ny + 17), withAttributes: small)
    }

    static func stamp() -> String {
        let f = DateFormatter(); f.dateFormat = "yyyyMMdd-HHmm"; return f.string(from: Date())
    }
}

// MARK: - GPX / KML / KMZ

enum VectorExporter {
    static func xml(_ s: String) -> String {
        s.replacingOccurrences(of: "&", with: "&amp;").replacingOccurrences(of: "<", with: "&lt;")
            .replacingOccurrences(of: ">", with: "&gt;").replacingOccurrences(of: "\"", with: "&quot;")
    }

    static func gpx(_ wps: [Waypoint]) throws -> URL {
        var s = #"<?xml version="1.0" encoding="UTF-8"?>"# + "\n"
        s += #"<gpx version="1.1" creator="Carte Topo iOS" xmlns="http://www.topografix.com/GPX/1/1">"# + "\n"
        for w in wps {
            s += String(format: #"  <wpt lat="%.7f" lon="%.7f">"#, w.position.lat, w.position.lon)
            if let a = w.altitude { s += String(format: "<ele>%.1f</ele>", a) }
            s += "<name>\(xml(w.name))</name><desc>\(xml(Geo.toMGRS(w.position.cl).formatted()))</desc><sym>\(xml(w.kind.label))</sym></wpt>\n"
        }
        s += "</gpx>\n"
        let url = FileManager.default.temporaryDirectory.appendingPathComponent("points-\(PDFExporter.stamp()).gpx")
        try s.write(to: url, atomically: true, encoding: .utf8)
        return url
    }

    static func placemarks(_ wps: [Waypoint]) -> String {
        wps.map { w in
            """
            <Placemark><name>\(xml(w.name))</name><description>\(xml(w.kind.label + " · " + Geo.toMGRS(w.position.cl).formatted()))</description>\
            <Point><coordinates>\(w.position.lon),\(w.position.lat),\(w.altitude ?? 0)</coordinates></Point></Placemark>
            """
        }.joined(separator: "\n")
    }

    /// KMZ : la carte découpée en GroundOverlays JPEG ≤ 1024 px (compatible Garmin Custom Maps,
    /// ATAK et iTAK), plus les points si demandé.
    static func kmz(_ composed: ComposedMap, name: String, waypoints: [Waypoint], maxTile: CGFloat = 1024) throws -> URL {
        let img = composed.image
        guard let cg = img.cgImage else { throw ExportError.empty }
        let cols = Int(ceil(img.size.width / maxTile)), rows = Int(ceil(img.size.height / maxTile))
        var zip = ZipWriter()
        var overlays = ""
        for r in 0..<rows { for c in 0..<cols {
            let rect = CGRect(x: CGFloat(c) * maxTile, y: CGFloat(r) * maxTile,
                              width: min(maxTile, img.size.width - CGFloat(c) * maxTile),
                              height: min(maxTile, img.size.height - CGFloat(r) * maxTile))
            guard let part = cg.cropping(to: rect), let jpg = UIImage(cgImage: part).jpegData(compressionQuality: 0.85) else { continue }
            let file = "files/carte_\(r)_\(c).jpg"
            zip.add(file, jpg)
            let nw = composed.coordinate(atPixel: rect.origin)
            let se = composed.coordinate(atPixel: CGPoint(x: rect.maxX, y: rect.maxY))
            overlays += """
            <GroundOverlay><name>\(xml(name)) \(r)-\(c)</name><drawOrder>50</drawOrder><Icon><href>\(file)</href></Icon>\
            <LatLonBox><north>\(nw.latitude)</north><south>\(se.latitude)</south><east>\(se.longitude)</east><west>\(nw.longitude)</west></LatLonBox></GroundOverlay>

            """
        } }
        let kml = """
        <?xml version="1.0" encoding="UTF-8"?>
        <kml xmlns="http://www.opengis.net/kml/2.2"><Document><name>\(xml(name))</name>
        \(overlays)\(placemarks(waypoints))
        </Document></kml>
        """
        zip.add("doc.kml", Data(kml.utf8), first: true)
        let url = FileManager.default.temporaryDirectory.appendingPathComponent("\(name.replacingOccurrences(of: " ", with: "-"))-\(PDFExporter.stamp()).kmz")
        try zip.finish().write(to: url)
        return url
    }
}

// MARK: - MBTiles

enum MBTilesExporter {
    static func make(area: ExportArea, maxZoom: Int, layers: [LayerSetting], name: String, progress: @escaping (Double) -> Void) async throws -> URL {
        let active = layers.reversed().filter { $0.on && $0.opacity > 0 }
        guard !active.isEmpty else { throw ExportError.empty }
        let minZoom = max(8, maxZoom - 6)
        var keys: [(z: Int, x: Int, y: Int)] = []
        for z in minZoom...maxZoom {
            let a = TileMath.tileXY(area.nw, z: z), b = TileMath.tileXY(area.se, z: z)
            for x in a.x...b.x { for y in a.y...b.y { keys.append((z, x, y)) } }
        }
        guard keys.count <= 20_000 else { throw ExportError.tooLarge(keys.count) }

        let url = FileManager.default.temporaryDirectory.appendingPathComponent("\(name.replacingOccurrences(of: " ", with: "-"))-\(PDFExporter.stamp()).mbtiles")
        try? FileManager.default.removeItem(at: url)
        var db: OpaquePointer?
        guard sqlite3_open(url.path, &db) == SQLITE_OK else { throw ExportError.sqlite("ouverture") }
        defer { sqlite3_close(db) }
        func exec(_ sql: String) throws {
            if sqlite3_exec(db, sql, nil, nil, nil) != SQLITE_OK { throw ExportError.sqlite(String(cString: sqlite3_errmsg(db))) }
        }
        try exec("CREATE TABLE metadata (name TEXT, value TEXT); CREATE TABLE tiles (zoom_level INTEGER, tile_column INTEGER, tile_row INTEGER, tile_data BLOB); CREATE UNIQUE INDEX tile_index ON tiles (zoom_level, tile_column, tile_row);")
        let meta = [("name", name), ("format", "jpg"), ("type", "baselayer"), ("version", "1.0"),
                    ("description", "Export Carte Topo · " + active.map(\.layer.label).joined(separator: ", ")),
                    ("attribution", "© IGN"), ("minzoom", "\(minZoom)"), ("maxzoom", "\(maxZoom)"),
                    ("bounds", "\(area.west),\(area.south),\(area.east),\(area.north)"),
                    ("center", "\(area.center.longitude),\(area.center.latitude),\(maxZoom - 2)")]
        for (k, v) in meta { try exec("INSERT INTO metadata VALUES ('\(k)', '\(v.replacingOccurrences(of: "'", with: "''"))');") }
        try exec("BEGIN TRANSACTION;")
        var stmt: OpaquePointer?
        sqlite3_prepare_v2(db, "INSERT INTO tiles VALUES (?, ?, ?, ?);", -1, &stmt, nil)
        defer { sqlite3_finalize(stmt) }
        let transient = unsafeBitCast(-1, to: sqlite3_destructor_type.self)

        for (i, k) in keys.enumerated() {
            try Task.checkCancellation()
            guard let data = await compositeTile(z: k.z, x: k.x, y: k.y, layers: active) else { continue }
            sqlite3_reset(stmt)
            sqlite3_bind_int(stmt, 1, Int32(k.z))
            sqlite3_bind_int(stmt, 2, Int32(k.x))
            sqlite3_bind_int(stmt, 3, Int32((1 << k.z) - 1 - k.y))   // schéma TMS
            _ = data.withUnsafeBytes { sqlite3_bind_blob(stmt, 4, $0.baseAddress, Int32(data.count), transient) }
            sqlite3_step(stmt)
            if i % 20 == 0 { progress(Double(i) / Double(keys.count)) }
        }
        try exec("COMMIT;")
        progress(1)
        return url
    }

    private static func compositeTile(z: Int, x: Int, y: Int, layers: [LayerSetting]) async -> Data? {
        var imgs: [(LayerSetting, UIImage)] = []
        for l in layers {
            if let img = try? await TileStore.shared.image(l.layer, z: z, x: x, y: y) { imgs.append((l, img)) }
        }
        guard !imgs.isEmpty else { return nil }
        let fmt = UIGraphicsImageRendererFormat(); fmt.scale = 1; fmt.opaque = true
        let out = UIGraphicsImageRenderer(size: CGSize(width: 256, height: 256), format: fmt).image { ctx in
            UIColor(hex: 0xF1EAD6).setFill(); ctx.fill(CGRect(x: 0, y: 0, width: 256, height: 256))
            for (l, img) in imgs {
                img.draw(in: CGRect(x: 0, y: 0, width: 256, height: 256), blendMode: l.layer.multiply ? .multiply : .normal, alpha: l.opacity)
            }
        }
        return out.jpegData(compressionQuality: 0.82)
    }
}

// MARK: - Zip minimal (entrées non compressées)

struct ZipWriter {
    private var entries: [(name: String, data: Data)] = []

    mutating func add(_ name: String, _ data: Data, first: Bool = false) {
        if first { entries.insert((name, data), at: 0) } else { entries.append((name, data)) }
    }

    func finish() -> Data {
        var out = Data(), central = Data()
        for e in entries {
            let name = Data(e.name.utf8)
            let crc = CRC32.checksum(e.data)
            let offset = UInt32(out.count)
            out.le32(0x04034b50); out.le16(20); out.le16(0x0800); out.le16(0); out.le16(0); out.le16(0x21)
            out.le32(crc); out.le32(UInt32(e.data.count)); out.le32(UInt32(e.data.count))
            out.le16(UInt16(name.count)); out.le16(0); out.append(name); out.append(e.data)

            central.le32(0x02014b50); central.le16(20); central.le16(20); central.le16(0x0800); central.le16(0)
            central.le16(0); central.le16(0x21); central.le32(crc)
            central.le32(UInt32(e.data.count)); central.le32(UInt32(e.data.count))
            central.le16(UInt16(name.count)); central.le16(0); central.le16(0); central.le16(0); central.le16(0)
            central.le32(0); central.le32(offset); central.append(name)
        }
        let cdOffset = UInt32(out.count)
        out.append(central)
        out.le32(0x06054b50); out.le16(0); out.le16(0)
        out.le16(UInt16(entries.count)); out.le16(UInt16(entries.count))
        out.le32(UInt32(central.count)); out.le32(cdOffset); out.le16(0)
        return out
    }
}

private extension Data {
    mutating func le16(_ v: UInt16) { Swift.withUnsafeBytes(of: v.littleEndian) { append(contentsOf: $0) } }
    mutating func le32(_ v: UInt32) { Swift.withUnsafeBytes(of: v.littleEndian) { append(contentsOf: $0) } }
}

enum CRC32 {
    private static let table: [UInt32] = (0..<256).map { i -> UInt32 in
        var c = UInt32(i)
        for _ in 0..<8 { c = (c & 1) != 0 ? 0xEDB88320 ^ (c >> 1) : c >> 1 }
        return c
    }
    static func checksum(_ d: Data) -> UInt32 {
        var c: UInt32 = 0xFFFFFFFF
        d.withUnsafeBytes { buf in for b in buf { c = table[Int((c ^ UInt32(b)) & 0xFF)] ^ (c >> 8) } }
        return c ^ 0xFFFFFFFF
    }
}
