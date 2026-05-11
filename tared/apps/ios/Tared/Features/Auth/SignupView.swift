import SwiftUI

struct SignupView: View {
    let onShowLogin: () -> Void
    @EnvironmentObject private var appModel: TaredAppModel
    @State private var displayName = ""
    @State private var email = ""
    @State private var password = ""

    var body: some View {
        TaredScreen {
            VStack(spacing: TaredTheme.Spacing.lg) {
                Spacer()

                TaredGlassCard {
                    VStack(spacing: TaredTheme.Spacing.md) {
                        Text("Create Tared account")
                            .font(TaredTheme.Typography.sectionTitle)
                        TextField("Display name", text: $displayName)
                            .textContentType(.name)
                            .taredFieldStyle()
                        TextField("Email", text: $email)
                            .textInputAutocapitalization(.never)
                            .keyboardType(.emailAddress)
                            .textContentType(.username)
                            .taredFieldStyle()
                        SecureField("Password", text: $password)
                            .textContentType(.newPassword)
                            .taredFieldStyle()
                        if let errorMessage = appModel.errorMessage {
                            Text(errorMessage)
                                .font(TaredTheme.Typography.caption)
                                .foregroundStyle(TaredTheme.Colors.accentSecondary)
                                .multilineTextAlignment(.center)
                        }
                        TaredPrimaryButton(
                            title: appModel.isLoading ? "Creating..." : "Create account",
                            systemImage: "sparkles"
                        ) {
                            Task {
                                await appModel.signup(email: email, password: password, displayName: displayName)
                            }
                        }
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
    SignupView(onShowLogin: {})
        .environmentObject(TaredAppModel())
}
