import SwiftUI

@main
struct CarteTopoApp: App {
    @State private var app = AppState()
    @State private var location = LocationService()
    @State private var offline = OfflineManager()

    var body: some Scene {
        WindowGroup {
            RootView()
                .environment(app)
                .environment(location)
                .environment(offline)
                .preferredColorScheme(.dark)
                .tint(Theme.accent)
                // pas de demande GPS au lancement : elle s'affiche au premier appui sur « Ma position »
                .onAppear { location.resumeIfAuthorized() }
        }
    }
}

struct RootView: View {
    @Environment(AppState.self) private var app
    @Environment(LocationService.self) private var location

    var body: some View {
        content
            // mode nuit : on reconstruit toute l'interface (couleurs, carte, marqueurs)
            .id(app.nightMode)
            .tint(Theme.accent)
            .onChange(of: location.declination) { _, d in app.deviceDeclination = d }
    }

    private var content: some View {
        ZStack(alignment: .bottom) {
            Group {
                switch app.tab {
                case .map: MapScreen()
                case .settings: SettingsScreen()
                case .export: ExportScreen()
                case .offline: OfflineScreen()
                case .layers: LayersScreen()
                }
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)

            TopoTabBar()
        }
        .background(Theme.bg)
        .ignoresSafeArea(.keyboard)
    }
}

/// Barre d'onglets à 5 entrées (icône + libellé condensé), ambre pour l'onglet actif.
struct TopoTabBar: View {
    @Environment(AppState.self) private var app

    var body: some View {
        HStack(spacing: 2) {
            ForEach(AppTab.allCases) { tab in
                let active = app.tab == tab
                Button {
                    if tab != .map { app.marking = false }
                    app.tab = tab
                } label: {
                    VStack(spacing: 3) {
                        Image(systemName: tab.icon).font(.system(size: 19, weight: .regular)).frame(height: 22)
                        Text(tab.title).font(AppFont.condensed(11.5, .semibold)).tracking(0.6).lineLimit(1).minimumScaleFactor(0.8)
                    }
                    .frame(maxWidth: .infinity, minHeight: 48)
                    .foregroundStyle(active ? Theme.accent : Theme.muted)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(active ? .isSelected : [])
            }
        }
        .padding(.horizontal, 4)
        .padding(.top, 8)
        .background(Theme.bg.ignoresSafeArea(edges: .bottom))
        .overlay(alignment: .top) { Rectangle().fill(Theme.stroke).frame(height: 1) }
    }
}

/// Hauteur de la barre d'onglets hors zone de sécurité.
enum Layout {
    static let tabBar: CGFloat = 62
}
