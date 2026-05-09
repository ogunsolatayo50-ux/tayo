import XCTest
import CryptoKit
@testable import Babble

final class EncryptionTests: XCTestCase {

    let service = EncryptionService.shared

    // MARK: - Key Generation

    func testGenerateKeyPairReturnsDifferentKeys() {
        let kp1 = service.generateIdentityKeyPair()
        let kp2 = service.generateIdentityKeyPair()
        XCTAssertNotEqual(kp1.privateKey, kp2.privateKey)
        XCTAssertNotEqual(kp1.publicKey, kp2.publicKey)
    }

    func testKeyPairPublicKeyLength() {
        let kp = service.generateIdentityKeyPair()
        XCTAssertEqual(kp.publicKey.count, 32) // Curve25519 public key = 32 bytes
    }

    // MARK: - Encrypt / Decrypt Round-trip

    func testEncryptDecryptRoundTrip() throws {
        let kp = service.generateIdentityKeyPair()
        let sessionKey = try service.deriveSessionKey(
            myPrivateKeyData: kp.privateKey,
            theirPublicKeyData: kp.publicKey,
            context: "test"
        )
        let plaintext = "Hello, Babble! 🔐"
        let payload = try service.encrypt(plaintext: plaintext, key: sessionKey)
        let decrypted = try service.decrypt(payload: payload, key: sessionKey)
        XCTAssertEqual(decrypted, plaintext)
    }

    func testEncryptProducesUniqueIVs() throws {
        let kp = service.generateIdentityKeyPair()
        let key = try service.deriveSessionKey(myPrivateKeyData: kp.privateKey, theirPublicKeyData: kp.publicKey, context: "test")
        let p1 = try service.encrypt(plaintext: "same", key: key)
        let p2 = try service.encrypt(plaintext: "same", key: key)
        XCTAssertNotEqual(p1.iv, p2.iv)
        XCTAssertNotEqual(p1.ciphertext, p2.ciphertext)
    }

    func testDecryptWithWrongKeyFails() throws {
        let kp1 = service.generateIdentityKeyPair()
        let kp2 = service.generateIdentityKeyPair()
        let key1 = try service.deriveSessionKey(myPrivateKeyData: kp1.privateKey, theirPublicKeyData: kp1.publicKey, context: "c1")
        let key2 = try service.deriveSessionKey(myPrivateKeyData: kp2.privateKey, theirPublicKeyData: kp2.publicKey, context: "c2")
        let payload = try service.encrypt(plaintext: "secret", key: key1)
        XCTAssertThrowsError(try service.decrypt(payload: payload, key: key2))
    }

    // MARK: - Private Key Backup

    func testPrivateKeyBackupRoundTrip() throws {
        let kp = service.generateIdentityKeyPair()
        let password = "strong-password-123"
        let backup = try service.savePrivateKey(kp.privateKey, password: password)
        let recovered = try service.loadPrivateKey(backup: backup, password: password)
        XCTAssertEqual(recovered, kp.privateKey)
    }

    func testPrivateKeyBackupFailsWithWrongPassword() throws {
        let kp = service.generateIdentityKeyPair()
        let backup = try service.savePrivateKey(kp.privateKey, password: "correct")
        XCTAssertThrowsError(try service.loadPrivateKey(backup: backup, password: "wrong"))
    }
}
