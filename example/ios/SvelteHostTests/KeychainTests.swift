import LocalAuthentication
import Security
import XCTest

@testable import SvelteNative

final class KeychainTests: XCTestCase {
    private let key = "test-\(UUID().uuidString)"

    override func tearDown() async throws {
        try await Keychain.delete(key)
    }

    private func attributes() -> [String: Any] {
        var query = Keychain.query(key)
        query[kSecReturnAttributes as String] = true
        var attributes: CFTypeRef?
        XCTAssertEqual(SecItemCopyMatching(query as CFDictionary, &attributes), errSecSuccess)
        return attributes as? [String: Any] ?? [:]
    }

    func testKeepsValuesOnThisDeviceOnlyEvenOverAnOlderItem() async throws {
        var item = Keychain.query(key)
        item[kSecValueData as String] = Data("old".utf8)
        item[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlock
        XCTAssertEqual(SecItemAdd(item as CFDictionary, nil), errSecSuccess)
        try await Keychain.write("new", for: key)
        XCTAssertEqual(attributes()[kSecAttrAccessible as String] as? String, kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly as String)
        let value = try await Keychain.read(key)
        XCTAssertEqual(value, "new")
    }

    func testSharesValuesThroughTheAppGroup() async throws {
        let group = "group.com.example.SvelteHost"
        try await Keychain.write("shared", for: key, group: group)
        var query = Keychain.query(key, group: group)
        query[kSecReturnAttributes as String] = true
        var found: CFTypeRef?
        XCTAssertEqual(SecItemCopyMatching(query as CFDictionary, &found), errSecSuccess)
        XCTAssertEqual((found as? [String: Any])?[kSecAttrAccessGroup as String] as? String, group)
        let shared = try await Keychain.read(key, group: group)
        XCTAssertEqual(shared, "shared")
        let own = try await Keychain.read(key)
        XCTAssertNil(own)
        try await Keychain.delete(key, group: group)
        let deleted = try await Keychain.read(key, group: group)
        XCTAssertNil(deleted)
    }

    func testRefusesValuesThatArentUTF8Text() async throws {
        var item = Keychain.query(key)
        item[kSecValueData as String] = Data([0xff, 0xfe, 0x00])
        XCTAssertEqual(SecItemAdd(item as CFDictionary, nil), errSecSuccess)
        do {
            _ = try await Keychain.read(key)
            XCTFail("A value that isn't UTF-8 text should throw.")
        } catch let error as NativeModuleError {
            XCTAssertEqual(error.message, "The value stored for \(key) isn't UTF-8 text.")
        }
    }

    func testGatesABiometryValueBehindAuthentication() async throws {
        try await Keychain.write("secret", for: key, access: .biometry)
        XCTAssertEqual(attributes()[kSecAttrAccessible as String] as? String, kSecAttrAccessibleWhenUnlockedThisDeviceOnly as String)
        let context = LAContext()
        context.interactionNotAllowed = true
        do {
            _ = try await Keychain.read(key, context: context)
            XCTFail("Reading a biometry value should need authentication.")
        } catch let error as NativeModuleError {
            XCTAssertNotEqual(error.code, "keychain")
        }
        try await Keychain.write("plain", for: key)
        XCTAssertEqual(attributes()[kSecAttrAccessible as String] as? String, kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly as String)
        let value = try await Keychain.read(key, context: context)
        XCTAssertEqual(value, "plain")
    }
}
