import SwiftUI

struct LoginView: View {
    let onShowSignup: () -> Void
    @EnvironmentObject private var appModel: TaredAppModel
    @State private var email = ""
    @State private var password = ""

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
                        TextField("Email", text: $email)
                            .textInputAutocapitalization(.never)
                            .keyboardType(.emailAddress)
                            .textContentType(.username)
                            .taredFieldStyle()
                        SecureField("Password", text: $password)
                            .textContentType(.password)
                            .taredFieldStyle()
                        if let errorMessage = appModel.errorMessage {
                            Text(errorMessage)
                                .font(TaredTheme.Typography.caption)
                                .foregroundStyle(TaredTheme.Colors.accentSecondary)
                                .multilineTextAlignment(.center)
                        }
                        TaredPrimaryButton(
                            title: appModel.isLoading ? "Signing in..." : "Sign in",
                            systemImage: "arrow.right.circle.fill"
                        ) {
                            Task {
                                await appModel.login(email: email, password: password)
                            }
                        }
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
    LoginView(onShowSignup: {})
        .environmentObject(TaredAppModel())
}
