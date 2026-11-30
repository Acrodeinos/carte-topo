import MapKit
import SwiftUI

/// Écran 6 · Imprimer & exporter.
struct ExportScreen: View {
    enum Dest: String, CaseIterable { case paper = "PAPIER", devices = "APPAREILS" }
    enum Device: String, CaseIterable, Identifiable {
        case atak, garmin, gpx, mbtiles
        var id: String { rawValue }
        var title: String {
            switch self {
            case .atak: return "ATAK / iTAK"
            case .garmin: return "GPS Garmin"
            case .gpx: return "GPX"
            case .mbtiles: return "MBTiles"
            }
        }
        var subtitle: String {
            switch self {
            case .atak: return "KMZ · carte géoréférencée + points"
            case .garmin: return "Custom Maps (.kmz) + waypoints (.gpx)"
            case .gpx: return "points seuls"
            case .mbtiles: return "tuiles hors ligne, couches visibles"
            }
        }
    }
    enum PrintScale: Int, CaseIterable, Identifiable {
        case s1250 = 1250, s5000 = 5000, s25000 = 25000
        var id: Int { rawValue }
        var label: String { Fmt.scale(rawValue) }
        var mbtilesMaxZoom: Int { self == .s1250 ? 18 : self == .s5000 ? 17 : 15 }
    }

    @Environment(AppState.self) private var app
    @State private var map = MapController()
    @State private var dest: Dest = .paper
    @State private var format: PaperFormat = .a4
    @State private var scale: PrintScale = .s1250
    @State private var options = PrintOptions()
    @State private var device: Device = .atak
    @State private var busy = false
    @State private var progress: Double?
    @State private var shareItems: [URL] = []
    @State private var showShare = false
    @State private var error: String?

    private let frameWidth: CGFloat = 210

    private var frameHeight: CGFloat {
        let s = format.mapSize
        return frameWidth * CGFloat(s.h / s.w)
    }

    var body: some View {
        GeometryReader { geo in
            let frame = CGRect(x: (geo.size.width - frameWidth) / 2, y: 76, width: frameWidth, height: frameHeight)
            ZStack(alignment: .top) {
                TopoMapView(controller: map, layers: app.layers, showGrid: true,
                            waypoints: options.waypoints ? app.waypoints : [], initialMeters: 400)
                    .ignoresSafeArea()

                // Masque assombri autour du cadre
                Path { p in
                    p.addRect(CGRect(x: -100, y: -200, width: geo.size.width + 200, height: geo.size.height + 400))
                    p.addRect(frame)
                }
                .fill(Theme.mask, style: FillStyle(eoFill: true))
                .allowsHitTesting(false)

                Rectangle().stroke(Theme.accent, lineWidth: 2)
                    .frame(width: frame.width, height: frame.height)
                    .position(x: frame.midX, y: frame.midY)
                    .allowsHitTesting(false)
                ForEach(0..<4, id: \.self) { i in
                    RoundedRectangle(cornerRadius: 3).fill(Theme.accent).frame(width: 14, height: 14)
                        .position(x: i % 2 == 0 ? frame.minX : frame.maxX, y: i < 2 ? frame.minY : frame.maxY)
                        .allowsHitTesting(false)
                }
                Text("\(format.rawValue) portrait · \(scale.label)")
                    .font(AppFont.mono(11)).foregroundStyle(Theme.accent)
                    .padding(.horizontal, 8).padding(.vertical, 3)
                    .background(Theme.bg, in: RoundedRectangle(cornerRadius: 6))
                    .position(x: frame.midX, y: frame.minY - 16)

                HStack {
                    Text("IMPRIMER & EXPORTER").font(AppFont.condensed(22)).tracking(1).foregroundStyle(Theme.text)
                    Spacer()
                }
                .padding(.horizontal, 12)
                .frame(height: 40)
                .padding(.top, 0)

                panel
                    .frame(maxHeight: .infinity, alignment: .bottom)
                    .padding(.bottom, Layout.tabBar)
            }
            .onAppear { applyScale() }
            .onChange(of: format) { applyScale() }
            .onChange(of: scale) { applyScale() }
            .sheet(isPresented: $showShare) { ActivityView(items: shareItems) }
            .alert("Export impossible", isPresented: Binding(get: { error != nil }, set: { if !$0 { error = nil } })) {
                Button("OK", role: .cancel) {}
            } message: { Text(error ?? "") }
        }
    }

    // MARK: Panneau

    private var panel: some View {
        BottomSheet {
            VStack(spacing: 10) {
                SegmentedBar(options: Dest.allCases, selection: $dest, title: \.rawValue, font: AppFont.condensed(14), height: 34)
                if dest == .paper { paperOptions } else { deviceOptions }
            }
            .padding(.bottom, 12)
        }
        .foregroundStyle(Theme.text)
    }

    private var paperOptions: some View {
        VStack(spacing: 8) {
            HStack(spacing: 6) {
                rowLabel("FORMAT")
                ForEach(PaperFormat.allCases) { f in OutlineChip(title: f.rawValue, selected: format == f) { format = f } }
            }
            HStack(spacing: 6) {
                rowLabel("ÉCHELLE")
                ForEach(PrintScale.allCases) { s in OutlineChip(title: s.label, selected: scale == s, font: AppFont.mono(11.5)) { scale = s } }
            }
            LazyVGrid(columns: [GridItem(.flexible(), spacing: 6), GridItem(.flexible())], spacing: 6) {
                CheckChip(title: "Haute définition 300 dpi", isOn: $options.highRes)
                CheckChip(title: "Grille MGRS en marge", isOn: $options.grid)
                CheckChip(title: "Légende + convergence", isOn: $options.legend)
                CheckChip(title: "Repères terrain", isOn: $options.waypoints)
            }
            PrimaryButton(title: progressTitle("GÉNÉRER LE PDF D’IMPRESSION"), busy: busy && progress == nil) { Task { await exportPDF() } }
        }
    }

    private var deviceOptions: some View {
        VStack(spacing: 6) {
            ForEach(Device.allCases) { d in
                Button { device = d } label: {
                    HStack(spacing: 10) {
                        Circle().strokeBorder(device == d ? Theme.accent : Theme.stroke, lineWidth: 2)
                            .background(Circle().fill(device == d ? Theme.accent : .clear))
                            .frame(width: 16, height: 16)
                        VStack(alignment: .leading, spacing: 0) {
                            Text(d.title).font(AppFont.body(14, .semibold))
                            Text(d.subtitle).font(AppFont.mono(10.5)).foregroundStyle(Theme.muted)
                        }
                        Spacer()
                    }
                    .padding(.horizontal, 10)
                    .frame(minHeight: 44)
                    .background(Theme.card, in: RoundedRectangle(cornerRadius: 10))
                    .overlay(RoundedRectangle(cornerRadius: 10).stroke(device == d ? Theme.accent : Theme.stroke, lineWidth: 1))
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(device == d ? .isSelected : [])
            }
            PrimaryButton(title: progressTitle("EXPORTER LA ZONE"), height: 44, busy: busy && progress == nil) { Task { await exportDevice() } }
                .padding(.top, 2)
        }
    }

    private func rowLabel(_ t: String) -> some View {
        Text(t).font(AppFont.condensed(12, .semibold)).tracking(0.6).foregroundStyle(Theme.muted).frame(width: 58, alignment: .leading)
    }

    private func progressTitle(_ base: String) -> String {
        guard busy, let p = progress else { return base }
        return "EXPORT… \(Int(p * 100)) %"
    }

    // MARK: Actions

    private func applyScale() {
        let groundWidth = format.mapSize.w / 1000 * Double(scale.rawValue)
        map.setGroundWidth(groundWidth, overPoints: frameWidth)
    }

    /// Position du cadre dans la carte (qui ignore la zone sûre) : centré, à 76 pt sous la zone sûre.
    private func frameInWindow(_ m: MKMapView) -> CGRect {
        let top = m.safeAreaInsets.top + 76
        return CGRect(x: (m.bounds.width - frameWidth) / 2, y: top, width: frameWidth, height: frameHeight)
    }

    private func exportPDF() async {
        guard let m = map.mapView else { return }
        let area = ExportArea(region: m.convert(frameInWindow(m), toRegionFrom: m))
        busy = true; progress = nil
        defer { busy = false }
        do {
            let url = try await PDFExporter.make(area: area, format: format, layers: app.layers, options: options, waypoints: app.waypoints)
            shareItems = [url]; showShare = true
        } catch { self.error = error.localizedDescription }
    }

    private func exportDevice() async {
        guard let m = map.mapView else { return }
        let area = ExportArea(region: m.convert(frameInWindow(m), toRegionFrom: m))
        let pts = app.waypoints.filter { area.contains($0.position.cl) }
        let name = "Carte " + Geo.toMGRS(area.center).formatted(digits: 2)
        busy = true; progress = nil
        defer { busy = false; progress = nil }
        do {
            switch device {
            case .atak:
                let img = try await MapComposer.render(area: area, maxPixels: 4096, layers: app.layers,
                                                       gridStep: MapComposer.gridStep(forGroundWidth: area.groundWidth), waypoints: [])
                shareItems = [try VectorExporter.kmz(img, name: name, waypoints: pts)]
            case .garmin:
                let img = try await MapComposer.render(area: area, maxPixels: 3072, layers: app.layers, gridStep: nil, waypoints: [])
                var items = [try VectorExporter.kmz(img, name: name, waypoints: [])]
                if !pts.isEmpty { items.append(try VectorExporter.gpx(pts)) }
                shareItems = items
            case .gpx:
                guard !app.waypoints.isEmpty else { throw ExportError.empty }
                shareItems = [try VectorExporter.gpx(pts.isEmpty ? app.waypoints : pts)]
            case .mbtiles:
                progress = 0
                shareItems = [try await MBTilesExporter.make(area: area, maxZoom: scale.mbtilesMaxZoom, layers: app.layers, name: name) { p in
                    Task { @MainActor in progress = p }
                }]
            }
            showShare = true
        } catch { self.error = error.localizedDescription }
    }
}

/// Feuille de partage système (AirDrop, Fichiers, ATAK, Garmin Explore…).
struct ActivityView: UIViewControllerRepresentable {
    let items: [URL]
    func makeUIViewController(context: Context) -> UIActivityViewController {
        UIActivityViewController(activityItems: items, applicationActivities: nil)
    }
    func updateUIViewController(_ vc: UIActivityViewController, context: Context) {}
}
