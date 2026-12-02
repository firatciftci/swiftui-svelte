import CryptoKit
import Foundation

nonisolated struct CryptoFailure: Error, Sendable {
    let name: String
    let message: String

    static func type(_ message: String) -> Self { Self(name: "TypeError", message: message) }
    static func notSupported(_ message: String) -> Self { Self(name: "NotSupportedError", message: message) }
    static func syntax(_ message: String) -> Self { Self(name: "SyntaxError", message: message) }
    static func invalidAccess(_ message: String) -> Self { Self(name: "InvalidAccessError", message: message) }
    static func data(_ message: String) -> Self { Self(name: "DataError", message: message) }
    static func operation(_ message: String) -> Self { Self(name: "OperationError", message: message) }

    static func attempt<T>(_ failure: Self, _ body: () throws -> T) throws -> T {
        do {
            return try body()
        } catch let known as Self {
            throw known
        } catch {
            throw failure
        }
    }
}

nonisolated enum HashName: String, Sendable, CaseIterable {
    case sha1 = "SHA-1"
    case sha256 = "SHA-256"
    case sha384 = "SHA-384"
    case sha512 = "SHA-512"

    var byteCount: Int {
        switch self {
        case .sha1: 20
        case .sha256: 32
        case .sha384: 48
        case .sha512: 64
        }
    }

    var blockBits: Int { self == .sha384 || self == .sha512 ? 1024 : 512 }

    var bits: String { String(rawValue.dropFirst(4)) }

    func digest(_ data: Data) -> Data {
        switch self {
        case .sha1: Data(Insecure.SHA1.hash(data: data))
        case .sha256: Data(SHA256.hash(data: data))
        case .sha384: Data(SHA384.hash(data: data))
        case .sha512: Data(SHA512.hash(data: data))
        }
    }

    func hashed(_ data: Data) -> any Digest {
        switch self {
        case .sha1: Insecure.SHA1.hash(data: data)
        case .sha256: SHA256.hash(data: data)
        case .sha384: SHA384.hash(data: data)
        case .sha512: SHA512.hash(data: data)
        }
    }

    func authenticationCode(for data: Data, key: Data) -> Data {
        let key = SymmetricKey(data: key)
        return switch self {
        case .sha1: Data(HMAC<Insecure.SHA1>.authenticationCode(for: data, using: key))
        case .sha256: Data(HMAC<SHA256>.authenticationCode(for: data, using: key))
        case .sha384: Data(HMAC<SHA384>.authenticationCode(for: data, using: key))
        case .sha512: Data(HMAC<SHA512>.authenticationCode(for: data, using: key))
        }
    }

    func isValidAuthenticationCode(_ code: Data, for data: Data, key: Data) -> Bool {
        let key = SymmetricKey(data: key)
        return switch self {
        case .sha1: HMAC<Insecure.SHA1>.isValidAuthenticationCode(code, authenticating: data, using: key)
        case .sha256: HMAC<SHA256>.isValidAuthenticationCode(code, authenticating: data, using: key)
        case .sha384: HMAC<SHA384>.isValidAuthenticationCode(code, authenticating: data, using: key)
        case .sha512: HMAC<SHA512>.isValidAuthenticationCode(code, authenticating: data, using: key)
        }
    }

    func expand(_ secret: Data, salt: Data, info: Data, count: Int) -> Data {
        let secret = SymmetricKey(data: secret)
        let key =
            switch self {
            case .sha1: HKDF<Insecure.SHA1>.deriveKey(inputKeyMaterial: secret, salt: salt, info: info, outputByteCount: count)
            case .sha256: HKDF<SHA256>.deriveKey(inputKeyMaterial: secret, salt: salt, info: info, outputByteCount: count)
            case .sha384: HKDF<SHA384>.deriveKey(inputKeyMaterial: secret, salt: salt, info: info, outputByteCount: count)
            case .sha512: HKDF<SHA512>.deriveKey(inputKeyMaterial: secret, salt: salt, info: info, outputByteCount: count)
            }
        return key.withUnsafeBytes { Data($0) }
    }
}

nonisolated enum KeyFormat: String, Sendable {
    case raw
    case spki
    case pkcs8
    case jwk
}

nonisolated enum KeyData: Sendable {
    case bytes(Data)
    case jwk([String: JSONValue])

    func bytes() throws -> Data {
        guard case let .bytes(data) = self else { throw CryptoFailure.type("The key data must be a BufferSource.") }
        return data
    }

    func jwk() throws -> JWK {
        guard case let .jwk(members) = self else { throw CryptoFailure.type("The key data must be a JsonWebKey.") }
        return JWK(members: members)
    }
}

nonisolated struct JWK: Sendable {
    var members: [String: JSONValue]

    subscript(_ name: String) -> String? {
        guard case let .string(value) = members[name] else { return nil }
        return value
    }

    func bytes(_ name: String) throws -> Data {
        guard let value = self[name], let data = Base64URL.decode(value) else {
            throw CryptoFailure.data("The JSON Web Key needs a valid \(name) member.")
        }
        return data
    }

    func optionalBytes(_ name: String) throws -> Data? {
        members[name] == nil ? nil : try bytes(name)
    }

    func expect(type: String) throws {
        guard self["kty"] == type else { throw CryptoFailure.data("The JSON Web Key's kty must be \(type).") }
    }

    func expect(algorithm allowed: Set<String>) throws {
        guard let alg = members["alg"] else { return }
        guard case let .string(value) = alg, allowed.contains(value) else {
            throw CryptoFailure.data("The JSON Web Key's alg doesn't match the algorithm.")
        }
    }

    static func exported(_ members: [String: JSONValue], for key: WebKey) -> JSONValue {
        var members = members
        members["ext"] = .bool(key.extractable)
        members["key_ops"] = .array(key.usages.map(JSONValue.string))
        return .object(members)
    }
}

nonisolated enum Base64URL {
    static func encode(_ data: Data) -> String {
        data.base64EncodedString().replacing("+", with: "-").replacing("/", with: "_").replacing("=", with: "")
    }

    static func decode(_ text: String) -> Data? {
        guard text.allSatisfy({ $0.isASCII && ($0.isLetter || $0.isNumber || $0 == "-" || $0 == "_") }) else { return nil }
        let standard = text.replacing("-", with: "+").replacing("_", with: "/")
        return Data(base64Encoded: standard + String(repeating: "=", count: (4 - standard.count % 4) % 4))
    }
}

nonisolated struct WebKey: Sendable {
    enum Kind: String, Sendable {
        case secret
        case `public`
        case `private`
    }

    static let usageOrder = [
        "encrypt", "decrypt", "sign", "verify", "deriveKey", "deriveBits", "wrapKey", "unwrapKey", "encapsulateKey",
        "encapsulateBits", "decapsulateKey", "decapsulateBits",
    ]

    var kind: Kind
    var extractable = false
    var algorithm: [String: JSONValue]
    var usages: Array<String> = []
    var material: Data

    var name: String { algorithm["name"]?.string ?? "" }

    var hash: HashName? {
        guard case let .object(hash) = algorithm["hash"] else { return nil }
        return hash["name"]?.string.flatMap(HashName.init(rawValue:))
    }

    var namedCurve: String? { algorithm["namedCurve"]?.string }

    var descriptor: JSONValue {
        [
            "type": .string(kind.rawValue), "extractable": .bool(extractable), "algorithm": .object(algorithm),
            "usages": .array(usages.map(JSONValue.string)),
        ]
    }

    init(kind: Kind, algorithm: [String: JSONValue], material: Data) {
        self.kind = kind
        self.algorithm = algorithm
        self.material = material
    }

    init(descriptor: JSONValue, material: Data) throws {
        guard case let .object(members) = descriptor, let type = members["type"]?.string, let kind = Kind(rawValue: type),
            case let .object(algorithm) = members["algorithm"], case let .array(usages) = members["usages"]
        else { throw CryptoFailure.type("The key is not a CryptoKey.") }
        self.init(kind: kind, algorithm: algorithm, material: material)
        extractable = members["extractable"] == .bool(true)
        self.usages = usages.compactMap(\.string)
    }

    func with(extractable: Bool, usages: some Sequence<String>, allowed: Set<String>) -> Self {
        var key = self
        key.extractable = extractable
        let requested = Set(usages)
        key.usages = Self.usageOrder.filter { requested.contains($0) && allowed.contains($0) }
        return key
    }

    func require(_ usage: String, for algorithm: String) throws {
        guard name == algorithm else {
            throw CryptoFailure.invalidAccess("The key's algorithm is \(name), not \(algorithm).")
        }
        guard usages.contains(usage) else { throw CryptoFailure.invalidAccess("The key doesn't allow \(usage).") }
    }

    static func check(_ usages: Array<String>, allowed: Set<String>) throws {
        guard let invalid = usages.first(where: { !allowed.contains($0) }) else { return }
        throw CryptoFailure.syntax("The \(invalid) usage isn't allowed for this key.")
    }
}
