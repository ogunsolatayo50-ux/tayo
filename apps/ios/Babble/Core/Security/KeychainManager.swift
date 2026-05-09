import Foundation
import Security
import LocalAuthentication

// MARK: - Keychain Manager

final class KeychainManager {
    static let shared = KeychainManager()
    private init() {}

    private let service = "com.babble.app"

    // MARK: - Save

    func save(_ value: String, forKey key: String, requiresBiometric: Bool = false) throws {
        guard let data = value.data(using: .utf8) else { throw KeychainError.invalidData }

        var query: [CFString: Any] = [
            kSecClass:       kSecClassGenericPassword,
            kSecAttrService: service,
            kSecAttrAccount: key,
            kSecValueData:   data
        ]

        if requiresBiometric {
            let access = SecAccessControlCreateWithFlags(
                nil,
                kSecAttrAccessibleWhenUnlockedThisDeviceOnly,
                .biometryCurrentSet,
                nil
            )
            query[kSecAttrAccessControl] = access
        } else {
            query[kSecAttrAccessible] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        }

        // Delete existing before saving
        SecItemDelete(query as CFDictionary)
        let status = SecItemAdd(query as CFDictionary, nil)
        guard status == errSecSuccess else { throw KeychainError.saveFailed(status) }
    }

    func save(_ data: Data, forKey key: String) throws {
        var query: [CFString: Any] = [
            kSecClass:       kSecClassGenericPassword,
            kSecAttrService: service,
            kSecAttrAccount: key,
            kSecValueData:   data,
            kSecAttrAccessible: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        ]
        SecItemDelete(query as CFDictionary)
        let status = SecItemAdd(query as CFDictionary, nil)
        guard status == errSecSuccess else { throw KeychainError.saveFailed(status) }
    }

    // MARK: - Read

    func read(forKey key: String) throws -> String {
        let query: [CFString: Any] = [
            kSecClass:            kSecClassGenericPassword,
            kSecAttrService:      service,
            kSecAttrAccount:      key,
            kSecReturnData:       true,
            kSecMatchLimit:       kSecMatchLimitOne
        ]
        var result: AnyObject?
        let status = SecItemCopyMatching(query as CFDictionary, &result)
        guard status == errSecSuccess, let data = result as? Data,
              let string = String(data: data, encoding: .utf8)
        else { throw KeychainError.notFound }
        return string
    }

    func readData(forKey key: String) throws -> Data {
        let query: [CFString: Any] = [
            kSecClass:       kSecClassGenericPassword,
            kSecAttrService: service,
            kSecAttrAccount: key,
            kSecReturnData:  true,
            kSecMatchLimit:  kSecMatchLimitOne
        ]
        var result: AnyObject?
        let status = SecItemCopyMatching(query as CFDictionary, &result)
        guard status == errSecSuccess, let data = result as? Data else { throw KeychainError.notFound }
        return data
    }

    // MARK: - Delete

    func delete(forKey key: String) {
        let query: [CFString: Any] = [
            kSecClass:       kSecClassGenericPassword,
            kSecAttrService: service,
            kSecAttrAccount: key
        ]
        SecItemDelete(query as CFDictionary)
    }

    // MARK: - Biometric

    func authenticateWithBiometric(reason: String) async -> Bool {
        let context = LAContext()
        var error: NSError?
        guard context.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: &error) else {
            return false
        }
        do {
            return try await context.evaluatePolicy(
                .deviceOwnerAuthenticationWithBiometrics,
                localizedReason: reason
            )
        } catch {
            return false
        }
    }
}

// MARK: - Token Store

protocol TokenStore {
    func getAccessToken() throws -> String
    func getRefreshToken() throws -> String
    func saveTokens(access: String, refresh: String) throws
    func clearTokens()
}

final class KeychainTokenStore: TokenStore {
    static let shared = KeychainTokenStore()
    private let keychain = KeychainManager.shared
    private let accessKey = "babble.accessToken"
    private let refreshKey = "babble.refreshToken"
    private init() {}

    func getAccessToken() throws -> String { try keychain.read(forKey: accessKey) }
    func getRefreshToken() throws -> String { try keychain.read(forKey: refreshKey) }

    func saveTokens(access: String, refresh: String) throws {
        try keychain.save(access, forKey: accessKey)
        try keychain.save(refresh, forKey: refreshKey)
    }

    func clearTokens() {
        keychain.delete(forKey: accessKey)
        keychain.delete(forKey: refreshKey)
    }
}

// MARK: - Errors

enum KeychainError: LocalizedError {
    case saveFailed(OSStatus), notFound, invalidData

    var errorDescription: String? {
        switch self {
        case .saveFailed(let s): return "Keychain save failed: \(s)"
        case .notFound:          return "Keychain item not found"
        case .invalidData:       return "Invalid keychain data"
        }
    }
}

// MARK: - Keys

extension KeychainManager {
    enum Key {
        static let accessToken  = "babble.accessToken"
        static let refreshToken = "babble.refreshToken"
        static let userId       = "babble.userId"
        static let privateKey   = "babble.e2e.privateKey"
    }
}
