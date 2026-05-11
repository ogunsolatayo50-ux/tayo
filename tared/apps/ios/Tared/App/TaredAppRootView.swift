import SwiftUI

struct TaredAppRootView: View {
    @StateObject private var appModel = TaredAppModel()
    @State private var authMode: AuthMode = .login
    @State private var selectedTab: AppTab = .chats

    var body: some View {
        Group {
            if appModel.isAuthenticated {
                TabView(selection: $selectedTab) {
                    ForEach(AppTab.allCases) { tab in
                        NavigationStack {
                            tab.rootView
                                .navigationTitle(tab.title)
                        }
                        .tabItem {
                            Label(tab.title, systemImage: tab.systemImage)
                        }
                        .tag(tab)
                    }
                }
                .tint(TaredTheme.Colors.accentPrimary)
            } else {
                NavigationStack {
                    switch authMode {
                    case .login:
                        LoginView(
                            onShowSignup: { authMode = .signup }
                        )
                    case .signup:
                        SignupView(
                            onShowLogin: { authMode = .login }
                        )
                    }
                }
            }
        }
        .environmentObject(appModel)
        .task {
            await appModel.restoreSession()
        }
    }
}

private enum AuthMode {
    case login
    case signup
}

#Preview {
    TaredAppRootView()
}
