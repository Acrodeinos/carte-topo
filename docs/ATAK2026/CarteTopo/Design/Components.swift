import SwiftUI

// MARK: - Surfaces

struct PanelStyle: ViewModifier {
    var radius: CGFloat = 12
    var fill: Color = Theme.panel
    func body(content: Content) -> some View {
        content
            .background(fill, in: RoundedRectangle(cornerRadius: radius, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: radius, style: .continuous).stroke(Theme.stroke, lineWidth: 1))
    }
}

extension View {
    func panel(radius: CGFloat = 12, fill: Color = Theme.panel) -> some View {
        modifier(PanelStyle(radius: radius, fill: fill))
    }
}

/// Feuille inférieure aux coins arrondis 22 pt avec poignée, comme dans la maquette.
struct BottomSheet<Content: View>: View {
    var fill: Color = Theme.bg
    @ViewBuilder var content: Content
    var body: some View {
        VStack(spacing: 0) {
            SheetHandle().padding(.top, 8).padding(.bottom, 6)
            content
        }
        .padding(.horizontal, 16)
        .frame(maxWidth: .infinity, alignment: .top)
        .background(
            UnevenRoundedRectangle(topLeadingRadius: 22, topTrailingRadius: 22, style: .continuous)
                .fill(fill)
                .overlay(
                    UnevenRoundedRectangle(topLeadingRadius: 22, topTrailingRadius: 22, style: .continuous)
                        .stroke(Theme.stroke, lineWidth: 1)
                )
                .ignoresSafeArea(edges: .bottom)
        )
    }
}

struct SheetHandle: View {
    var body: some View {
        Capsule().fill(Theme.handle).frame(width: 40, height: 5)
    }
}

struct SectionLabel: View {
    let text: String
    var body: some View {
        Text(text)
            .font(AppFont.mono(11))
            .tracking(1)
            .foregroundStyle(Theme.muted)
            .frame(maxWidth: .infinity, alignment: .leading)
    }
}

// MARK: - Buttons

struct MapIconButton<Icon: View>: View {
    let label: String
    var size: CGFloat = 48
    let action: () -> Void
    @ViewBuilder var icon: Icon
    var body: some View {
        Button(action: action) {
            icon
                .frame(width: size, height: size)
                .panel()
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label)
    }
}

struct PrimaryButton: View {
    let title: String
    var height: CGFloat = 46
    var busy = false
    let action: () -> Void
    var body: some View {
        Button(action: action) {
            ZStack {
                if busy { ProgressView().tint(Theme.bg) } else {
                    Text(title).font(AppFont.condensed(16)).tracking(1)
                }
            }
            .frame(maxWidth: .infinity, minHeight: height)
            .background(Theme.accent, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
            .foregroundStyle(Theme.bg)
        }
        .buttonStyle(.plain)
        .disabled(busy)
    }
}

/// Bouton d'action vertical (icône + libellé) de la fiche point.
struct ActionTile: View {
    let title: String
    let systemImage: String
    var primary = false
    let action: () -> Void
    var body: some View {
        Button(action: action) {
            VStack(spacing: 2) {
                Image(systemName: systemImage).font(.system(size: 16, weight: .semibold))
                Text(title).font(AppFont.condensed(13)).tracking(0.8)
            }
            .frame(maxWidth: .infinity, minHeight: 52)
            .foregroundStyle(primary ? Theme.bg : Theme.text)
            .background(primary ? Theme.accent : Theme.card, in: RoundedRectangle(cornerRadius: 12, style: .continuous))
            .overlay(RoundedRectangle(cornerRadius: 12).stroke(primary ? .clear : Theme.stroke, lineWidth: 1))
        }
        .buttonStyle(.plain)
    }
}

// MARK: - Controls

/// Interrupteur 52×32 ambre.
struct TopoToggle: View {
    @Binding var isOn: Bool
    let label: String
    var body: some View {
        Button { withAnimation(.snappy(duration: 0.18)) { isOn.toggle() } } label: {
            ZStack(alignment: isOn ? .trailing : .leading) {
                Capsule().fill(isOn ? Theme.accent : Theme.stroke)
                Circle().fill(isOn ? Theme.bg : Theme.muted).frame(width: 26, height: 26).padding(3)
            }
            .frame(width: 52, height: 32)
        }
        .buttonStyle(.plain)
        .accessibilityLabel(label)
        .accessibilityValue(isOn ? "activé" : "désactivé")
        .accessibilityAddTraits(.isToggle)
    }
}

/// Contrôle segmenté plein (sélection = fond ambre).
struct SegmentedBar<T: Hashable>: View {
    let options: [T]
    @Binding var selection: T
    var title: (T) -> String
    var font: Font = AppFont.mono(11.5)
    var height: CGFloat = 34
    var fill: Color = Theme.card
    var body: some View {
        HStack(spacing: 4) {
            ForEach(options, id: \.self) { opt in
                let on = opt == selection
                Button { selection = opt } label: {
                    Text(title(opt))
                        .font(font)
                        .lineLimit(1)
                        .minimumScaleFactor(0.7)
                        .frame(maxWidth: .infinity, minHeight: height)
                        .background(on ? Theme.accent : .clear, in: RoundedRectangle(cornerRadius: 8, style: .continuous))
                        .foregroundStyle(on ? Theme.bg : Theme.textSecondary)
                }
                .buttonStyle(.plain)
                .accessibilityAddTraits(on ? .isSelected : [])
            }
        }
        .padding(4)
        .background(fill, in: RoundedRectangle(cornerRadius: 10, style: .continuous))
    }
}

/// Puce à contour (sélection = bord ambre, fond ambre sombre).
struct OutlineChip: View {
    let title: String
    let selected: Bool
    var height: CGFloat = 32
    var font: Font = AppFont.mono(12)
    let action: () -> Void
    var body: some View {
        Button(action: action) {
            Text(title)
                .font(font)
                .lineLimit(1)
                .minimumScaleFactor(0.7)
                .frame(maxWidth: .infinity, minHeight: height)
                .foregroundStyle(selected ? Theme.accent : Theme.textSecondary)
                .background(selected ? Theme.accentDeep : Theme.card, in: RoundedRectangle(cornerRadius: 8))
                .overlay(RoundedRectangle(cornerRadius: 8).stroke(selected ? Theme.accent : Theme.stroke, lineWidth: 1))
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(selected ? .isSelected : [])
    }
}

/// Case à cocher compacte (options d'impression).
struct CheckChip: View {
    let title: String
    @Binding var isOn: Bool
    var round = false
    var body: some View {
        Button { isOn.toggle() } label: {
            HStack(spacing: 6) {
                RoundedRectangle(cornerRadius: round ? 8 : 3)
                    .strokeBorder(isOn ? Theme.accent : Theme.handle, lineWidth: 2)
                    .background(RoundedRectangle(cornerRadius: round ? 8 : 3).fill(isOn ? Theme.accent : .clear))
                    .frame(width: 14, height: 14)
                Text(title).font(AppFont.body(12.5)).foregroundStyle(Theme.text).lineLimit(1).minimumScaleFactor(0.8)
                Spacer(minLength: 0)
            }
            .padding(.horizontal, 8)
            .frame(minHeight: 34)
            .background(Theme.card, in: RoundedRectangle(cornerRadius: 8))
            .overlay(RoundedRectangle(cornerRadius: 8).stroke(isOn ? Theme.accent : Theme.handle, lineWidth: 1))
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(isOn ? .isSelected : [])
    }
}

struct InfoPill: View {
    let text: String
    var color: Color = Theme.text
    var body: some View {
        Text(text)
            .font(AppFont.mono(11))
            .foregroundStyle(color)
            .padding(.horizontal, 8).padding(.vertical, 4)
            .background(Theme.control, in: RoundedRectangle(cornerRadius: 6))
    }
}

struct StatCell: View {
    let title: String
    let value: String
    var accent = false
    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Text(title).font(AppFont.condensed(11, .semibold)).foregroundStyle(Theme.muted)
            Text(value).font(AppFont.mono(13)).foregroundStyle(accent ? Theme.accent : Theme.text)
                .lineLimit(1).minimumScaleFactor(0.7)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.horizontal, 8).padding(.vertical, 6)
        .background(Theme.card, in: RoundedRectangle(cornerRadius: 8))
    }
}

// MARK: - Glyphs

/// Flèche nord bicolore + « N ».
struct NorthGlyph: View {
    var body: some View {
        VStack(spacing: 0) {
            Canvas { ctx, size in
                let w = size.width, h = size.height
                var up = Path(); up.move(to: CGPoint(x: w / 2, y: 0)); up.addLine(to: CGPoint(x: w * 0.78, y: h / 2)); up.addLine(to: CGPoint(x: w * 0.22, y: h / 2)); up.closeSubpath()
                var dn = Path(); dn.move(to: CGPoint(x: w / 2, y: h)); dn.addLine(to: CGPoint(x: w * 0.78, y: h / 2)); dn.addLine(to: CGPoint(x: w * 0.22, y: h / 2)); dn.closeSubpath()
                ctx.fill(up, with: .color(Theme.accent))
                ctx.fill(dn, with: .color(Theme.dim))
            }
            .frame(width: 18, height: 22)
            Text("N").font(AppFont.condensed(10)).foregroundStyle(Theme.text)
        }
    }
}

/// Réticule central ambre avec halo sombre.
struct Crosshair: View {
    var body: some View {
        Canvas { ctx, size in
            let c = CGPoint(x: size.width / 2, y: size.height / 2)
            var ring = Path(); ring.addEllipse(in: CGRect(x: c.x - 14, y: c.y - 14, width: 28, height: 28))
            var ticks = Path()
            for (a, b) in [((0.0, -26.0), (0.0, -12.0)), ((0.0, 12.0), (0.0, 26.0)), ((-26.0, 0.0), (-12.0, 0.0)), ((12.0, 0.0), (26.0, 0.0))] {
                ticks.move(to: CGPoint(x: c.x + a.0, y: c.y + a.1)); ticks.addLine(to: CGPoint(x: c.x + b.0, y: c.y + b.1))
            }
            let halo = StrokeStyle(lineWidth: 4, lineCap: .round)
            ctx.stroke(ring, with: .color(Color(hex: 0x1F1D1A, opacity: 0.35)), style: halo)
            ctx.stroke(ticks, with: .color(Color(hex: 0x1F1D1A, opacity: 0.35)), style: halo)
            ctx.stroke(ring, with: .color(Theme.accent), style: StrokeStyle(lineWidth: 2))
            ctx.stroke(ticks, with: .color(Theme.accent), style: StrokeStyle(lineWidth: 2, lineCap: .round))
            ctx.fill(Path(ellipseIn: CGRect(x: c.x - 1.8, y: c.y - 1.8, width: 3.6, height: 3.6)), with: .color(Theme.accent))
        }
        .frame(width: 56, height: 56)
        .allowsHitTesting(false)
        .accessibilityHidden(true)
    }
}

struct Attribution: View {
    let text: String
    var body: some View {
        Text(text)
            .font(AppFont.mono(8.5))
            .foregroundStyle(Color(hex: 0x333333))
            .padding(.horizontal, 6).padding(.vertical, 2)
            .background(Color.white.opacity(0.85), in: RoundedRectangle(cornerRadius: 4))
    }
}
