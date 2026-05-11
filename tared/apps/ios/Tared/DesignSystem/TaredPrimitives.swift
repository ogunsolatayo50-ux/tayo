import SwiftUI

struct TaredScreen<Content: View>: View {
    let content: Content

    init(@ViewBuilder content: () -> Content) {
        self.content = content()
    }

    var body: some View {
        ZStack {
            LinearGradient(
                colors: [
                    TaredTheme.Colors.backgroundPrimary,
                    TaredTheme.Colors.backgroundSecondary
                ],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
            .ignoresSafeArea()

            content
                .padding(TaredTheme.Spacing.md)
        }
        .foregroundStyle(TaredTheme.Colors.textPrimary)
    }
}

struct TaredGlassCard<Content: View>: View {
    let content: Content

    init(@ViewBuilder content: () -> Content) {
        self.content = content()
    }

    var body: some View {
        content
            .padding(TaredTheme.Spacing.md)
            .background(TaredTheme.Colors.surfacePrimary.opacity(0.72))
            .clipShape(RoundedRectangle(cornerRadius: TaredTheme.Radius.card, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: TaredTheme.Radius.card, style: .continuous)
                    .stroke(TaredTheme.Colors.borderSoft, lineWidth: 1)
            }
            .shadow(color: TaredTheme.Colors.accentPrimary.opacity(0.12), radius: 24, x: 0, y: 12)
    }
}

struct TaredPrimaryButton: View {
    let title: String
    let systemImage: String
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Label(title, systemImage: systemImage)
                .font(.system(.headline, design: .rounded).weight(.semibold))
                .frame(maxWidth: .infinity)
                .padding(.vertical, 14)
                .background(TaredTheme.Colors.accentPrimary)
                .foregroundStyle(TaredTheme.Colors.backgroundPrimary)
                .clipShape(RoundedRectangle(cornerRadius: TaredTheme.Radius.control, style: .continuous))
        }
        .accessibilityIdentifier("tared.primaryButton.\(title)")
    }
}

struct TaredPlaceholderRow: View {
    let title: String
    let subtitle: String
    let systemImage: String

    var body: some View {
        HStack(spacing: TaredTheme.Spacing.md) {
            Image(systemName: systemImage)
                .font(.title3)
                .frame(width: 42, height: 42)
                .background(TaredTheme.Colors.surfaceRaised)
                .clipShape(Circle())
                .foregroundStyle(TaredTheme.Colors.accentPrimary)

            VStack(alignment: .leading, spacing: 3) {
                Text(title)
                    .font(.headline)
                    .foregroundStyle(TaredTheme.Colors.textPrimary)
                Text(subtitle)
                    .font(TaredTheme.Typography.caption)
                    .foregroundStyle(TaredTheme.Colors.textSecondary)
            }

            Spacer()
        }
    }
}

private struct TaredFieldModifier: ViewModifier {
    func body(content: Content) -> some View {
        content
            .padding(.horizontal, TaredTheme.Spacing.md)
            .padding(.vertical, 12)
            .background(TaredTheme.Colors.surfaceRaised.opacity(0.86))
            .clipShape(RoundedRectangle(cornerRadius: TaredTheme.Radius.control, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: TaredTheme.Radius.control, style: .continuous)
                    .stroke(TaredTheme.Colors.borderSoft, lineWidth: 1)
            }
            .foregroundStyle(TaredTheme.Colors.textPrimary)
    }
}

extension View {
    func taredFieldStyle() -> some View {
        modifier(TaredFieldModifier())
    }
}
