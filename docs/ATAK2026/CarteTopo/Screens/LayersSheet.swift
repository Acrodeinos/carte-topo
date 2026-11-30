import SwiftUI

/// Onglet CALQUES : fonds de carte, coordonnées, azimuts et nord de référence.
struct LayersScreen: View {
    @Environment(AppState.self) private var app

    private var northHelp: String {
        switch app.northRef {
        case .trueNorth: return "Azimuts par rapport au nord géographique (lettre V)."
        case .grid: return "Azimuts par rapport au quadrillage UTM/MGRS de la carte (lettre G)."
        case .magnetic:
            let src = app.deviceDeclination != nil ? "mesurée par la boussole de l’iPhone" : "saisie ci-dessous"
            return "Azimuts boussole (lettre M). Déclinaison \(String(format: "%+.1f", app.declination))° \(src)."
        }
    }

    var body: some View {
        @Bindable var app = app
        ScrollView {
            VStack(spacing: 18) {
                VStack(alignment: .leading, spacing: 2) {
                    Text("CARTE & MESURES").font(AppFont.mono(11)).tracking(1).foregroundStyle(Theme.muted)
                    Text("Calques").font(AppFont.condensed(34)).tracking(0.5)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 4)

                section("CALQUES · DU HAUT VERS LE BAS") {
                    ForEach($app.layers) { $setting in LayerCard(setting: $setting) }
                }

                section("COORDONNÉES") {
                    SegmentedBar(options: CoordFormat.allCases, selection: $app.coordFormat, title: \.rawValue)
                    note("Exemple : \(app.coordFormat.format(app.lastMapCenter.cl))")
                }

                section("AZIMUTS") {
                    SegmentedBar(options: AngleUnit.allCases, selection: $app.angleUnit, title: \.rawValue,
                                 font: AppFont.condensed(13, .semibold))
                    note("Millièmes OTAN : 6400 pour un tour complet.")
                }

                section("NORD DE RÉFÉRENCE") {
                    SegmentedBar(options: NorthRef.allCases, selection: $app.northRef, title: \.rawValue,
                                 font: AppFont.condensed(13, .semibold))
                    note(northHelp)
                    if app.northRef == .magnetic && app.deviceDeclination == nil {
                        Stepper(value: $app.manualDeclination, in: -30...30, step: 0.1) {
                            Text("Déclinaison saisie : \(String(format: "%+.1f", app.manualDeclination))°")
                                .font(AppFont.mono(12))
                        }
                    }
                }
            }
            .padding(.horizontal, 12)
            .padding(.top, 8)
            .padding(.bottom, Layout.tabBar + 20)
        }
        .scrollIndicators(.hidden)
        .background(Theme.bg.ignoresSafeArea())
        .foregroundStyle(Theme.text)
    }

    private func note(_ t: String) -> some View {
        Text(t).font(AppFont.mono(10.5)).foregroundStyle(Theme.muted).frame(maxWidth: .infinity, alignment: .leading)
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
}

/// Carte d'une couche (interrupteur + opacité), affichée dans l'onglet Réglages › CALQUES.
struct LayerCard: View {
    @Binding var setting: LayerSetting

    var body: some View {
        VStack(spacing: 4) {
            HStack(spacing: 10) {
                RoundedRectangle(cornerRadius: 6)
                    .fill(Color(uiColor: setting.layer.swatch))
                    .overlay(RoundedRectangle(cornerRadius: 6).stroke(Theme.handle, lineWidth: 1))
                    .frame(width: 28, height: 28)
                    .accessibilityHidden(true)
                VStack(alignment: .leading, spacing: 0) {
                    Text(setting.layer.label).font(AppFont.body(15, .semibold))
                    Text(setting.layer.subtitle).font(AppFont.mono(10.5)).foregroundStyle(Theme.muted)
                }
                .frame(maxWidth: .infinity, alignment: .leading)
                TopoToggle(isOn: $setting.on, label: "Afficher \(setting.layer.label)")
            }
            HStack(spacing: 10) {
                Text("OPACITÉ").font(AppFont.condensed(12, .semibold)).tracking(0.6).foregroundStyle(Theme.muted)
                Slider(value: Binding(get: { setting.opacity * 100 },
                                      set: { setting.opacity = $0 / 100; setting.on = true }),
                       in: 0...100, step: 5)
                    .tint(Theme.accent)
                    .accessibilityLabel("Opacité \(setting.layer.label)")
                Text(setting.on ? "\(Int((setting.opacity * 100).rounded())) %" : "off")
                    .font(AppFont.mono(12))
                    .foregroundStyle(setting.on ? Theme.accent : Theme.dim)
                    .frame(width: 40, alignment: .trailing)
            }
        }
        .padding(.horizontal, 12).padding(.vertical, 10)
        .background(Theme.control.opacity(0.5), in: RoundedRectangle(cornerRadius: 12))
        .overlay(RoundedRectangle(cornerRadius: 12).stroke(Theme.stroke, lineWidth: 1))
    }
}
