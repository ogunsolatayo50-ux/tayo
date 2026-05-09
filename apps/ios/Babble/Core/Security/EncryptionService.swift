import Foundation
import CryptoKit
import Security

// MARK: - E2E Encryption Service
// Signal Protocol-inspired: X25519 ECDH + AES-256-GCM + HKDF

final class EncryptionService {
    static let shared = EncryptionService()
    private init() {}

    // MARK: - Key Generation

    func generateIdentityKeyPair() -> (publicKey: Data, privateKey: Data) {
        let privateKey = Curve25519.KeyAgreement.PrivateKey()
        return (privateKey.publicKey.rawRepresentation, privateKey.rawRepresentation)
    }

    func generateEphemeralKeyPair() -> (publicKey: Data, privateKey: Data) {
        generateIdentityKeyPair()
    }

    // MARK: - Session Key Derivation (ECDH + HKDF)

    func deriveSessionKey(
        myPrivateKeyData: Data,
        theirPublicKeyData: Data,
        context: String
    ) throws -> SymmetricKey {
        let privateKey = try Curve25519.KeyAgreement.PrivateKey(rawRepresentation: myPrivateKeyData)
        let publicKey = try Curve25519.KeyAgreement.PublicKey(rawRepresentation: theirPublicKeyData)
        let sharedSecret = try privateKey.sharedSecretFromKeyAgreement(with: publicKey)

        let salt = "babble-hkdf-salt-\(context)".data(using: .utf8)!
        let info = "babble-session-\(context)".data(using: .utf8)!
        return sharedSecret.hkdfDerivedSymmetricKey(
            using: SHA256.self,
            salt: salt,
            sharedInfo: info,
            outputByteCount: 32
        )
    }

    // MARK: - Message Encryption (AES-256-GCM)

    func encrypt(plaintext: String, key: SymmetricKey) throws -> EncryptedPayload {
        guard let data = plaintext.data(using: .utf8) else { throw EncryptionError.invalidInput }
        let nonce = AES.GCM.Nonce()
        let sealed = try AES.GCM.seal(data, using: key, nonce: nonce)
        return EncryptedPayload(
            ciphertext: sealed.ciphertext.base64EncodedString(),
            iv: Data(nonce).base64EncodedString(),
            tag: sealed.tag.base64EncodedString()
        )
    }

    func decrypt(payload: EncryptedPayload, key: SymmetricKey) throws -> String {
        guard
            let ciphertext = Data(base64Encoded: payload.ciphertext),
            let ivData = Data(base64Encoded: payload.iv),
            let tag = Data(base64Encoded: payload.tag),
            let nonce = try? AES.GCM.Nonce(data: ivData)
        else { throw EncryptionError.invalidPayload }

        let box = try AES.GCM.SealedBox(nonce: nonce, ciphertext: ciphertext, tag: tag)
        let decrypted = try AES.GCM.open(box, using: key)
        guard let string = String(data: decrypted, encoding: .utf8) else {
            throw EncryptionError.invalidPayload
        }
        return string
    }

    // MARK: - Secure Key Storage

    func savePrivateKey(_ keyData: Data, password: String) throws -> EncryptedKeyBackup {
        let salt = SymmetricKey(size: .bits256)
        let saltData = withUnsafeBytes(of: salt) { Data($0) }
        let derivedKey = try deriveKeyFromPassword(password, salt: saltData)

        let nonce = AES.GCM.Nonce()
        let sealed = try AES.GCM.seal(keyData, using: derivedKey, nonce: nonce)

        return EncryptedKeyBackup(
            encrypted: sealed.ciphertext.base64EncodedString(),
            iv: Data(nonce).base64EncodedString(),
            tag: sealed.tag.base64EncodedString(),
            salt: saltData.base64EncodedString()
        )
    }

    func loadPrivateKey(backup: EncryptedKeyBackup, password: String) throws -> Data {
        guard
            let saltData = Data(base64Encoded: backup.salt),
            let ciphertext = Data(base64Encoded: backup.encrypted),
            let ivData = Data(base64Encoded: backup.iv),
            let tag = Data(base64Encoded: backup.tag),
            let nonce = try? AES.GCM.Nonce(data: ivData)
        else { throw EncryptionError.invalidPayload }

        let derivedKey = try deriveKeyFromPassword(password, salt: saltData)
        let box = try AES.GCM.SealedBox(nonce: nonce, ciphertext: ciphertext, tag: tag)
        return try AES.GCM.open(box, using: derivedKey)
    }

    private func deriveKeyFromPassword(_ password: String, salt: Data) throws -> SymmetricKey {
        guard let passwordData = password.data(using: .utf8) else { throw EncryptionError.invalidInput }
        // Use PBKDF2-SHA256
        var derivedKey = [UInt8](repeating: 0, count: 32)
        let status = salt.withUnsafeBytes { saltPtr in
            passwordData.withUnsafeBytes { pwPtr in
                CCKeyDerivationPBKDF(
                    CCPBKDFAlgorithm(kCCPBKDF2),
                    pwPtr.baseAddress, passwordData.count,
                    saltPtr.baseAddress, salt.count,
                    CCPseudoRandomAlgorithm(kCCPRFHmacAlgSHA256),
                    100_000,
                    &derivedKey, derivedKey.count
                )
            }
        }
        guard status == kCCSuccess else { throw EncryptionError.keyDerivationFailed }
        return SymmetricKey(data: derivedKey)
    }
}

// MARK: - Models

struct EncryptedPayload: Codable {
    let ciphertext: String
    let iv: String
    let tag: String
}

struct EncryptedKeyBackup: Codable {
    let encrypted: String
    let iv: String
    let tag: String
    let salt: String
}

// MARK: - Errors

enum EncryptionError: LocalizedError {
    case invalidInput, invalidPayload, keyDerivationFailed, unsupportedAlgorithm

    var errorDescription: String? {
        switch self {
        case .invalidInput:       return "Invalid encryption input"
        case .invalidPayload:     return "Could not decrypt message"
        case .keyDerivationFailed: return "Key derivation failed"
        case .unsupportedAlgorithm: return "Unsupported algorithm"
        }
    }
}
