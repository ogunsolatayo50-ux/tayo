import SwiftUI
import Combine

@MainActor
final class AppState: ObservableObject {
    @Published var isAuthenticated = false
    @Published var currentUser: User?
    @Published var languageCode: String = "en"
    @Published var colorScheme: ColorScheme? = nil
    @Published var deepLinkPath: String?

    private var cancellables = Set<AnyCancellable>()
    private let authService: AuthService
    private let settingsService: SettingsService

    init(
        authService: AuthService = .shared,
        settingsService: SettingsService = .shared
    ) {
        self.authService = authService
        self.settingsService = settingsService

        restoreSession()
        observeQuickActions()
        loadSettings()
    }

    // MARK: - Session

    func restoreSession() {
        if let user = authService.restoreSession() {
            currentUser = user
            isAuthenticated = true
        }
    }

    func login(user: User, accessToken: String, refreshToken: String) {
        authService.saveSession(user: user, accessToken: accessToken, refreshToken: refreshToken)
        currentUser = user
        isAuthenticated = true
    }

    func logout() {
        Task {
            try? await authService.logout()
            authService.clearSession()
            currentUser = nil
            isAuthenticated = false
            SocketManager.shared.disconnect()
        }
    }

    // MARK: - Settings

    private func loadSettings() {
        languageCode = settingsService.languageCode
        let theme = settingsService.themeCode
        colorScheme = theme == "dark" ? .dark : theme == "light" ? .light : nil
    }

    func updateLanguage(_ code: String) {
        languageCode = code
        settingsService.languageCode = code
    }

    // MARK: - Quick Actions

    private func observeQuickActions() {
        NotificationCenter.default.publisher(for: .quickActionTriggered)
            .receive(on: RunLoop.main)
            .sink { [weak self] notification in
                guard let type = notification.object as? String else { return }
                switch type {
                case "voiceMessage": self?.deepLinkPath = "/voice-record"
                case "newChat":      self?.deepLinkPath = "/new-chat"
                case "videoCall":    self?.deepLinkPath = "/calls"
                default: break
                }
            }
            .store(in: &cancellables)
    }
}
