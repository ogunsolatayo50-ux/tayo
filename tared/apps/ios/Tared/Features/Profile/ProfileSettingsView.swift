import SwiftUI

struct ProfileSettingsView: View {
    @EnvironmentObject private var appModel: TaredAppModel
    @State private var displayName = ""
    @State private var themePreference = "dark_blue_futuristic"

    private let themes = [
        TaredThemeOption(id: "dark_blue_futuristic", name: "Dark Blue Futuristic"),
        TaredThemeOption(id: "soft_light_luxury", name: "Soft Light Luxury"),
        TaredThemeOption(id: "dark_bronze_premium", name: "Dark Bronze Premium")
    ]

    var body: some View {
        TaredScreen {
            ScrollView {
                VStack(spacing: TaredTheme.Spacing.md) {
                    profileHeader
                    profileEditor
                    frameSelector
                    signOutCard
                }
            }
        }
        .task {
            syncLocalProfileFields()
            await appModel.loadFrames()
        }
        .onChange(of: appModel.currentUser) { _, _ in
            syncLocalProfileFields()
        }
    }

    private var profileHeader: some View {
        TaredGlassCard {
            VStack(spacing: TaredTheme.Spacing.md) {
                framedAvatar
                Text(appModel.currentUser?.displayName ?? "Tared Profile")
                    .font(TaredTheme.Typography.sectionTitle)
                Text(appModel.currentUser?.email ?? "Profile and privacy settings")
                    .font(TaredTheme.Typography.body)
                    .foregroundStyle(TaredTheme.Colors.textSecondary)
                    .multilineTextAlignment(.center)
            }
            .frame(maxWidth: .infinity)
        }
    }

    private var framedAvatar: some View {
        ZStack {
            Circle()
                .stroke(TaredTheme.Colors.accentPrimary.opacity(0.32), lineWidth: 8)
                .frame(width: 96, height: 96)
            Circle()
                .stroke(TaredTheme.Colors.accentSecondary.opacity(0.72), lineWidth: appModel.currentUser?.frameOptionId == nil ? 0 : 3)
                .frame(width: 108, height: 108)
            Image(systemName: "person.crop.circle.fill")
                .font(.system(size: 72))
                .foregroundStyle(TaredTheme.Colors.accentPrimary)
        }
    }

    private var profileEditor: some View {
        TaredGlassCard {
            VStack(alignment: .leading, spacing: TaredTheme.Spacing.md) {
                Text("Profile")
                    .font(TaredTheme.Typography.sectionTitle)
                TextField("Display name", text: $displayName)
                    .taredFieldStyle()

                Picker("Theme", selection: $themePreference) {
                    ForEach(themes) { theme in
                        Text(theme.name).tag(theme.id)
                    }
                }
                .pickerStyle(.segmented)
                .tint(TaredTheme.Colors.accentPrimary)

                TaredPrimaryButton(title: "Save profile", systemImage: "checkmark.circle.fill") {
                    Task {
                        await appModel.updateProfile(displayName: displayName, themePreference: themePreference)
                    }
                }
            }
        }
    }

    private var frameSelector: some View {
        TaredGlassCard {
            VStack(alignment: .leading, spacing: TaredTheme.Spacing.md) {
                HStack {
                    Text("Frames")
                        .font(TaredTheme.Typography.sectionTitle)
                    Spacer()
                    Button {
                        Task {
                            await appModel.loadFrames()
                        }
                    } label: {
                        Image(systemName: "arrow.clockwise")
                    }
                    .buttonStyle(.borderless)
                }

                ForEach(appModel.frames) { frame in
                    Button {
                        Task {
                            await appModel.setFrame(frame)
                        }
                    } label: {
                        HStack(spacing: TaredTheme.Spacing.md) {
                            Circle()
                                .stroke(frameAccent(for: frame), lineWidth: 3)
                                .frame(width: 42, height: 42)
                                .overlay {
                                    Image(systemName: "sparkle")
                                        .font(.caption)
                                        .foregroundStyle(frameAccent(for: frame))
                                }
                            VStack(alignment: .leading, spacing: 3) {
                                Text(frame.displayName)
                                    .font(.headline)
                                Text(frame.themeFamily.replacingOccurrences(of: "_", with: " "))
                                    .font(TaredTheme.Typography.caption)
                                    .foregroundStyle(TaredTheme.Colors.textSecondary)
                            }
                            Spacer()
                            if appModel.currentUser?.frameOptionId == frame.id {
                                Image(systemName: "checkmark.circle.fill")
                                    .foregroundStyle(TaredTheme.Colors.success)
                            }
                        }
                        .padding(TaredTheme.Spacing.sm)
                        .background(TaredTheme.Colors.surfaceRaised.opacity(0.55))
                        .clipShape(RoundedRectangle(cornerRadius: TaredTheme.Radius.control, style: .continuous))
                    }
                    .buttonStyle(.plain)
                }

                if appModel.frames.isEmpty {
                    Text("No frame options loaded yet.")
                        .font(TaredTheme.Typography.body)
                        .foregroundStyle(TaredTheme.Colors.textSecondary)
                }
            }
        }
    }

    private var signOutCard: some View {
        TaredGlassCard {
            TaredPrimaryButton(title: "Sign out", systemImage: "rectangle.portrait.and.arrow.right") {
                Task {
                    await appModel.logout()
                }
            }
        }
    }

    private func syncLocalProfileFields() {
        displayName = appModel.currentUser?.displayName ?? ""
        themePreference = appModel.currentUser?.themePreference ?? "dark_blue_futuristic"
    }

    private func frameAccent(for frame: TaredFrameOption) -> Color {
        switch frame.themeFamily {
        case "dark_bronze_premium":
            TaredTheme.Colors.accentSecondary
        case "soft_light_luxury":
            TaredTheme.Colors.textSecondary
        default:
            TaredTheme.Colors.accentPrimary
        }
    }
}

private struct TaredThemeOption: Identifiable {
    let id: String
    let name: String
}

#Preview {
    ProfileSettingsView()
        .environmentObject(TaredAppModel())
}
