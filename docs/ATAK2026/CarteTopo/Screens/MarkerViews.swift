import MapKit
import SwiftUI

/// Marqueur en cours de création (`existing == nil`) ou de modification.
struct MarkerDraft: Identifiable {
    let id = UUID()
    var position: Coord
    var existing: Waypoint?
}

/// Fiche d'un marqueur : légende, type, coordonnées, suppression.
/// Les marqueurs sont enregistrés sur l'iPhone (etat.json), sans limite de nombre.
struct MarkerEditor: View {
    let draft: MarkerDraft
    let onOpenPoint: (CLLocationCoordinate2D) -> Void

    @Environment(AppState.self) private var app
    @Environment(\.dismiss) private var dismiss
    @State private var legend: String
    @State private var kind: WaypointKind
    @FocusState private var focused: Bool

    init(draft: MarkerDraft, onOpenPoint: @escaping (CLLocationCoordinate2D) -> Void) {
        self.draft = draft
        self.onOpenPoint = onOpenPoint
        _legend = State(initialValue: draft.existing?.name ?? "")
        _kind = State(initialValue: draft.existing?.kind ?? .point)
    }

    private var isNew: Bool { draft.existing == nil }

    var body: some View {
        VStack(spacing: 12) {
            SheetHandle().padding(.top, 8)
            HStack(alignment: .firstTextBaseline) {
                Text(isNew ? "Nouveau marqueur" : "Marqueur").font(AppFont.condensed(26))
                Spacer()
                Text("\(app.waypoints.count) enregistré(s)").font(AppFont.mono(10.5)).foregroundStyle(Theme.muted)
            }

            VStack(alignment: .leading, spacing: 4) {
                Text("LÉGENDE").font(AppFont.condensed(12, .semibold)).tracking(0.6).foregroundStyle(Theme.muted)
                TextField("", text: $legend, prompt: Text("Ex. : point de rendez-vous, gué, poste d’observation").foregroundStyle(Theme.dim))
                    .font(AppFont.body(16))
                    .focused($focused)
                    .submitLabel(.done)
                    .onSubmit(save)
                    .padding(.horizontal, 12).frame(height: 44)
                    .background(Theme.card, in: RoundedRectangle(cornerRadius: 10))
                    .overlay(RoundedRectangle(cornerRadius: 10).stroke(focused ? Theme.accent : Theme.stroke, lineWidth: 1))
            }

            ScrollView(.horizontal, showsIndicators: false) {
                HStack(spacing: 6) {
                    ForEach(WaypointKind.allCases) { k in
                        Button { kind = k } label: {
                            Label(k.label, systemImage: k.symbol)
                                .font(AppFont.body(13, .medium))
                                .padding(.horizontal, 10).frame(height: 34)
                                .foregroundStyle(kind == k ? Theme.accent : Theme.textSecondary)
                                .background(kind == k ? Theme.accentDeep : Theme.card, in: RoundedRectangle(cornerRadius: 8))
                                .overlay(RoundedRectangle(cornerRadius: 8).stroke(kind == k ? Theme.accent : Theme.stroke, lineWidth: 1))
                        }
                        .buttonStyle(.plain)
                        .accessibilityAddTraits(kind == k ? .isSelected : [])
                    }
                }
            }

            Text("\(app.coordFormat.rawValue) · \(app.coordFormat.format(draft.position.cl))")
                .font(AppFont.mono(12)).foregroundStyle(Theme.textSecondary)
                .frame(maxWidth: .infinity, alignment: .leading)

            PrimaryButton(title: isNew ? "ENREGISTRER LE MARQUEUR" : "ENREGISTRER", height: 44, action: save)

            if let w = draft.existing {
                HStack(spacing: 8) {
                    ActionTile(title: "FICHE DU POINT", systemImage: "info.circle") { onOpenPoint(w.position.cl) }
                    ActionTile(title: "SUPPRIMER", systemImage: "trash") {
                        app.waypoints.removeAll { $0.id == w.id }
                        dismiss()
                    }
                }
            }
            Spacer(minLength: 0)
        }
        .padding(.horizontal, 16)
        .foregroundStyle(Theme.text)
        .onAppear { if isNew { focused = true } }
    }

    private func save() {
        let text = legend.trimmingCharacters(in: .whitespacesAndNewlines)
        let name = text.isEmpty ? "Marqueur \(app.waypoints.count + (isNew ? 1 : 0))" : text
        if let w = draft.existing, let i = app.waypoints.firstIndex(where: { $0.id == w.id }) {
            app.waypoints[i].name = name
            app.waypoints[i].kind = kind
        } else {
            app.addWaypoint(name, kind: kind, at: draft.position.cl, altitude: nil)
            // altitude complétée en arrière-plan
            let id = app.waypoints.last?.id, c = draft.position.cl
            Task {
                if let z = await IGNServices.elevation(c), let i = app.waypoints.firstIndex(where: { $0.id == id }) {
                    app.waypoints[i].altitude = z
                }
            }
        }
        dismiss()
    }
}

/// Liste de tous les marqueurs (toucher = centrer la carte, glisser = supprimer).
struct MarkerList: View {
    let onSelect: (Waypoint) -> Void
    @Environment(AppState.self) private var app
    @Environment(LocationService.self) private var location
    @State private var filter = ""

    init(onSelect: @escaping (Waypoint) -> Void) { self.onSelect = onSelect }

    private var items: [Waypoint] {
        let f = filter.trimmingCharacters(in: .whitespaces)
        let all = app.waypoints.sorted { $0.created > $1.created }
        return f.isEmpty ? all : all.filter { $0.name.localizedCaseInsensitiveContains(f) }
    }

    var body: some View {
        VStack(spacing: 10) {
            SheetHandle().padding(.top, 8)
            HStack(alignment: .firstTextBaseline) {
                Text("Marqueurs").font(AppFont.condensed(26))
                Spacer()
                Text("\(app.waypoints.count)").font(AppFont.mono(12)).foregroundStyle(Theme.accent)
            }
            .padding(.horizontal, 16)
            TextField("", text: $filter, prompt: Text("Filtrer par légende").foregroundStyle(Theme.dim))
                .font(AppFont.body(15))
                .padding(.horizontal, 12).frame(height: 40)
                .background(Theme.card, in: RoundedRectangle(cornerRadius: 10))
                .padding(.horizontal, 16)
            if app.waypoints.isEmpty {
                Text("Aucun marqueur. Touchez le pin sur la carte, puis la carte, pour en poser un.")
                    .font(AppFont.body(14)).foregroundStyle(Theme.muted).padding(16)
                Spacer()
            } else {
                List {
                    ForEach(items) { w in
                        Button { onSelect(w) } label: {
                            HStack(spacing: 10) {
                                Image(systemName: w.kind.symbol).font(.system(size: 12, weight: .bold)).foregroundStyle(Theme.accent)
                                    .frame(width: 24, height: 24)
                                    .overlay(RoundedRectangle(cornerRadius: 4).stroke(Theme.accent, lineWidth: 2))
                                VStack(alignment: .leading, spacing: 1) {
                                    Text(w.name).font(AppFont.body(15, .semibold)).foregroundStyle(Theme.text).lineLimit(2)
                                    Text(app.coordFormat.format(w.position.cl) + (w.altitude.map { " · \(Fmt.altitude($0))" } ?? ""))
                                        .font(AppFont.mono(10.5)).foregroundStyle(Theme.muted).lineLimit(1)
                                }
                                Spacer(minLength: 4)
                                if let u = location.location?.coordinate {
                                    Text(Fmt.distance(Geo.distance(u, w.position.cl))).font(AppFont.mono(11)).foregroundStyle(Theme.textSecondary)
                                }
                            }
                        }
                        .listRowBackground(Theme.card)
                    }
                    .onDelete { idx in
                        let ids = idx.map { items[$0].id }
                        app.waypoints.removeAll { ids.contains($0.id) }
                    }
                }
                .listStyle(.plain)
                .scrollContentBackground(.hidden)
            }
        }
        .foregroundStyle(Theme.text)
    }
}
