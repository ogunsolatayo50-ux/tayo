import SwiftUI

struct TaredAppRootView: View {
    @State private var isAuthenticated = false
    @State private var authMode: AuthMode = .login
    @State private var selectedTab: AppTab = .chats

    var body: some View {
        Group {
            if isAuthenticated {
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
                            onLogin: { isAuthenticated = true },
                            onShowSignup: { authMode = .signup }
                        )
                    case .signup:
                        SignupView(
                            onSignup: { isAuthenticated = true },
                            onShowLogin: { authMode = .login }
                        )
                    }
                }
            }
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

