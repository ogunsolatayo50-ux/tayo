import Foundation
import Security

struct StoredTaredSession {
    let token: String
    let userId: String?
    let deviceId: String?
}

final class TaredSessionStore {
    private let service = "com.tared.alpha.session"
    private let account = "current"

    func save(token: String, userId: String?, deviceId: String?) {
        let payload = StoredPayload(token: token, userId: userId, deviceId: deviceId)
        guard let data = try? JSONEncoder().encode(payload) else {
            return
        }

        delete()

        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
            kSecValueData as String: data,
            kSecAttrAccessible as String: kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        ]

        SecItemAdd(query as CFDictionary, nil)
    }

    func load() -> StoredTaredSession? {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne
        ]

        var item: CFTypeRef?
        let status = SecItemCopyMatching(query as CFDictionary, &item)

        guard status == errSecSuccess, let data = item as? Data else {
            return nil
        }

        guard let payload = try? JSONDecoder().decode(StoredPayload.self, from: data) else {
            return nil
        }

        return StoredTaredSession(token: payload.token, userId: payload.userId, deviceId: payload.deviceId)
    }

    func delete() {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account
        ]

        SecItemDelete(query as CFDictionary)
    }
}

private struct StoredPayload: Codable {
    let token: String
    let userId: String?
    let deviceId: String?
}
