import Charts
import MapKit
import SwiftUI

/// Écran 5 · Analyse terrain LiDAR (profil, ligne de vue, pente, repères).
struct TerrainScreen: View {
    enum Mode: String, CaseIterable { case profile = "Profil", los = "Ligne de vue", slope = "Pente", marks = "Repères" }

    @Environment(AppState.self) private var app
    @Environment(LocationService.self) private var location
    @State private var map = MapController()
    @State private var mode: Mode = .profile
    @State private var pointA: Coord?
    @State private var pointB: Coord?
    @State private var targetName = "cible"
    @State private var profile: [IGNServices.ProfilePoint] = []
    @State private var loading = false
    @State private var failed = false
    @State private var cursor: IGNServices.ProfilePoint?
    @State private var observerHeight = 1.8
    @State private var targetHeight = 0.0

    private var layers: [LayerSetting] {
        var l = [LayerSetting(layer: .lidar, on: true, opacity: 1)]
        if mode == .slope { l.insert(LayerSetting(layer: .slopes, on: true, opacity: 0.55), at: 0) }
        return l
    }

    var body: some View {
        ZStack(alignment: .top) {
            TopoMapView(controller: map, layers: layers, showGrid: false,
                        waypoints: app.waypoints, shapes: shapes,
                        initialMeters: 600,
                        onLongPress: { setPoint($0, name: nil) },
                        onSelectWaypoint: { setPoint($0.position.cl, name: $0.name) })
                .ignoresSafeArea()
                .background(Color(hex: 0x2B2A22))

            VStack(spacing: 8) {
                HStack {
                    Text("ANALYSE TERRAIN").font(AppFont.condensed(18)).tracking(1)
                    Spacer()
                    InfoPill(text: "LiDAR HD · 0,5 m", color: Theme.accent)
                }
                .padding(.leading, 14).padding(.trailing, 6)
                .frame(height: 48)
                .panel(radius: 14)

                SegmentedBar(options: Mode.allCases, selection: $mode, title: \.rawValue,
                             font: AppFont.condensed(13, .semibold), height: 36, fill: .clear)
                    .panel(radius: 12)
            }
            .padding(.horizontal, 12)
            .padding(.top, 8)
            .foregroundStyle(Theme.text)

            Attribution(text: "© IGN · LiDAR HD (MNS) · RGE ALTI")
                .frame(maxWidth: .infinity, alignment: .trailing)
                .padding(.top, 122).padding(.trailing, 6)

            panel
                .frame(maxHeight: .infinity, alignment: .bottom)
                .padding(.bottom, Layout.tabBar)
        }
        .onAppear {
            if pointA == nil, let u = location.location?.coordinate { pointA = u.coord; map.setCenter(u, metersAcross: 700, animated: false) }
        }
        .task(id: [pointA, pointB]) { await loadProfile() }
    }

    // MARK: Carte

    private var shapes: [MapShape] {
        var s: [MapShape] = []
        if let a = pointA, let b = pointB { s.append(.line([a, b], dashed: false)) }
        if let a = pointA { s.append(.dot(a)) }
        if let b = pointB { s.append(.dot(b)) }
        if let c = cursor { s.append(.label(c.coordinate.coord, "\(Int(c.z.rounded())) m")) }
        return s
    }

    private func setPoint(_ c: CLLocationCoordinate2D, name: String?) {
        cursor = nil
        if pointA == nil {
            pointA = c.coord
            return
        }
        pointB = c.coord
        if mode == .marks { mode = .profile }
        if let name { targetName = name } else {
            targetName = "cible"
            Task { if let r = await IGNServices.reverse(c), pointB == c.coord { targetName = r.name } }
        }
    }

    private func loadProfile() async {
        guard let a = pointA?.cl, let b = pointB?.cl else { profile = []; return }
        loading = true; failed = false
        defer { loading = false }
        let d = Geo.distance(a, b)
        let samples = min(200, max(20, Int(d / 5)))
        do { profile = try await IGNServices.profile(from: a, to: b, samples: samples) } catch { profile = []; failed = true }
    }

    // MARK: Panneau

    @ViewBuilder private var panel: some View {
        BottomSheet {
            VStack(spacing: 8) {
                switch mode {
                case .marks: marksList
                default:
                    if pointA == nil || pointB == nil {
                        emptyState
                    } else if loading && profile.isEmpty {
                        ProgressView().tint(Theme.accent).frame(maxWidth: .infinity, minHeight: 150)
                    } else if failed || profile.count < 2 {
                        Text("Profil indisponible (réseau ou hors couverture RGE ALTI).")
                            .font(AppFont.body(14)).foregroundStyle(Theme.muted).frame(minHeight: 150)
                    } else {
                        profileHeader
                        chart.frame(height: 92)
                        switch mode {
                        case .los: losFooter
                        case .slope: slopeFooter
                        default: statsFooter
                        }
                    }
                }
            }
            .padding(.bottom, 12)
        }
        .foregroundStyle(Theme.text)
    }

    private var emptyState: some View {
        VStack(spacing: 6) {
            Image(systemName: "hand.tap").font(.system(size: 22)).foregroundStyle(Theme.accent)
            Text(pointA == nil ? "Appui long : point de départ" : "Appui long sur la carte ou touchez un repère pour choisir la cible")
                .font(AppFont.body(14)).foregroundStyle(Theme.textSecondary).multilineTextAlignment(.center)
            if location.location == nil {
                Text("Sans position GPS, le premier appui fixe le départ.").font(AppFont.mono(10.5)).foregroundStyle(Theme.muted)
            }
        }
        .frame(maxWidth: .infinity, minHeight: 150)
    }

    private var profileHeader: some View {
        HStack(alignment: .firstTextBaseline) {
            Text("Profil → \(targetName)").font(AppFont.condensed(18)).tracking(0.5).lineLimit(1)
            Spacer()
            if let a = pointA?.cl, let b = pointB?.cl {
                Text("\(Fmt.distance(Geo.distance(a, b))) · \(Int(Geo.bearing(a, b).rounded()))°")
                    .font(AppFont.mono(11)).foregroundStyle(Theme.muted)
            }
            Button { pointB = nil; if location.location == nil { pointA = nil }; profile = [] } label: {
                Image(systemName: "arrow.counterclockwise").font(.system(size: 13, weight: .semibold)).foregroundStyle(Theme.muted)
                    .frame(width: 32, height: 32)
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Réinitialiser le profil")
        }
    }

    private var los: (visible: Bool, blockedAt: Double?, sight: [(Double, Double)]) {
        guard let f = profile.first, let l = profile.last else { return (true, nil, []) }
        let zo = f.z + observerHeight, zt = l.z + targetHeight, D = l.distance
        let R = 6_371_000.0, k = 0.13
        var blocked: Double?
        for p in profile.dropFirst().dropLast() {
            let t = p.distance / D
            let sight = zo + (zt - zo) * t
            let drop = p.distance * (D - p.distance) * (1 - k) / (2 * R)
            if p.z + drop > sight + 0.1 { blocked = p.distance; break }
        }
        return (blocked == nil, blocked, [(0, zo), (D, zt)])
    }

    private var chart: some View {
        let zs = profile.map(\.z)
        var lo = zs.min() ?? 0, hi = zs.max() ?? 1
        if mode == .los { lo = min(lo, profile.first!.z + observerHeight); hi = max(hi, profile.first!.z + observerHeight, profile.last!.z + targetHeight) }
        let pad = max(2, (hi - lo) * 0.15)
        let l = los
        return Chart {
            ForEach(profile) { p in
                AreaMark(x: .value("Distance", p.distance), yStart: .value("Bas", lo - pad), yEnd: .value("Altitude", p.z))
                    .foregroundStyle(Theme.accent.opacity(0.18))
                LineMark(x: .value("Distance", p.distance), y: .value("Altitude", p.z))
                    .foregroundStyle(Theme.accent)
                    .lineStyle(StrokeStyle(lineWidth: 2, lineJoin: .round))
            }
            if mode == .los {
                ForEach(Array(l.sight.enumerated()), id: \.offset) { _, s in
                    LineMark(x: .value("Distance", s.0), y: .value("Visée", s.1), series: .value("s", "visée"))
                        .foregroundStyle(l.visible ? Theme.text : Color(hex: 0xD9774B))
                        .lineStyle(StrokeStyle(lineWidth: 1.5, dash: [5, 4]))
                }
                if let b = l.blockedAt {
                    RuleMark(x: .value("Masque", b)).foregroundStyle(Color(hex: 0xD9774B))
                }
            }
            if let c = cursor {
                PointMark(x: .value("Distance", c.distance), y: .value("Altitude", c.z))
                    .symbolSize(40)
                    .foregroundStyle(Theme.bg)
                    .annotation(position: .top) { Text("\(Int(c.z.rounded())) m").font(AppFont.mono(9)).foregroundStyle(Theme.text) }
            }
        }
        .chartYScale(domain: (lo - pad)...(hi + pad))
        .chartXAxis(.hidden)
        .chartYAxis {
            AxisMarks(position: .leading, values: .automatic(desiredCount: 3)) { v in
                AxisGridLine().foregroundStyle(Theme.stroke)
                AxisValueLabel { if let d = v.as(Double.self) { Text("\(Int(d))").font(AppFont.mono(9)).foregroundStyle(Theme.muted) } }
            }
        }
        .chartOverlay { proxy in
            GeometryReader { g in
                Rectangle().fill(.clear).contentShape(Rectangle())
                    .gesture(DragGesture(minimumDistance: 0)
                        .onChanged { v in
                            guard let plot = proxy.plotFrame else { return }
                            let x = v.location.x - g[plot].origin.x
                            if let d: Double = proxy.value(atX: x) {
                                cursor = profile.min(by: { abs($0.distance - d) < abs($1.distance - d) })
                            }
                        }
                        .onEnded { _ in })
            }
        }
        .accessibilityLabel("Profil altimétrique de \(Fmt.altitude(profile.first?.z)) à \(Fmt.altitude(profile.last?.z))")
    }

    private var gains: (up: Double, down: Double) {
        var up = 0.0, down = 0.0
        for (a, b) in zip(profile, profile.dropFirst()) {
            let d = b.z - a.z
            if d > 0 { up += d } else { down -= d }
        }
        return (up, down)
    }

    private var statsFooter: some View {
        let g = gains
        return HStack(spacing: 6) {
            StatCell(title: "DÉPART", value: Fmt.altitude(profile.first?.z))
            StatCell(title: "ARRIVÉE", value: Fmt.altitude(profile.last?.z))
            StatCell(title: "D+", value: "+\(Int(g.up.rounded())) m", accent: true)
            StatCell(title: "D−", value: "−\(Int(g.down.rounded())) m")
        }
    }

    private var losFooter: some View {
        let l = los
        return VStack(spacing: 6) {
            HStack(spacing: 6) {
                StatCell(title: "RÉSULTAT", value: l.visible ? "Visible" : "Masqué", accent: l.visible)
                StatCell(title: "MASQUE À", value: l.blockedAt.map { Fmt.distance($0) } ?? "—")
                StatCell(title: "OBS. / CIBLE", value: String(format: "%.1f / %.0f m", observerHeight, targetHeight))
            }
            HStack(spacing: 6) {
                Stepper("Observateur", value: $observerHeight, in: 0...30, step: 0.5)
                Stepper("Cible", value: $targetHeight, in: 0...50, step: 1)
            }
            .font(AppFont.mono(11)).foregroundStyle(Theme.muted)
            .controlSize(.mini)
            Text("Calcul sur le modèle de terrain RGE ALTI (sol nu) + courbure terrestre ; bâti et végétation non pris en compte.")
                .font(AppFont.mono(9.5)).foregroundStyle(Theme.muted).frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private var slopeFooter: some View {
        var maxS = 0.0, total = 0.0
        for (a, b) in zip(profile, profile.dropFirst()) where b.distance > a.distance {
            let s = abs(b.z - a.z) / (b.distance - a.distance) * 100
            maxS = max(maxS, s); total += s * (b.distance - a.distance)
        }
        let mean = total / max(profile.last?.distance ?? 1, 1)
        let g = gains
        return VStack(spacing: 6) {
            HStack(spacing: 6) {
                StatCell(title: "PENTE MAX", value: String(format: "%.0f %%", maxS), accent: true)
                StatCell(title: "MOYENNE", value: String(format: "%.0f %%", mean))
                StatCell(title: "D+", value: "+\(Int(g.up.rounded())) m")
                StatCell(title: "D−", value: "−\(Int(g.down.rounded())) m")
            }
            Text("Calque IGN « Pentes » superposé à l’ombrage LiDAR.").font(AppFont.mono(9.5)).foregroundStyle(Theme.muted)
                .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private var marksList: some View {
        VStack(spacing: 0) {
            HStack {
                Text("Repères terrain").font(AppFont.condensed(18))
                Spacer()
                Text("\(app.waypoints.count)").font(AppFont.mono(11)).foregroundStyle(Theme.muted)
            }
            .padding(.bottom, 4)
            if app.waypoints.isEmpty {
                Text("Aucun repère. Enregistrez des points depuis la fiche point de l’onglet Carte.")
                    .font(AppFont.body(14)).foregroundStyle(Theme.muted).frame(minHeight: 120)
            } else {
                ScrollView {
                    VStack(spacing: 0) {
                        ForEach(app.waypoints) { w in
                            Button { setPoint(w.position.cl, name: w.name); map.setCenter(w.position.cl) } label: {
                                HStack(spacing: 10) {
                                    Image(systemName: w.kind.symbol).font(.system(size: 12, weight: .bold)).foregroundStyle(Theme.accent)
                                        .frame(width: 22, height: 22)
                                        .overlay(RoundedRectangle(cornerRadius: 4).stroke(Theme.accent, lineWidth: 2))
                                    VStack(alignment: .leading, spacing: 0) {
                                        Text(w.name).font(AppFont.body(14, .semibold))
                                        Text(w.kind.label + (w.altitude.map { " · \(Fmt.altitude($0))" } ?? "")).font(AppFont.mono(10.5)).foregroundStyle(Theme.muted)
                                    }
                                    Spacer()
                                    if let a = pointA?.cl {
                                        Text("\(Fmt.distance(Geo.distance(a, w.position.cl))) · \(Int(Geo.bearing(a, w.position.cl).rounded()))°")
                                            .font(AppFont.mono(11)).foregroundStyle(Theme.textSecondary)
                                    }
                                }
                                .frame(minHeight: 46)
                                .overlay(alignment: .bottom) { Rectangle().fill(Theme.control).frame(height: 1) }
                            }
                            .buttonStyle(.plain)
                            .contextMenu {
                                Button("Supprimer", role: .destructive) { app.waypoints.removeAll { $0.id == w.id } }
                            }
                        }
                    }
                }
                .frame(maxHeight: 170)
            }
        }
    }
}
