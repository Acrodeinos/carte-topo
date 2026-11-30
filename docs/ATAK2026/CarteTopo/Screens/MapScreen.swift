import MapKit
import SwiftUI

/// Écran 2 · Carte détaillée (recherche, coordonnées du réticule, outils, mesure).
struct MapScreen: View {
    @Environment(AppState.self) private var app
    @Environment(LocationService.self) private var location
    @State private var map = MapController()

    @State private var query = ""
    @State private var results: [IGNServices.Place] = []
    @State private var searching = false
    @State private var showGridEntry = false
    @State private var gridEntry = ""
    @State private var gridEntryError = false
    @State private var centerAltitude: Double?

    // Mesure
    @State private var measuring = false
    @State private var measureOrigin: Coord?
    @State private var originAltitude: Double?
    @State private var pointInfo = PointInfo()
    @FocusState private var searchFocused: Bool

    // Position GPS
    @State private var pendingLocate = false
    @State private var showLocationDenied = false

    // Marqueurs
    @State private var markerDraft: MarkerDraft?
    @State private var showMarkerList = false

    private var userCoord: CLLocationCoordinate2D? { location.location?.coordinate }

    var body: some View {
        @Bindable var app = app
        GeometryReader { geo in
            ZStack(alignment: .top) {
                TopoMapView(controller: map,
                            layers: app.layers,
                            showGrid: app.showGrid,
                            waypoints: app.showPOI ? app.waypoints : [],
                            shapes: shapes,
                            initialCenter: app.lastMapCenter.cl,
                            initialMeters: app.lastMapMeters,
                            onLongPress: { select($0) },
                            onSelectWaypoint: { markerDraft = MarkerDraft(position: $0.position, existing: $0) },
                            onTap: app.marking ? { newMarker(at: $0) } : nil)
                    .ignoresSafeArea()

                GridLabelsLayer(labels: map.gridLabels).ignoresSafeArea()

                if app.selectedPoint == nil {
                    // centre de la carte, qui déborde de la zone sûre
                    Crosshair().position(x: geo.size.width / 2,
                                         y: geo.size.height / 2 + (geo.safeAreaInsets.bottom - geo.safeAreaInsets.top) / 2)
                }

                VStack(spacing: 8) {
                    if app.selectedPoint != nil { measureBar } else if app.marking { markBar } else if measuring { liveMeasureBar } else { searchBar }
                    if app.selectedPoint == nil && !measuring { coordStrip }
                    if !results.isEmpty && searchFocused { resultsList }
                    if !NetworkStatus.shared.online {
                        HStack(spacing: 6) {
                            Image(systemName: "wifi.slash").font(AppFont.icon(11, .bold))
                            Text("HORS LIGNE · carte intégrée, cache et zones téléchargées")
                                .lineLimit(1).minimumScaleFactor(0.8)
                        }
                        .font(AppFont.mono(10.5))
                        .foregroundStyle(Theme.accent)
                        .padding(.horizontal, 10).padding(.vertical, 5)
                        .panel(radius: 8)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    }
                }
                .padding(.horizontal, 12)
                .padding(.top, 0)   // y 58 = haut de la zone sûre sous la Dynamic Island (white paper §5.1)

                if app.selectedPoint == nil {
                    toolColumn
                        .frame(maxWidth: .infinity, alignment: .trailing)
                        .padding(.trailing, 12)
                        .padding(.top, measuring ? 62 : 138)   // colonne de boutons à y 196 (= 58 + 138)

                    bottomControls
                        .frame(maxHeight: .infinity, alignment: .bottom)
                        .padding(.bottom, Layout.tabBar + 20)

                    if app.marking {
                        Button { newMarker(at: map.center) } label: {
                            Label("POSER AU RÉTICULE", systemImage: "mappin.and.ellipse")
                                .font(AppFont.condensed(15)).tracking(0.8)
                                .foregroundStyle(Theme.bg)
                                .padding(.horizontal, 16).frame(height: 44)
                                .background(Theme.accent, in: Capsule())
                        }
                        .buttonStyle(.plain)
                        .frame(maxHeight: .infinity, alignment: .bottom)
                        .padding(.bottom, Layout.tabBar + 92)
                    }
                }

                Attribution(text: "© IGN · Plan IGN v2 · LiDAR HD · PCI")
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .bottomTrailing)
                    .padding(.trailing, 6)
                    .padding(.bottom, Layout.tabBar + 4)
                    .opacity(app.selectedPoint == nil ? 1 : 0)
            }
            .onAppear { map.labelTopInset = geo.safeAreaInsets.top + 112 }
        }
        .sheet(item: $markerDraft) { draft in
            MarkerEditor(draft: draft, onOpenPoint: { c in markerDraft = nil; select(c) })
                .presentationDetents([.height(draft.existing == nil ? 330 : 400)])
                .presentationBackground(Theme.bg)
                .presentationCornerRadius(22)
                .presentationDragIndicator(.hidden)
        }
        .sheet(isPresented: $showMarkerList) {
            MarkerList { w in
                showMarkerList = false
                map.setCenter(w.position.cl, metersAcross: 600)
            }
            .presentationDetents([.medium, .large])
            .presentationBackground(Theme.bg)
            .presentationCornerRadius(22)
            .presentationDragIndicator(.hidden)
        }
        .alert("Localisation refusée", isPresented: $showLocationDenied) {
            Button("Ouvrir les Réglages") {
                if let url = URL(string: UIApplication.openSettingsURLString) { UIApplication.shared.open(url) }
            }
            Button("Annuler", role: .cancel) {}
        } message: {
            Text("Autorisez Carte Topo à utiliser votre position dans Réglages › Confidentialité › Service de localisation.")
        }
        .onChange(of: location.location?.coordinate.latitude) { _, _ in
            guard pendingLocate, let u = userCoord else { return }
            pendingLocate = false
            map.setCenter(u, metersAcross: max(400, map.metersPerPoint * 390))
        }
        .sheet(isPresented: Binding(get: { app.selectedPoint != nil }, set: { if !$0 { clearSelection() } })) {
            if let p = app.selectedPoint {
                PointSheet(target: p.cl, origin: measureOrigin?.cl, info: pointInfo, originAltitude: originAltitude)
                    .presentationDetents([.fraction(0.47), .large])
                    .presentationBackgroundInteraction(.enabled(upThrough: .fraction(0.47)))
                    .presentationBackground(Theme.bg)
                    .presentationCornerRadius(22)
                    .presentationDragIndicator(.hidden)
            }
        }
        .alert("Aller à des coordonnées", isPresented: $showGridEntry) {
            TextField("32U LU 77713 26200 ou 48.0773, 7.3582", text: $gridEntry)
                .textInputAutocapitalization(.characters)
                .autocorrectionDisabled()
            Button("Aller") { goToEntry() }
            Button("Annuler", role: .cancel) {}
        } message: {
            Text(gridEntryError ? "Coordonnées non reconnues. Formats : MGRS ou latitude, longitude." : "MGRS (toute précision) ou latitude, longitude en degrés décimaux.")
        }
        .task(id: Coord(rounded(map.center))) {
            try? await Task.sleep(for: .milliseconds(450))
            guard !Task.isCancelled else { return }
            centerAltitude = await IGNServices.elevation(map.center)
        }
        .onChange(of: app.focusRequest) { _, req in
            guard let req else { return }
            map.setCenter(req.cl, metersAcross: 800)
            app.focusRequest = nil
        }
        .task {
            // recentrage demandé depuis un autre onglet (ex. « OUVRIR » une zone hors ligne)
            guard let req = app.focusRequest else { return }
            try? await Task.sleep(for: .milliseconds(150))
            map.setCenter(req.cl, metersAcross: 800, animated: false)
            app.focusRequest = nil
        }
        .onDisappear {
            app.lastMapCenter = map.center.coord
            app.lastMapMeters = max(150, map.metersPerPoint * 390)
        }
        .onChange(of: query) { _, q in Task { await search(q) } }
    }

    // MARK: Barres supérieures

    private var searchBar: some View {
        HStack(spacing: 8) {
            Image(systemName: "magnifyingglass").font(AppFont.icon(16, .semibold)).foregroundStyle(Theme.textSecondary)
            TextField("", text: $query, prompt: Text(NetworkStatus.shared.online ? "Lieu, adresse ou coordonnées MGRS" : "Coordonnées MGRS ou lat, lon (hors ligne)").foregroundStyle(Theme.muted))
                .font(AppFont.body(16))
                .foregroundStyle(Theme.text)
                .focused($searchFocused)
                .submitLabel(.search)
                .onSubmit { submitSearch() }
                .autocorrectionDisabled()
                .accessibilityLabel("Rechercher")
            if !query.isEmpty {
                Button { query = ""; results = [] } label: { Image(systemName: "xmark.circle.fill").foregroundStyle(Theme.muted) }
                    .accessibilityLabel("Effacer")
            }
            Button { gridEntry = ""; gridEntryError = false; showGridEntry = true } label: {
                Text("GRID").font(AppFont.condensed(13)).tracking(1)
                    .foregroundStyle(Theme.accent)
                    .frame(width: 44, height: 40)
                    .background(Theme.control, in: RoundedRectangle(cornerRadius: 10))
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Saisir des coordonnées")
        }
        .padding(.leading, 14).padding(.trailing, 6)
        .frame(height: 48)
        .panel(radius: 14)
    }

    private var coordStrip: some View {
        Button { cycleFormat() } label: {
            HStack {
                (Text(app.coordFormat.shortLabel + " ").foregroundStyle(Theme.muted) + Text(app.coordFormat.format(map.center)).foregroundStyle(Theme.text))
                    .lineLimit(1).minimumScaleFactor(0.75)
                Spacer(minLength: 8)
                Text(Fmt.altitude(centerAltitude)).foregroundStyle(Theme.accent)
            }
            .font(AppFont.mono(12))
            .padding(.horizontal, 12).padding(.vertical, 8)
            .panel(radius: 12)
        }
        .buttonStyle(.plain)
        .accessibilityHint("Change le format de coordonnées")
    }

    private var resultsList: some View {
        VStack(spacing: 0) {
            ForEach(results) { r in
                Button {
                    map.setCenter(r.coordinate.cl, metersAcross: 900)
                    searchFocused = false
                    results = []
                } label: {
                    VStack(alignment: .leading, spacing: 2) {
                        Text(r.label).font(AppFont.body(15, .medium)).foregroundStyle(Theme.text)
                        Text(r.context).font(AppFont.mono(10.5)).foregroundStyle(Theme.muted)
                    }
                    .frame(maxWidth: .infinity, minHeight: 46, alignment: .leading)
                    .padding(.horizontal, 14)
                }
                .buttonStyle(.plain)
                if r.id != results.last?.id { Divider().overlay(Theme.control) }
            }
        }
        .panel(radius: 14)
    }

    private var measureBar: some View {
        HStack(spacing: 8) {
            MapIconButton(label: "Retour à la carte", action: clearSelection) {
                Image(systemName: "chevron.left").font(AppFont.icon(18, .semibold)).foregroundStyle(Theme.text)
            }
            HStack {
                Text("MESURE").font(AppFont.condensed(15)).tracking(1).foregroundStyle(Theme.text)
                Spacer()
                if let d = deltaAltitude {
                    Text("Δ alt \(Fmt.signed(d))").font(AppFont.mono(12)).foregroundStyle(Theme.accent)
                }
            }
            .padding(.horizontal, 14)
            .frame(height: 48)
            .panel()
        }
    }

    private var liveMeasureBar: some View {
        HStack(spacing: 8) {
            MapIconButton(label: "Quitter la mesure", action: { measuring = false; measureOrigin = nil }) {
                Image(systemName: "xmark").font(AppFont.icon(17, .semibold)).foregroundStyle(Theme.text)
            }
            HStack {
                if let o = measureOrigin?.cl {
                    let d = Geo.distance(o, map.center), b = Geo.bearing(o, map.center)
                    Text("\(Fmt.distance(d)) · \(app.bearingText(b, at: o))")
                        .font(AppFont.mono(12.5)).foregroundStyle(Theme.accent)
                }
                Spacer()
                Button("FICHE") { select(map.center) }
                    .font(AppFont.condensed(14)).tracking(0.8)
                    .foregroundStyle(Theme.bg)
                    .padding(.horizontal, 12).frame(height: 34)
                    .background(Theme.accent, in: RoundedRectangle(cornerRadius: 9))
                    .buttonStyle(.plain)
            }
            .padding(.leading, 14).padding(.trailing, 7)
            .frame(height: 48)
            .panel()
        }
    }

    private var markBar: some View {
        HStack(spacing: 8) {
            MapIconButton(label: "Quitter le mode marquer", action: { app.marking = false }) {
                Image(systemName: "xmark").font(AppFont.icon(17, .semibold)).foregroundStyle(Theme.text)
            }
            HStack {
                VStack(alignment: .leading, spacing: 0) {
                    Text("MARQUER").font(AppFont.condensed(15)).tracking(1).foregroundStyle(Theme.text)
                    Text("Touchez la carte pour poser un point").font(AppFont.mono(10)).foregroundStyle(Theme.muted)
                }
                Spacer()
                Button { showMarkerList = true } label: {
                    Text("LISTE · \(app.waypoints.count)")
                        .font(AppFont.condensed(14)).tracking(0.8)
                        .foregroundStyle(Theme.accent)
                        .padding(.horizontal, 10).frame(height: 34)
                        .background(Theme.control, in: RoundedRectangle(cornerRadius: 9))
                }
                .buttonStyle(.plain)
            }
            .padding(.leading, 14).padding(.trailing, 7)
            .frame(height: 48)
            .panel()
        }
    }

    // MARK: Outils

    private var toolColumn: some View {
        VStack(spacing: 8) {
            // Pin : active / désactive la pose de marqueurs légendés (à la place de l'ancien bouton Calques)
            MapIconButton(label: app.marking ? "Quitter le mode marquer" : "Marquer un point", action: { app.marking.toggle() }) {
                Image(systemName: app.marking ? "mappin.and.ellipse.circle.fill" : "mappin.and.ellipse")
                    .font(AppFont.icon(20, .medium))
                    .foregroundStyle(app.marking ? Theme.accent : Theme.text)
            }
            .overlay(RoundedRectangle(cornerRadius: 12).stroke(app.marking ? Theme.accent : .clear, lineWidth: 1.5))
            MapIconButton(label: "Orienter vers le nord", action: { map.resetNorth() }) {
                NorthGlyph().rotationEffect(.degrees(-map.cameraHeading))
            }
            MapIconButton(label: "Mesurer distance et azimut", action: startMeasure) {
                Image(systemName: "ruler").font(AppFont.icon(19)).rotationEffect(.degrees(-35))
                    .foregroundStyle(measuring ? Theme.accent : Theme.text)
            }
        }
    }

    private var bottomControls: some View {
        HStack(alignment: .bottom) {
            ScaleBar(metersPerPoint: map.metersPerPoint, denominator: map.scaleDenominator,
                     gridStep: app.showGrid ? GridStep.step(metersPerPoint: map.metersPerPoint) : nil)
            Spacer()
            Button(action: locate) {
                Image(systemName: "scope").font(AppFont.icon(21, .semibold))
                    .foregroundStyle(Theme.bg)
                    .frame(width: 48, height: 48)
                    .background(Theme.accent, in: Circle())
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Ma position")
            .padding(.bottom, 4)
        }
        .padding(.horizontal, 12)
    }

    // MARK: Formes

    private var shapes: [MapShape] {
        var s: [MapShape] = []
        if let p = app.selectedPoint {
            for ring in pointInfo.parcel?.rings ?? [] { s.append(.polygon(ring.map(\.coord))) }
            if let o = measureOrigin {
                s.append(.line([o, p], dashed: true))
                s.append(.dot(o))
                let d = Geo.distance(o.cl, p.cl), b = Geo.bearing(o.cl, p.cl)
                if d > 1 {
                    s.append(.label(Geo.interpolate(o.cl, p.cl, 0.5).coord, "\(Fmt.distance(d)) · \(app.bearingText(b, at: o.cl))"))
                }
            } else {
                s.append(.dot(p))
            }
        } else if measuring, let o = measureOrigin {
            s.append(.line([o, map.center.coord], dashed: true))
            s.append(.dot(o))
        }
        return s
    }

    private var deltaAltitude: Double? {
        guard let a = pointInfo.altitude, let b = originAltitude, measureOrigin != nil else { return nil }
        return a - b
    }

    // MARK: Actions

    private func select(_ c: CLLocationCoordinate2D) {
        if measureOrigin == nil, let u = userCoord, Geo.distance(u, c) < 50_000 { measureOrigin = u.coord }
        measuring = false
        app.selectedPoint = c.coord
        pointInfo = PointInfo()
        let origin = measureOrigin?.cl
        Task {
            async let alt = IGNServices.elevation(c)
            async let parcel = IGNServices.parcel(at: c)
            async let place = IGNServices.reverse(c)
            async let oAlt = Self.altitude(origin)
            let (a, p, pl, oa) = await (alt, parcel, place, oAlt)
            guard app.selectedPoint == c.coord else { return }
            pointInfo = PointInfo(altitude: a, parcel: p, placeName: pl?.name, city: pl?.city, loaded: true)
            originAltitude = oa
        }
    }

    /// « Ma position » : la première fois, iOS affiche la demande d'autorisation GPS ;
    /// la carte se centre dès que la première position arrive.
    private func locate() {
        if let u = userCoord {
            map.setCenter(u, metersAcross: max(400, map.metersPerPoint * 390))
        } else if location.denied {
            showLocationDenied = true
        } else {
            pendingLocate = true
            location.requestAccess()
        }
    }

    // MARK: Marqueurs

    private func newMarker(at c: CLLocationCoordinate2D) {
        markerDraft = MarkerDraft(position: c.coord, existing: nil)
    }

    private static func altitude(_ c: CLLocationCoordinate2D?) async -> Double? {
        guard let c else { return nil }
        return await IGNServices.elevation(c)
    }

    private func clearSelection() {
        app.selectedPoint = nil
        measureOrigin = nil
        originAltitude = nil
        pointInfo = PointInfo()
    }

    private func startMeasure() {
        if measuring { measuring = false; measureOrigin = nil; return }
        measureOrigin = (userCoord ?? map.center).coord
        measuring = true
    }

    private func cycleFormat() {
        let all = CoordFormat.allCases
        app.coordFormat = all[(all.firstIndex(of: app.coordFormat)! + 1) % all.count]
    }

    private func submitSearch() {
        if let c = Self.parseCoordinate(query) {
            map.setCenter(c, metersAcross: 700)
            searchFocused = false
            results = []
        } else if let first = results.first {
            map.setCenter(first.coordinate.cl, metersAcross: 900)
            searchFocused = false
            results = []
        }
    }

    private func search(_ q: String) async {
        let t = q.trimmingCharacters(in: .whitespaces)
        guard t.count >= 3, Self.parseCoordinate(t) == nil else { results = []; return }
        try? await Task.sleep(for: .milliseconds(300))
        guard t == query.trimmingCharacters(in: .whitespaces) else { return }
        results = (try? await IGNServices.search(t)) ?? []
    }

    private func goToEntry() {
        if let c = Self.parseCoordinate(gridEntry) {
            map.setCenter(c, metersAcross: 700)
        } else {
            gridEntryError = true
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { showGridEntry = true }
        }
    }

    static func parseCoordinate(_ s: String) -> CLLocationCoordinate2D? {
        if let m = Geo.parseMGRS(s) { return m }
        let parts = s.replacingOccurrences(of: ";", with: ",").split(separator: ",").map { $0.trimmingCharacters(in: .whitespaces) }
        if parts.count == 2, let lat = Double(parts[0]), let lon = Double(parts[1]), abs(lat) <= 90, abs(lon) <= 180 {
            return CLLocationCoordinate2D(latitude: lat, longitude: lon)
        }
        return nil
    }

    private func rounded(_ c: CLLocationCoordinate2D) -> CLLocationCoordinate2D {
        CLLocationCoordinate2D(latitude: (c.latitude * 5000).rounded() / 5000, longitude: (c.longitude * 5000).rounded() / 5000)
    }
}

/// Informations chargées pour le point sélectionné.
struct PointInfo {
    var altitude: Double?
    var parcel: IGNServices.Parcel?
    var placeName: String?
    var city: String?
    var loaded = false
}
