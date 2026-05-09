import Foundation

final class AuthService {
    static let shared = AuthService()
    private let api = APIClient.shared
    private let tokenStore = KeychainTokenStore.shared
    private let keychain = KeychainManager.shared

    private init() {}

    // MARK: - Session

    func restoreSession() -> User? {
        guard (try? tokenStore.getAccessToken()) != nil else { return nil }
        guard let data = UserDefaults.standard.data(forKey: "babble.currentUser"),
              let user = try? JSONDecoder.babble.decode(User.self, from: data)
        else { return nil }
        return user
    }

    func saveSession(user: User, accessToken: String, refreshToken: String) {
        try? tokenStore.saveTokens(access: accessToken, refresh: refreshToken)
        UserDefaults.standard.set(try? JSONEncoder.babble.encode(user), forKey: "babble.currentUser")
        UserDefaults.standard.set(user.id, forKey: "babble.userId")
    }

    func clearSession() {
        tokenStore.clearTokens()
        UserDefaults.standard.removeObject(forKey: "babble.currentUser")
        UserDefaults.standard.removeObject(forKey: "babble.userId")
    }

    // MARK: - Auth Endpoints

    func login(identifier: String, password: String?) async throws -> AuthResponse {
        struct Body: Encodable { let identifier: String; let password: String? }
        return try await api.request(
            Endpoint("/auth/login", method: .post, body: Body(identifier: identifier, password: password), requiresAuth: false)
        )
    }

    func signup(fullName: String, phoneNumber: String, username: String?, password: String?) async throws -> AuthResponse {
        struct Body: Encodable { let fullName: String; let phoneNumber: String; let username: String?; let password: String? }
        return try await api.request(
            Endpoint("/auth/signup", method: .post, body: Body(fullName: fullName, phoneNumber: phoneNumber, username: username, password: password), requiresAuth: false)
        )
    }

    func sendOTP(phoneNumber: String) async throws {
        struct Body: Encodable { let phoneNumber: String }
        try await api.requestEmpty(
            Endpoint("/auth/otp/send", method: .post, body: Body(phoneNumber: phoneNumber), requiresAuth: false)
        )
    }

    func verifyOTP(phoneNumber: String, otp: String) async throws -> AuthResponse {
        struct Body: Encodable { let phoneNumber: String; let otp: String }
        return try await api.request(
            Endpoint("/auth/otp/verify", method: .post, body: Body(phoneNumber: phoneNumber, otp: otp), requiresAuth: false)
        )
    }

    func logout() async throws {
        try await api.requestEmpty(Endpoint("/auth/logout", method: .delete))
    }

    func refreshTokens() async throws {
        guard let userId = UserDefaults.standard.string(forKey: "babble.userId"),
              let refresh = try? tokenStore.getRefreshToken()
        else { throw APIError.unauthorized }
        struct Body: Encodable { let userId: String; let refreshToken: String }
        struct TokenResponse: Decodable { let accessToken: String; let refreshToken: String }
        let resp: TokenResponse = try await api.request(
            Endpoint("/auth/refresh", method: .post, body: Body(userId: userId, refreshToken: refresh), requiresAuth: false)
        )
        try tokenStore.saveTokens(access: resp.accessToken, refresh: resp.refreshToken)
    }
}
