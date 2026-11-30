import MapKit
import SwiftUI

/// Écran 1 · Vue France & cartes hors ligne.
struct OfflineScreen: View {
    @Environment(AppState.self) private var app
    @Environment(OfflineManager.self) private var offline
    @State private var map = MapController()
    @State private var scale: OfflineScale = .s25k
    @State private var pending: (region: MKCoordinateRegion, tiles: Int)?
    @State private var name = ""
    @State private var subtitle = ""
    @State private var showName = false
    @State private var tooBig = false
    @State private var confirmClear = false
    @State private var cardSize: CGSize = .zero

    private static let selectionInset: CGFloat = 28

    var body: some View {
        VStack(spacing: 10) {
            header
            mapCard
            HStack(spacing: 6) {
                ForEach(OfflineScale.allCases) { s in
                    OutlineChip(title: s.rawValue, selected: scale == s, height: 34, font: AppFont.mono(11)) { scale = s }
                }
            }
            .accessibilityElement(children: .contain)
            .accessibilityLabel("Échelle des cartes à télécharger")
            regionList
        }
        .padding(.horizontal, 12)
        .padding(.top, 8)
        .padding(.bottom, Layout.tabBar + 8)
        .frame(maxHeight: .infinity, alignment: .top)
        .background(Theme.bg.ignoresSafeArea())
        .foregroundStyle(Theme.text)
        .alert("Nouvelle zone hors ligne", isPresented: $showName) {
            TextField("Nom de la zone", text: $name)
            Button("Télécharger") { startDownload() }
            Button("Annuler", role: .cancel) { pending = nil }
        } message: {
            if let p = pending {
                Text("\(Fmt.grouped(Double(p.tiles))) tuiles · ≈ \(ByteCountFormatter.string(fromByteCount: OfflineManager.estimatedBytes(tiles: p.tiles), countStyle: .file)) · jusqu’au \(scale.rawValue)")
            }
        }
        .alert("Zone trop étendue", isPresented: $tooBig) {
            Button("OK", role: .cancel) {}
        } message: {
            Text("Plus de \(Fmt.grouped(Double(OfflineManager.tileLimit))) tuiles. Zoomez sur une zone plus petite ou choisissez une échelle moins détaillée.")
        }
        .confirmationDialog("Vider le cache de tuiles ?", isPresented: $confirmClear, titleVisibility: .visible) {
            Button("Supprimer toutes les cartes hors ligne", role: .destructive) { Task { await offline.clearCache() } }
        } message: { Text("Toutes les tuiles enregistrées seront effacées de l’iPhone.") }
    }

    private var header: some View {
        HStack(alignment: .bottom) {
            VStack(alignment: .leading, spacing: 2) {
                Text("FRANCE MÉTROPOLITAINE").font(AppFont.mono(11)).tracking(1).foregroundStyle(Theme.muted)
                Text("Cartes hors ligne").font(AppFont.condensed(34)).tracking(0.5)
            }
            Spacer()
            Button(action: prepare) {
                Image(systemName: "plus").font(.system(size: 18, weight: .semibold)).foregroundStyle(Theme.accent)
                    .frame(width: 44, height: 44)
                    .background(Theme.control, in: RoundedRectangle(cornerRadius: 12))
                    .overlay(RoundedRectangle(cornerRadius: 12).stroke(Theme.stroke, lineWidth: 1))
            }
            .buttonStyle(.plain)
            .accessibilityLabel("Ajouter la zone encadrée")
        }
        .padding(.horizontal, 4)
    }

    private var mapCard: some View {
        ZStack(alignment: .bottomLeading) {
            TopoMapView(controller: map,
                        layers: [LayerSetting(layer: .plan, on: true, opacity: 1)],
                        showGrid: false,
                        shapes: offline.regions.flatMap { r -> [MapShape] in
                            r.state == .done ? [.polygon(r.ring)] : [.line(r.ring, dashed: true)]
                        },
                        initialCenter: CLLocationCoordinate2D(latitude: 46.6, longitude: 2.4),
                        initialMeters: 1_100_000,
                        showsUser: true)
            RoundedRectangle(cornerRadius: 4)
                .stroke(Theme.accent, style: StrokeStyle(lineWidth: 2, dash: [8, 6]))
                .padding(Self.selectionInset)
                .allowsHitTesting(false)
            Attribution(text: "© IGN · Plan IGN v2").padding(8)
        }
        .frame(height: 372)
        .background(Color(hex: 0xEDE5CF))
        .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
        .overlay(RoundedRectangle(cornerRadius: 18).stroke(Theme.stroke, lineWidth: 1))
        .background(GeometryReader { g in Color.clear.onAppear { cardSize = g.size } })
        .accessibilityLabel("Carte de France ; le cadre pointillé indique la zone à télécharger")
    }

    private var regionList: some View {
        ScrollView {
            VStack(spacing: 8) {
                if offline.regions.isEmpty {
                    Text("Cadrez une zone sur la carte puis touchez + pour l’enregistrer sur l’iPhone (plan, relief LiDAR et cadastre).")
                        .font(AppFont.body(14)).foregroundStyle(Theme.muted)
                        .frame(maxWidth: .infinity, alignment: .leading)
                        .padding(12)
                        .background(Theme.card, in: RoundedRectangle(cornerRadius: 14))
                }
                ForEach(offline.regions) { r in
                    RegionRow(region: r,
                              open: {
                                  app.focusRequest = r.center.coord
                                  app.tab = .map
                              },
                              toggle: { r.state == .downloading ? offline.pause(r.id) : offline.start(r.id) })
                        .contextMenu {
                            Button("Supprimer la zone", role: .destructive) { offline.remove(r.id) }
                        }
                }
                HStack {
                    Text("Cache : \(ByteCountFormatter.string(fromByteCount: offline.cacheBytes, countStyle: .file))")
                    Spacer()
                    Button("Vider") { confirmClear = true }.foregroundStyle(Theme.accent)
                }
                .font(AppFont.mono(11)).foregroundStyle(Theme.muted)
                .padding(.horizontal, 4).padding(.top, 4)
            }
        }
        .scrollIndicators(.hidden)
    }

    private func prepare() {
        guard cardSize.width > 0, let reg = map.region(of: CGRect(origin: .zero, size: cardSize).insetBy(dx: Self.selectionInset, dy: Self.selectionInset)) else { return }
        let layers = activeLayers
        let n = reg.span
        let tiles = OfflineManager.tileCount(north: reg.center.latitude + n.latitudeDelta / 2, south: reg.center.latitude - n.latitudeDelta / 2,
                                             east: reg.center.longitude + n.longitudeDelta / 2, west: reg.center.longitude - n.longitudeDelta / 2,
                                             minZoom: max(5, scale.maxZoom - 8), maxZoom: scale.maxZoom, layers: layers.count)
        guard tiles <= OfflineManager.tileLimit else { tooBig = true; return }
        pending = (reg, tiles)
        name = "Zone \(offline.regions.count + 1)"
        subtitle = ""
        showName = true
        Task {
            if let r = await IGNServices.reverse(reg.center), !r.city.isEmpty, name.hasPrefix("Zone ") { name = r.city }
        }
    }

    private var activeLayers: [IGNLayer] {
        let on = app.layers.filter(\.on).map(\.layer).filter { $0 != .ortho }
        return on.isEmpty ? [.plan] : on
    }

    private func startDownload() {
        guard let p = pending else { return }
        let layers = activeLayers
        let sub = "\(scale.rawValue) · " + layers.map(\.label).joined(separator: ", ")
        if offline.add(name: name.isEmpty ? "Zone" : name, subtitle: sub, region: p.region, maxZoom: scale.maxZoom, layers: layers) == nil {
            tooBig = true
        }
        pending = nil
    }
}

private struct RegionRow: View {
    let region: OfflineRegion
    let open: () -> Void
    let toggle: () -> Void

    var body: some View {
        if region.state == .done {
            HStack(spacing: 12) {
                Image(systemName: "checkmark").font(.system(size: 17, weight: .bold)).foregroundStyle(Theme.accent)
                    .frame(width: 40, height: 40).background(Theme.accentDeep, in: RoundedRectangle(cornerRadius: 10))
                VStack(alignment: .leading, spacing: 2) {
                    Text(region.name).font(AppFont.body(16, .semibold)).lineLimit(1)
                    Text(region.subtitle).font(AppFont.mono(11)).foregroundStyle(Theme.muted).lineLimit(1)
                }
                Spacer(minLength: 4)
                Button(action: open) {
                    Text("OUVRIR").font(AppFont.condensed(14)).tracking(0.8).foregroundStyle(Theme.bg)
                        .padding(.horizontal, 14).frame(height: 36)
                        .background(Theme.accent, in: RoundedRectangle(cornerRadius: 10))
                }
                .buttonStyle(.plain)
            }
            .padding(12)
            .background(Theme.card, in: RoundedRectangle(cornerRadius: 14))
            .overlay(RoundedRectangle(cornerRadius: 14).stroke(Theme.stroke, lineWidth: 1))
        } else {
            VStack(spacing: 8) {
                HStack {
                    Text(region.name).font(AppFont.body(16, .semibold)).lineLimit(1)
                    Spacer()
                    Button(action: toggle) {
                        Text(statusText).font(AppFont.mono(11)).foregroundStyle(Theme.accent)
                    }
                    .buttonStyle(.plain)
                }
                ProgressView(value: region.progress)
                    .progressViewStyle(.linear)
                    .tint(Theme.accent)
                    .background(Theme.stroke)
                    .clipShape(Capsule())
                    .accessibilityLabel("Progression \(Int(region.progress * 100)) %")
            }
            .padding(12)
            .background(Theme.card, in: RoundedRectangle(cornerRadius: 14))
            .overlay(RoundedRectangle(cornerRadius: 14).stroke(Theme.stroke, lineWidth: 1))
        }
    }

    private var statusText: String {
        switch region.state {
        case .downloading: return "Téléchargement… \(Int(region.progress * 100)) %"
        case .paused: return "En pause · reprendre"
        case .failed: return "Incomplet · réessayer"
        case .done: return ""
        }
    }
}
