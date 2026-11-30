import SwiftUI
import UniformTypeIdentifiers

/// Fichier de sauvegarde (repères + réglages) pour le sélecteur de fichiers iOS
/// (iPhone, iCloud Drive, Google Drive, OneDrive…).
struct BackupDocument: FileDocument {
    static var readableContentTypes: [UTType] { [.json] }
    var data: Data
    init(data: Data) { self.data = data }
    init(configuration: ReadConfiguration) throws {
        guard let d = configuration.file.regularFileContents else { throw CocoaError(.fileReadCorruptFile) }
        data = d
    }
    func fileWrapper(configuration: WriteConfiguration) throws -> FileWrapper { FileWrapper(regularFileWithContents: data) }
}

/// Onglet RÉGLAGES : repères, affichage, sauvegarde, carte, appareil, stockage, sources.
struct SettingsScreen: View {
    @Environment(AppState.self) private var app
    @Environment(LocationService.self) private var location
    @Environment(OfflineManager.self) private var offline
    @State private var confirmCache = false
    @State private var confirmPoints = false
    @State private var showMarkers = false
    @State private var exportDoc: BackupDocument?
    @State private var showExporter = false
    @State private var showImporter = false
    @State private var backupMessage: String?

    private func prepareBackup() {
        do {
            exportDoc = BackupDocument(data: try app.backupData())
            showExporter = true
        } catch { backupMessage = "Sauvegarde impossible : \(error.localizedDescription)" }
    }

    private func restore(_ result: Result<URL, Error>) {
        do {
            let url = try result.get()
            let ok = url.startAccessingSecurityScopedResource()
            defer { if ok { url.stopAccessingSecurityScopedResource() } }
            let added = try app.restore(from: Data(contentsOf: url))
            backupMessage = "Sauvegarde restaurée · \(added) repère(s) ajouté(s)"
        } catch {
            backupMessage = "Fichier non reconnu : ce n’est pas une sauvegarde Carte Topo."
        }
    }

    var body: some View {
        @Bindable var app = app
        ScrollView {
            VStack(spacing: 18) {
                VStack(alignment: .leading, spacing: 2) {
                    Text("PARAMÈTRES").font(AppFont.mono(11)).tracking(1).foregroundStyle(Theme.muted)
                    Text("Réglages").font(AppFont.condensed(34)).tracking(0.5)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 4)

                section("REPÈRES") {
                    row("Repères sauvegardés", app.waypoints.isEmpty ? "aucun repère · posez-en avec le pin de la carte" : "\(app.waypoints.count) repère(s)") {
                        smallButton("OUVRIR") { showMarkers = true }
                    }
                }

                section("AFFICHAGE") {
                    row("Mode nuit", "noir et rouge · préserve la vision nocturne") {
                        TopoToggle(isOn: $app.nightMode, label: "Mode nuit")
                    }
                }

                section("SAUVEGARDE") {
                    row("Enregistrer repères et réglages", "fichier .json · choisissez iCloud Drive pour le cloud") {
                        smallButton("EXPORTER") { prepareBackup() }
                    }
                    row("Restaurer une sauvegarde", "ajoute les repères, remplace les réglages") {
                        smallButton("IMPORTER") { showImporter = true }
                    }
                    if let msg = backupMessage {
                        Text(msg).font(AppFont.mono(10.5)).foregroundStyle(Theme.accent)
                            .frame(maxWidth: .infinity, alignment: .leading)
                    }
                }

                section("CARTE") {
                    row("Grille MGRS / UTM", "carroyage adaptatif, fuseaux 30 à 32") { TopoToggle(isOn: $app.showGrid, label: "Grille MGRS") }
                    row("Repères terrain", "\(app.waypoints.count) point(s) enregistré(s)") { TopoToggle(isOn: $app.showPOI, label: "Repères terrain") }
                }

                section("APPAREIL") {
                    row("Écran toujours allumé", "évite la mise en veille pendant la navigation") {
                        TopoToggle(isOn: $app.keepAwake, label: "Écran toujours allumé")
                    }
                    row("Localisation", location.authorized ? "autorisée" : location.denied ? "refusée · à changer dans Réglages iOS" : "demandée au premier appui sur « Ma position »") {
                        if location.status == .notDetermined {
                            smallButton("AUTORISER") { location.requestAccess() }
                        } else if location.denied, let url = URL(string: UIApplication.openSettingsURLString) {
                            Link("OUVRIR", destination: url)
                                .font(AppFont.condensed(14)).tracking(0.8).foregroundStyle(Theme.bg)
                                .padding(.horizontal, 14).frame(height: 36)
                                .background(Theme.accent, in: RoundedRectangle(cornerRadius: 10))
                        } else {
                            Image(systemName: "checkmark").foregroundStyle(Theme.accent).font(.system(size: 16, weight: .bold))
                        }
                    }
                }

                section("STOCKAGE") {
                    row("Cartes hors ligne", "\(offline.regions.count) zone(s) · \(ByteCountFormatter.string(fromByteCount: offline.cacheBytes, countStyle: .file))") {
                        smallButton("VIDER") { confirmCache = true }
                    }
                    row("Repères enregistrés", "\(app.waypoints.count) point(s)") {
                        smallButton("SUPPRIMER") { confirmPoints = true }.disabled(app.waypoints.isEmpty)
                    }
                }

                section("SOURCES") {
                    Text("Cartes, relief LiDAR HD, cadastre (PCI), altimétrie (RGE ALTI) et adresses : © IGN, Géoplateforme, données ouvertes (Licence Ouverte Etalab 2.0).")
                        .font(AppFont.body(13)).foregroundStyle(Theme.textSecondary)
                        .frame(maxWidth: .infinity, alignment: .leading)
                    Text("Carte Topo \(Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "1.0")")
                        .font(AppFont.mono(10.5)).foregroundStyle(Theme.muted)
                        .frame(maxWidth: .infinity, alignment: .leading)
                }
            }
            .padding(.horizontal, 12)
            .padding(.top, 8)
            .padding(.bottom, Layout.tabBar + 20)
        }
        .scrollIndicators(.hidden)
        .background(Theme.bg.ignoresSafeArea())
        .foregroundStyle(Theme.text)
        .onAppear { offline.refreshSize() }
        .fileExporter(isPresented: $showExporter, document: exportDoc, contentType: .json,
                      defaultFilename: "CarteTopo-sauvegarde-\(Date().formatted(.iso8601.year().month().day()))") { result in
            if case .success = result { backupMessage = "Sauvegarde enregistrée · \(app.waypoints.count) repère(s)" }
        }
        .fileImporter(isPresented: $showImporter, allowedContentTypes: [.json]) { restore($0) }
        .sheet(isPresented: $showMarkers) {
            // toucher un repère : retour sur la carte, centrée dessus
            MarkerList { w in
                showMarkers = false
                app.focusRequest = w.position
                app.tab = .map
            }
            .presentationDetents([.medium, .large])
            .presentationBackground(Theme.bg)
            .presentationCornerRadius(22)
            .presentationDragIndicator(.hidden)
        }
        .confirmationDialog("Vider le cache de tuiles ?", isPresented: $confirmCache, titleVisibility: .visible) {
            Button("Supprimer toutes les cartes hors ligne", role: .destructive) { Task { await offline.clearCache() } }
        } message: { Text("Les zones téléchargées seront effacées de l’iPhone.") }
        .confirmationDialog("Supprimer tous les repères ?", isPresented: $confirmPoints, titleVisibility: .visible) {
            Button("Supprimer \(app.waypoints.count) repère(s)", role: .destructive) { app.waypoints.removeAll() }
        } message: { Text("Cette action est définitive.") }
    }

    private func section<C: View>(_ title: String, @ViewBuilder _ content: () -> C) -> some View {
        VStack(spacing: 8) {
            SectionLabel(text: title)
            VStack(spacing: 8) { content() }
                .padding(12)
                .background(Theme.card, in: RoundedRectangle(cornerRadius: 14))
                .overlay(RoundedRectangle(cornerRadius: 14).stroke(Theme.stroke, lineWidth: 1))
        }
    }

    private func row<T: View>(_ title: String, _ subtitle: String, @ViewBuilder trailing: () -> T) -> some View {
        HStack(spacing: 12) {
            VStack(alignment: .leading, spacing: 0) {
                Text(title).font(AppFont.body(15, .medium))
                Text(subtitle).font(AppFont.mono(10.5)).foregroundStyle(Theme.muted)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            trailing()
        }
        .frame(minHeight: 44)
    }

    private func smallButton(_ title: String, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(title).font(AppFont.condensed(13)).tracking(0.8).foregroundStyle(Theme.accent)
                .padding(.horizontal, 12).frame(height: 34)
                .background(Theme.control, in: RoundedRectangle(cornerRadius: 9))
        }
        .buttonStyle(.plain)
    }
}
