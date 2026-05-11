import SwiftUI

struct SignupView: View {
    let onSignup: () -> Void
    let onShowLogin: () -> Void

    var body: some View {
        TaredScreen {
            VStack(spacing: TaredTheme.Spacing.lg) {
                Spacer()

                TaredGlassCard {
                    VStack(spacing: TaredTheme.Spacing.md) {
                        Text("Create Tared account")
                            .font(TaredTheme.Typography.sectionTitle)
                        Text("Signup fields and secure session storage arrive with the approved auth task.")
                            .font(TaredTheme.Typography.body)
                            .foregroundStyle(TaredTheme.Colors.textSecondary)
                            .multilineTextAlignment(.center)
                        TaredPrimaryButton(title: "Preview App", systemImage: "sparkles", action: onSignup)
                        Button("I already have an account", action: onShowLogin)
                            .foregroundStyle(TaredTheme.Colors.accentPrimary)
                    }
                }

                Spacer()
            }
        }
    }
}

#Preview {
    SignupView(onSignup: {}, onShowLogin: {})
}

