import CoreLocation
import SwiftUI

/// Écran 4 · Fiche point & coordonnées.
struct PointSheet: View {
    let target: CLLocationCoordinate2D
    let origin: CLLocationCoordinate2D?
    let info: PointInfo
    let originAltitude: Double?

    @Environment(AppState.self) private var app
    @State private var showCap = false
    @State private var showSave = false
    @State private var saveName = ""
    @State private var saveKind: WaypointKind = .point
    @State private var copied: CoordFormat?

    init(target: CLLocationCoordinate2D, origin: CLLocationCoordinate2D?, info: PointInfo, originAltitude: Double?) {
        self.target = target
        self.origin = origin
        self.info = info
        self.originAltitude = originAltitude
    }

    var body: some View {
        ScrollView {
            VStack(spacing: 10) {
                SheetHandle().padding(.top, 8)
                header
                if let p = info.parcel {
                    HStack(spacing: 6) {
                        InfoPill(text: "Contenance \(Fmt.grouped(Double(p.contenance))) m²")
                        InfoPill(text: "\(p.commune) · INSEE \(p.insee)")
                        InfoPill(text: "Feuille \(p.feuille)")
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .lineLimit(1).minimumScaleFactor(0.8)
                }
                if let o = origin {
                    let d = Geo.distance(o, target), b = Geo.bearing(o, target)
                    HStack(spacing: 6) {
                        StatCell(title: "DISTANCE", value: Fmt.distance(d), accent: true)
                        StatCell(title: "AZIMUT \(app.northRef.letter)", value: "\(Int(app.bearing(b, at: o).rounded()))°")
                        StatCell(title: "MILLIÈMES", value: "\(Geo.mils(app.bearing(b, at: o)))")
                    }
                }
                coordinates
                Text(sourceLine)
                    .font(AppFont.mono(10)).foregroundStyle(Theme.muted)
                    .frame(maxWidth: .infinity, alignment: .leading)
                actions
            }
            .padding(.horizontal, 16)
            .padding(.bottom, 26)
        }
        .scrollIndicators(.hidden)
        .foregroundStyle(Theme.text)
        .fullScreenCover(isPresented: $showCap) { CapView(target: target, title: title) }
        .alert("Enregistrer le point", isPresented: $showSave) {
            TextField("Nom", text: $saveName)
            ForEach(WaypointKind.allCases) { k in
                Button(k.label) { app.addWaypoint(saveName.isEmpty ? title : saveName, kind: k, at: target, altitude: info.altitude) }
            }
            Button("Annuler", role: .cancel) {}
        } message: { Text("Choisissez le type de repère.") }
    }

    private var title: String {
        if let n = info.placeName, !n.isEmpty { return n }
        return info.loaded ? "Point sans nom" : "Chargement…"
    }

    private var header: some View {
        HStack(alignment: .top, spacing: 12) {
            VStack(alignment: .leading, spacing: 2) {
                Text(info.parcel.map { "PARCELLE · SECTION \($0.section) · N° \($0.numero)" } ?? "POINT")
                    .font(AppFont.mono(11)).tracking(1).foregroundStyle(Theme.muted)
                Text(title).font(AppFont.condensed(26)).lineLimit(2)
            }
            Spacer()
            VStack(alignment: .trailing, spacing: 2) {
                Text("ALTITUDE").font(AppFont.mono(11)).foregroundStyle(Theme.muted)
                Text(Fmt.altitude(info.altitude)).font(AppFont.mono(20, .medium)).foregroundStyle(Theme.accent)
            }
        }
    }

    private var coordinates: some View {
        VStack(spacing: 0) {
            ForEach(CoordFormat.allCases) { f in
                Button {
                    UIPasteboard.general.string = f.format(target)
                    copied = f
                    DispatchQueue.main.asyncAfter(deadline: .now() + 1.2) { if copied == f { copied = nil } }
                } label: {
                    HStack(spacing: 0) {
                        Text(f.rawValue.uppercased()).font(AppFont.condensed(13, .semibold)).tracking(0.8).foregroundStyle(Theme.muted)
                            .frame(width: 92, alignment: .leading)
                        Text(copied == f ? "Copié" : f.format(target))
                            .font(AppFont.mono(13))
                            .foregroundStyle(copied == f ? Theme.accent : Theme.text)
                            .lineLimit(1).minimumScaleFactor(0.8)
                        Spacer(minLength: 0)
                    }
                    .padding(.vertical, 7)
                    .overlay(alignment: .bottom) { Rectangle().fill(Theme.control).frame(height: 1) }
                }
                .buttonStyle(.plain)
                .accessibilityHint("Copier")
            }
        }
        .overlay(alignment: .top) { Rectangle().fill(Theme.control).frame(height: 1) }
    }

    private var sourceLine: String {
        info.parcel != nil ? "Source : IGN Parcellaire Express (PCI) · RGE ALTI · BAN" : "Source : IGN RGE ALTI · BAN"
    }

    private var shareText: String {
        var lines = [title]
        for f in CoordFormat.allCases { lines.append("\(f.rawValue) : \(f.format(target))") }
        if let a = info.altitude { lines.append("Altitude : \(Fmt.altitude(a))") }
        lines.append(String(format: "geo:%.6f,%.6f", target.latitude, target.longitude))
        return lines.joined(separator: "\n")
    }

    private var actions: some View {
        HStack(spacing: 8) {
            ActionTile(title: "CAP AZIMUT", systemImage: "location.north.fill", primary: true) { showCap = true }
            ActionTile(title: "ENREGISTRER", systemImage: "bookmark") { saveName = title; showSave = true }
            ShareLink(item: shareText) {
                VStack(spacing: 2) {
                    Image(systemName: "square.and.arrow.up").font(.system(size: 16, weight: .semibold))
                    Text("PARTAGER").font(AppFont.condensed(13)).tracking(0.8)
                }
                .frame(maxWidth: .infinity, minHeight: 52)
                .foregroundStyle(Theme.text)
                .background(Theme.card, in: RoundedRectangle(cornerRadius: 12))
                .overlay(RoundedRectangle(cornerRadius: 12).stroke(Theme.stroke, lineWidth: 1))
            }
            .buttonStyle(.plain)
        }
    }
}

/// Navigation au cap : flèche orientée vers la cible selon le compas de l'appareil.
struct CapView: View {
    let target: CLLocationCoordinate2D
    let title: String
    @Environment(AppState.self) private var app
    @Environment(LocationService.self) private var location
    @Environment(\.dismiss) private var dismiss

    init(target: CLLocationCoordinate2D, title: String) {
        self.target = target
        self.title = title
    }

    var body: some View {
        let here = location.location?.coordinate
        let bearing = here.map { Geo.bearing($0, target) }
        let rel = (bearing ?? 0) - (location.heading ?? 0)
        VStack(spacing: 24) {
            HStack {
                Text("CAP AZIMUT").font(AppFont.condensed(18)).tracking(1)
                Spacer()
                Button { dismiss() } label: {
                    Image(systemName: "xmark").font(.system(size: 16, weight: .semibold))
                        .frame(width: 44, height: 44).background(Theme.control, in: Circle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Fermer")
            }
            Text(title).font(AppFont.condensed(28)).frame(maxWidth: .infinity, alignment: .leading)
            Spacer()
            ZStack {
                Circle().stroke(Theme.stroke, lineWidth: 2)
                ForEach(0..<72) { i in
                    Rectangle().fill(i % 18 == 0 ? Theme.text : Theme.dim)
                        .frame(width: 2, height: i % 18 == 0 ? 14 : 6)
                        .offset(y: -128)
                        .rotationEffect(.degrees(Double(i) * 5 - (location.heading ?? 0)))
                }
                Image(systemName: "location.north.fill")
                    .font(.system(size: 110))
                    .foregroundStyle(here == nil ? Theme.dim : Theme.accent)
                    .rotationEffect(.degrees(rel))
                    .animation(.easeOut(duration: 0.2), value: rel)
            }
            .frame(width: 270, height: 270)
            .accessibilityHidden(true)
            Spacer()
            if let here, let bearing {
                HStack(spacing: 6) {
                    StatCell(title: "DISTANCE", value: Fmt.distance(Geo.distance(here, target)), accent: true)
                    StatCell(title: "AZIMUT \(app.northRef.letter)", value: "\(Int(app.bearing(bearing, at: here).rounded()))°")
                    StatCell(title: "MILLIÈMES", value: "\(Geo.mils(app.bearing(bearing, at: here)))")
                }
                Text("Azimut vrai. Convergence grille : \(String(format: "%+.1f", Geo.gridConvergence(here)))°")
                    .font(AppFont.mono(10.5)).foregroundStyle(Theme.muted)
            } else {
                Text("Position indisponible : autorisez la localisation pour suivre le cap.")
                    .font(AppFont.body(15)).foregroundStyle(Theme.muted).multilineTextAlignment(.center)
            }
        }
        .padding(20)
        .foregroundStyle(Theme.text)
        .background(Theme.bg.ignoresSafeArea())
    }
}
