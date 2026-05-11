import SwiftUI

struct LoginView: View {
    let onLogin: () -> Void
    let onShowSignup: () -> Void

    var body: some View {
        TaredScreen {
            VStack(spacing: TaredTheme.Spacing.lg) {
                Spacer()

                VStack(spacing: TaredTheme.Spacing.sm) {
                    Text("Tared")
                        .font(TaredTheme.Typography.title)
                    Text("Unladen Communication")
                        .font(TaredTheme.Typography.sectionTitle)
                        .foregroundStyle(TaredTheme.Colors.textSecondary)
                }

                TaredGlassCard {
                    VStack(spacing: TaredTheme.Spacing.md) {
                        Text("Welcome back")
                            .font(TaredTheme.Typography.sectionTitle)
                        Text("Login wiring arrives with the approved auth task.")
                            .font(TaredTheme.Typography.body)
                            .foregroundStyle(TaredTheme.Colors.textSecondary)
                            .multilineTextAlignment(.center)
                        TaredPrimaryButton(title: "Preview Shell", systemImage: "arrow.right.circle.fill", action: onLogin)
                        Button("Create alpha account", action: onShowSignup)
                            .foregroundStyle(TaredTheme.Colors.accentPrimary)
                    }
                }

                Spacer()
            }
        }
        .navigationBarHidden(true)
    }
}

#Preview {
    LoginView(onLogin: {}, onShowSignup: {})
}

