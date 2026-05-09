import SwiftUI

struct SettingsView: View {
    @EnvironmentObject private var appState: AppState
    @StateObject private var vm = SettingsViewModel()

    var body: some View {
        NavigationStack {
            Form {
                // Profile Section
                Section {
                    NavigationLink(destination: ProfileEditView()) {
                        HStack(spacing: 14) {
                            AsyncAvatarView(name: appState.currentUser?.fullName ?? "?", url: appState.currentUser?.avatarUrl, size: 56)
                            VStack(alignment: .leading, spacing: 4) {
                                Text(appState.currentUser?.fullName ?? "")
                                    .font(.headline)
                                Text(appState.currentUser?.phoneNumber ?? "")
                                    .font(.subheadline)
                                    .foregroundStyle(.secondary)
                                if let username = appState.currentUser?.username {
                                    Text("@\(username)")
                                        .font(.caption)
                                        .foregroundStyle(Color("Accent"))
                                }
                            }
                        }
                        .padding(.vertical, 6)
                    }
                }

                // Preferences
                Section("Preferences") {
                    NavigationLink(destination: LanguagePickerView()) {
                        LabeledContent("Language") {
                            Text(vm.currentLanguageLabel)
                                .foregroundStyle(.secondary)
                        }
                    }
                    Toggle("Notifications", isOn: $vm.notificationsEnabled)
                        .tint(Color("Accent"))
                    NavigationLink("Appearance") { AppearanceView() }
                }

                // Privacy & Security
                Section("Privacy & Security") {
                    NavigationLink("Privacy") { PrivacyView() }
                    NavigationLink("Security") { SecurityView() }
                    if vm.biometricAvailable {
                        Toggle(vm.biometricLabel, isOn: $vm.biometricEnabled)
                            .tint(Color("Accent"))
                    }
                }

                // About
                Section("About") {
                    LabeledContent("Version", value: vm.appVersion)
                    Link("Privacy Policy", destination: URL(string: "https://babble.app/privacy")!)
                    Link("Terms of Service", destination: URL(string: "https://babble.app/terms")!)
                }

                // Logout
                Section {
                    Button(role: .destructive) {
                        vm.showLogoutConfirm = true
                    } label: {
                        Label("Log Out", systemImage: "rectangle.portrait.and.arrow.right")
                    }
                }
            }
            .navigationTitle("Settings")
            .confirmationDialog("Are you sure?", isPresented: $vm.showLogoutConfirm) {
                Button("Log Out", role: .destructive) { appState.logout() }
                Button("Cancel", role: .cancel) {}
            }
        }
        .task { await vm.load() }
    }
}

// MARK: - ViewModel

@MainActor
final class SettingsViewModel: ObservableObject {
    @Published var notificationsEnabled = true
    @Published var biometricEnabled = false
    @Published var biometricAvailable = false
    @Published var biometricLabel = "Face ID"
    @Published var showLogoutConfirm = false

    private let settingsService = SettingsService.shared

    var currentLanguageLabel: String {
        LocaleConfig.language(for: settingsService.languageCode)?.label ?? "English"
    }

    var appVersion: String {
        let version = Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "1.0"
        let build = Bundle.main.infoDictionary?["CFBundleVersion"] as? String ?? "1"
        return "\(version) (\(build))"
    }

    func load() async {
        notificationsEnabled = settingsService.notificationsEnabled
        biometricEnabled = settingsService.biometricEnabled
        let (available, label) = BiometricHelper.availability()
        biometricAvailable = available
        biometricLabel = label
    }
}

// MARK: - Language Picker

struct LanguagePickerView: View {
    @EnvironmentObject private var appState: AppState
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        List(LocaleConfig.languages) { lang in
            Button {
                appState.updateLanguage(lang.code)
                dismiss()
            } label: {
                HStack {
                    Text(lang.flag)
                        .font(.title2)
                    VStack(alignment: .leading) {
                        Text(lang.label).foregroundStyle(.primary)
                        Text(lang.english).font(.caption).foregroundStyle(.secondary)
                    }
                    Spacer()
                    if lang.code == appState.languageCode {
                        Image(systemName: "checkmark").foregroundStyle(Color("Accent"))
                    }
                }
            }
        }
        .navigationTitle("Language")
    }
}

// MARK: - Biometric Helper

struct BiometricHelper {
    static func availability() -> (Bool, String) {
        let context = LAContext()
        var error: NSError?
        if context.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: &error) {
            let label = context.biometryType == .faceID ? "Face ID" : "Touch ID"
            return (true, label)
        }
        return (false, "Biometric")
    }
}

import LocalAuthentication

// MARK: - Placeholder views for navigation targets

struct ProfileEditView: View {
    var body: some View { ProfileView() }
}

struct AppearanceView: View {
    @EnvironmentObject private var appState: AppState
    var body: some View {
        Form {
            Picker("Theme", selection: Binding(
                get: { appState.colorScheme },
                set: { appState.colorScheme = $0 }
            )) {
                Text("System").tag(Optional<ColorScheme>.none)
                Text("Light").tag(Optional<ColorScheme>.some(.light))
                Text("Dark").tag(Optional<ColorScheme>.some(.dark))
            }
            .pickerStyle(.inline)
        }
        .navigationTitle("Appearance")
    }
}

struct PrivacyView: View {
    var body: some View {
        Form {
            Section("Last Seen") {
                Text("Who can see when I was last online")
            }
        }
        .navigationTitle("Privacy")
    }
}

struct SecurityView: View {
    var body: some View {
        Form {
            Section {
                Text("End-to-end encryption is always enabled.")
                    .foregroundStyle(.secondary)
            }
        }
        .navigationTitle("Security")
    }
}
