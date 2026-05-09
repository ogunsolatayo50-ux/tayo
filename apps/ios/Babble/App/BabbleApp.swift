import SwiftUI
import UserNotifications

@main
struct BabbleApp: App {
    @StateObject private var appState = AppState()
    @UIApplicationDelegateAdaptor(AppDelegate.self) var delegate

    var body: some Scene {
        WindowGroup {
            RootView()
                .environmentObject(appState)
                .preferredColorScheme(appState.colorScheme)
                .environment(\.locale, Locale(identifier: appState.languageCode))
        }
    }
}

// MARK: - App Delegate

final class AppDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {

    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
    ) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        configureAppearance()
        return true
    }

    func application(
        _ application: UIApplication,
        didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data
    ) {
        let token = deviceToken.map { String(format: "%02x", $0) }.joined()
        NotificationCenter.default.post(name: .deviceTokenReceived, object: token)
    }

    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        willPresent notification: UNNotification,
        withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
    ) {
        completionHandler([.banner, .sound, .badge])
    }

    func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        didReceive response: UNNotificationResponse,
        withCompletionHandler completionHandler: @escaping () -> Void
    ) {
        let userInfo = response.notification.request.content.userInfo
        NotificationCenter.default.post(name: .pushNotificationTapped, object: userInfo)
        completionHandler()
    }

    // Quick actions (app icon long-press)
    func application(
        _ application: UIApplication,
        performActionFor shortcutItem: UIApplicationShortcutItem,
        completionHandler: @escaping (Bool) -> Void
    ) {
        NotificationCenter.default.post(name: .quickActionTriggered, object: shortcutItem.type)
        completionHandler(true)
    }

    private func configureAppearance() {
        let accent = UIColor(named: "AccentColor") ?? UIColor(red: 0.165, green: 0.624, blue: 0.839, alpha: 1)
        UINavigationBar.appearance().tintColor = accent
        UITabBar.appearance().tintColor = accent
    }
}

// MARK: - Notification Names

extension Notification.Name {
    static let deviceTokenReceived  = Notification.Name("babble.deviceTokenReceived")
    static let pushNotificationTapped = Notification.Name("babble.pushNotificationTapped")
    static let quickActionTriggered = Notification.Name("babble.quickActionTriggered")
    static let userDidLogout        = Notification.Name("babble.userDidLogout")
}
