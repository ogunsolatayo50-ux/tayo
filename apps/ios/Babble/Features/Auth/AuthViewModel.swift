import Foundation
import Combine
import SwiftUI

@MainActor
final class AuthViewModel: ObservableObject {
    @Published var identifier = ""
    @Published var password = ""
    @Published var fullName = ""
    @Published var phoneNumber = ""
    @Published var username = ""
    @Published var otp = ""
    @Published var isLoading = false
    @Published var errorMessage: String?
    @Published var otpSent = false
    @Published var showPassword = false

    private let authService = AuthService.shared
    var onLoginSuccess: ((User, String, String) -> Void)?

    // MARK: - Login

    func login() async {
        guard validate(identifier: identifier) else { return }
        isLoading = true; errorMessage = nil
        do {
            let response = try await authService.login(identifier: identifier.trimmingCharacters(in: .whitespaces), password: password.isEmpty ? nil : password)
            onLoginSuccess?(response.user, response.accessToken, response.refreshToken)
        } catch {
            errorMessage = (error as? LocalizedError)?.errorDescription ?? error.localizedDescription
        }
        isLoading = false
    }

    // MARK: - Signup

    func signup() async {
        guard !fullName.trimmingCharacters(in: .whitespaces).isEmpty else {
            errorMessage = "Enter your full name"; return
        }
        guard validatePhone(phoneNumber) else { return }
        isLoading = true; errorMessage = nil
        do {
            let response = try await authService.signup(
                fullName: fullName.trimmingCharacters(in: .whitespaces),
                phoneNumber: phoneNumber.trimmingCharacters(in: .whitespaces),
                username: username.isEmpty ? nil : username.trimmingCharacters(in: .whitespaces),
                password: password.isEmpty ? nil : password
            )
            onLoginSuccess?(response.user, response.accessToken, response.refreshToken)
        } catch {
            errorMessage = (error as? LocalizedError)?.errorDescription ?? error.localizedDescription
        }
        isLoading = false
    }

    // MARK: - OTP

    func sendOTP() async {
        guard validatePhone(phoneNumber) else { return }
        isLoading = true; errorMessage = nil
        do {
            try await authService.sendOTP(phoneNumber: phoneNumber.trimmingCharacters(in: .whitespaces))
            otpSent = true
        } catch {
            errorMessage = (error as? LocalizedError)?.errorDescription ?? error.localizedDescription
        }
        isLoading = false
    }

    func verifyOTP() async {
        guard otp.count == 6 else { errorMessage = "Enter the 6-digit code"; return }
        isLoading = true; errorMessage = nil
        do {
            let response = try await authService.verifyOTP(
                phoneNumber: phoneNumber.trimmingCharacters(in: .whitespaces),
                otp: otp
            )
            onLoginSuccess?(response.user, response.accessToken, response.refreshToken)
        } catch {
            errorMessage = (error as? LocalizedError)?.errorDescription ?? error.localizedDescription
        }
        isLoading = false
    }

    // MARK: - Biometric

    func loginWithBiometric() async {
        let authenticated = await KeychainManager.shared.authenticateWithBiometric(reason: "Log in to Babble")
        guard authenticated else { errorMessage = "Biometric authentication failed"; return }
        // Token is already stored; restore session
        if authService.restoreSession() != nil {
            NotificationCenter.default.post(name: .userDidLogout, object: nil)
        }
    }

    // MARK: - Validation

    private func validate(identifier: String) -> Bool {
        let trimmed = identifier.trimmingCharacters(in: .whitespaces)
        if trimmed.isEmpty { errorMessage = "Enter your phone number or username"; return false }
        return true
    }

    private func validatePhone(_ phone: String) -> Bool {
        let trimmed = phone.trimmingCharacters(in: .whitespaces)
        let e164 = #"^\+[1-9]\d{6,14}$"#
        guard NSPredicate(format: "SELF MATCHES %@", e164).evaluate(with: trimmed) else {
            errorMessage = "Enter a valid phone number (e.g. +2348012345678)"
            return false
        }
        return true
    }
}
