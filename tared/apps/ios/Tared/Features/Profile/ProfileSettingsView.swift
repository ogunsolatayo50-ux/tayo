import SwiftUI

struct ProfileSettingsView: View {
    @EnvironmentObject private var appModel: TaredAppModel

    var body: some View {
        TaredScreen {
            VStack(spacing: TaredTheme.Spacing.md) {
                TaredGlassCard {
                    VStack(spacing: TaredTheme.Spacing.md) {
                        Image(systemName: "person.crop.circle.fill")
                            .font(.system(size: 72))
                            .foregroundStyle(TaredTheme.Colors.accentPrimary)
                        Text(appModel.currentUser?.displayName ?? "Tared Profile")
                            .font(TaredTheme.Typography.sectionTitle)
                        Text(appModel.currentUser?.email ?? "Settings, frames, and theme selection are scaffolded for later implementation.")
                            .font(TaredTheme.Typography.body)
                            .foregroundStyle(TaredTheme.Colors.textSecondary)
                            .multilineTextAlignment(.center)
                    }
                    .frame(maxWidth: .infinity)
                }

                TaredGlassCard {
                    VStack(spacing: TaredTheme.Spacing.md) {
                        TaredPlaceholderRow(title: "Dark Blue Futuristic", subtitle: "Default alpha theme", systemImage: "moon.stars.fill")
                        TaredPlaceholderRow(title: "Frame options", subtitle: "Premium identity styling arrives later", systemImage: "square.on.circle.fill")
                        TaredPrimaryButton(title: "Sign out", systemImage: "rectangle.portrait.and.arrow.right") {
                            Task {
                                await appModel.logout()
                            }
                        }
                    }
                }

                Spacer()
            }
        }
    }
}

#Preview {
    ProfileSettingsView()
        .environmentObject(TaredAppModel())
}
