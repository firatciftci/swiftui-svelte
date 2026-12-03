import Foundation

nonisolated struct CryptoInputs: Sendable {
    let buffers: Array<Data>
    let keys: Array<WebKey>

    func bytes(_ value: JSONValue?, _ name: String) throws -> Data {
        guard case let .object(members) = value, members.count == 1, let index = members["$buffer"]?.integer,
            buffers.indices.contains(index)
        else { throw CryptoFailure.type("The \(name) argument is not a BufferSource.") }
        return buffers[index]
    }

    func key(_ value: JSONValue?, _ name: String) throws -> WebKey {
        guard case let .object(members) = value, members.count == 1, let index = members["$key"]?.integer,
            keys.indices.contains(index)
        else { throw CryptoFailure.type("The \(name) argument is not a CryptoKey.") }
        return keys[index]
    }
}

nonisolated struct Params: Sendable {
    enum Operation: Sendable {
        case encrypt
        case sign
        case digest
        case generateKey
        case importKey
        case deriveBits
        case wrapKey
        case keyLength
    }

    private static let aes = ["AES-CTR", "AES-CBC", "AES-GCM", "AES-KW"]
    private static let signers = ["RSASSA-PKCS1-v1_5", "RSA-PSS", "ECDSA", "Ed25519", "HMAC"]
    private static let generators = signers + ["RSA-OAEP", "ECDH", "X25519"] + aes
    private static func isSameASCIILetter(_ left: UInt8, _ right: UInt8) -> Bool {
        let fold = { (byte: UInt8) in (0x41...0x5A).contains(byte) ? byte + 0x20 : byte }
        return fold(left) == fold(right)
    }

    private static let registered: [Operation: Array<String>] = [
        .encrypt: ["RSA-OAEP", "AES-CTR", "AES-CBC", "AES-GCM"],
        .sign: signers,
        .digest: HashName.allCases.map(\.rawValue),
        .generateKey: generators,
        .importKey: generators + ["HKDF", "PBKDF2"],
        .deriveBits: ["ECDH", "X25519", "HKDF", "PBKDF2"],
        .wrapKey: ["AES-KW"],
        .keyLength: aes + ["HMAC", "HKDF", "PBKDF2"],
    ]

    let name: String
    let members: [String: JSONValue]
    let inputs: CryptoInputs

    init(_ value: JSONValue?, for operations: Operation..., inputs: CryptoInputs) throws {
        let members: [String: JSONValue]
        switch value {
        case let .string(name): members = ["name": .string(name)]
        case let .object(object): members = object
        default: throw CryptoFailure.type("The algorithm must be a string or an object with a name.")
        }
        guard let requested = members["name"]?.string else { throw CryptoFailure.type("The algorithm needs a name.") }
        let match = operations.lazy.compactMap {
            Self.registered[$0]?.first { $0.utf8.elementsEqual(requested.utf8, by: Self.isSameASCIILetter) }
        }.first
        guard let match else { throw CryptoFailure.notSupported("Unrecognized algorithm name") }
        name = match
        self.members = members
        self.inputs = inputs
    }

    func has(_ member: String) -> Bool {
        members[member] != nil && members[member] != .null
    }

    func bytes(_ member: String) throws -> Data {
        guard has(member) else { throw CryptoFailure.type("The \(name) algorithm needs \(member).") }
        return try inputs.bytes(members[member], member)
    }

    func optionalBytes(_ member: String) throws -> Data? {
        has(member) ? try bytes(member) : nil
    }

    func integer(_ member: String) throws -> Int {
        guard let value = members[member]?.integer else { throw CryptoFailure.type("The \(name) algorithm needs \(member).") }
        return value
    }

    func optionalInteger(_ member: String) throws -> Int? {
        has(member) ? try integer(member) : nil
    }

    func integer(_ member: String, upTo maximum: Int) throws -> Int? {
        guard let value = try optionalInteger(member) else { return nil }
        guard (0...maximum).contains(value) else { throw CryptoFailure.type("The \(name) algorithm's \(member) is out of range.") }
        return value
    }

    func string(_ member: String) throws -> String {
        guard let value = members[member]?.string else { throw CryptoFailure.type("The \(name) algorithm needs \(member).") }
        return value
    }

    func key(_ member: String) throws -> WebKey {
        try inputs.key(members[member], member)
    }

    func hash() throws -> HashName {
        guard has("hash") else { throw CryptoFailure.type("The \(name) algorithm needs a hash.") }
        let hash = try Self(members["hash"], for: .digest, inputs: inputs)
        return HashName(rawValue: hash.name) ?? .sha256
    }
}

nonisolated enum CryptoResult: Sendable {
    case bytes(Data)
    case bool(Bool)
    case json(JSONValue)
    case key(WebKey)
    case pair(public: WebKey, private: WebKey)

    func encoded() -> (value: JSONValue, outputs: Array<Data>) {
        var outputs: Array<Data> = []
        func key(_ key: WebKey) -> JSONValue {
            outputs.append(key.material)
            return ["$key": key.descriptor, "$material": JSONValue(outputs.count - 1)]
        }
        switch self {
        case let .bytes(data):
            outputs.append(data)
            return (["$buffer": 0], outputs)
        case let .bool(value): return (.bool(value), outputs)
        case let .json(value): return (value, outputs)
        case let .key(value): return (key(value), outputs)
        case let .pair(publicKey, privateKey):
            let pair: JSONValue = ["publicKey": key(publicKey), "privateKey": key(privateKey)]
            return (pair, outputs)
        }
    }
}

nonisolated enum WebCryptoOperations {
    static func perform(_ method: String, _ arguments: Array<JSONValue>, inputs: CryptoInputs) throws -> CryptoResult {
        let argument = { (index: Int) in arguments.indices.contains(index) ? arguments[index] : nil }
        switch method {
        case "digest":
            let params = try Params(argument(0), for: .digest, inputs: inputs)
            let data = try inputs.bytes(argument(1), "data")
            return .bytes((HashName(rawValue: params.name) ?? .sha256).digest(data))
        case "encrypt", "decrypt":
            let isEncrypt = method == "encrypt"
            let params = try Params(argument(0), for: .encrypt, inputs: inputs)
            let key = try inputs.key(argument(1), "key")
            let data = try inputs.bytes(argument(2), "data")
            try key.require(method, for: params.name)
            return .bytes(try crypt(isEncrypt, params, key, data))
        case "sign", "verify":
            return try sign(method, argument, inputs: inputs)
        case "generateKey":
            return try generate(argument(0), extractable: truthy(argument(1)), usages: usages(argument(2)), inputs: inputs)
        case "importKey":
            let format = try format(argument(0))
            let data = try keyData(argument(1), format: format, inputs: inputs)
            let params = try Params(argument(2), for: .importKey, inputs: inputs)
            return .key(try importKey(format, data, params, extractable: truthy(argument(3)), usages: usages(argument(4))))
        case "exportKey":
            return try export(format(argument(0)), inputs.key(argument(1), "key"))
        case "deriveBits", "deriveKey":
            return try derive(method, argument, inputs: inputs)
        case "wrapKey":
            return try wrap(argument, inputs: inputs)
        case "unwrapKey":
            return try unwrap(argument, inputs: inputs)
        default:
            throw CryptoFailure.type("crypto.subtle has no \(method) method.")
        }
    }

    static func family(_ name: String) -> any CryptoFamily.Type {
        switch name {
        case "HMAC": HMACKeys.self
        case "HKDF", "PBKDF2": DerivationKeys.self
        case "ECDSA", "ECDH": ECKeys.self
        case "Ed25519", "X25519": EdwardsKeys.self
        case "RSASSA-PKCS1-v1_5", "RSA-PSS", "RSA-OAEP": RSAKeys.self
        default: AESKeys.self
        }
    }

    private static func truthy(_ value: JSONValue?) -> Bool {
        switch value {
        case let .bool(value): value
        case let .number(value): value != 0 && !value.isNaN
        case let .string(value): !value.isEmpty
        case .array, .object: true
        case .null, nil: false
        }
    }

    private static func usages(_ value: JSONValue?) throws -> Array<String> {
        guard case let .array(items) = value else { throw CryptoFailure.type("The key usages must be an array.") }
        return try items.map { item in
            guard case let .string(usage) = item, WebKey.usageOrder.contains(usage) else {
                throw CryptoFailure.type("\(item.string ?? "The value") is not a valid key usage.")
            }
            return usage
        }
    }

    private static func format(_ value: JSONValue?) throws -> KeyFormat {
        guard let format = value?.string.flatMap(KeyFormat.init(rawValue:)) else {
            throw CryptoFailure.type("The key format must be raw, spki, pkcs8, or jwk.")
        }
        return format
    }

    private static func keyData(_ value: JSONValue?, format: KeyFormat, inputs: CryptoInputs) throws -> KeyData {
        guard format == .jwk else { return .bytes(try inputs.bytes(value, "keyData")) }
        guard case let .object(members) = value, members["$buffer"] == nil else {
            throw CryptoFailure.type("The key data must be a JsonWebKey.")
        }
        return .jwk(members)
    }

    private static func crypt(_ isEncrypt: Bool, _ params: Params, _ key: WebKey, _ data: Data) throws -> Data {
        let family = family(params.name)
        return isEncrypt ? try family.encrypt(params, key, data) : try family.decrypt(params, key, data)
    }

    private static func sign(
        _ method: String, _ argument: (Int) -> JSONValue?, inputs: CryptoInputs
    ) throws -> CryptoResult {
        let params = try Params(argument(0), for: .sign, inputs: inputs)
        let key = try inputs.key(argument(1), "key")
        guard method == "verify" else {
            let data = try inputs.bytes(argument(2), "data")
            try key.require(method, for: params.name)
            return .bytes(try family(params.name).sign(params, key, data))
        }
        let signature = try inputs.bytes(argument(2), "signature")
        let data = try inputs.bytes(argument(3), "data")
        try key.require(method, for: params.name)
        return .bool(try family(params.name).verify(params, key, signature: signature, data: data))
    }

    private static func generate(
        _ value: JSONValue?, extractable: Bool, usages: Array<String>, inputs: CryptoInputs
    ) throws -> CryptoResult {
        let params = try Params(value, for: .generateKey, inputs: inputs)
        let result = try family(params.name).generate(params, extractable: extractable, usages: usages)
        switch result {
        case let .key(key) where key.usages.isEmpty, let .pair(_, key) where key.usages.isEmpty:
            throw CryptoFailure.syntax("The \(key.kind.rawValue) key needs at least one usage.")
        default: return result
        }
    }

    static func importKey(
        _ format: KeyFormat, _ data: KeyData, _ params: Params, extractable: Bool, usages: Array<String>
    ) throws -> WebKey {
        if case let .jwk(members) = data {
            try check(JWK(members: members), for: params.name, extractable: extractable, usages: usages)
        }
        let key = try family(params.name).importKey(format, data, params, extractable: extractable, usages: usages)
        if key.kind != .public, key.usages.isEmpty {
            throw CryptoFailure.syntax("The \(key.kind.rawValue) key needs at least one usage.")
        }
        return key
    }

    private static func check(_ jwk: JWK, for name: String, extractable: Bool, usages: Array<String>) throws {
        let use = ["HMAC", "ECDSA", "Ed25519", "RSASSA-PKCS1-v1_5", "RSA-PSS"].contains(name) ? "sig" : "enc"
        if !usages.isEmpty, let value = jwk.members["use"], value != .string(use) {
            throw CryptoFailure.data("The JSON Web Key's use must be \(use).")
        }
        if let operations = jwk.members["key_ops"] {
            guard case let .array(items) = operations, Set(items).count == items.count,
                Set(usages).isSubset(of: items.compactMap(\.string))
            else {
                throw CryptoFailure.data("The JSON Web Key's key_ops repeat or don't allow the requested usages.")
            }
        }
        if jwk.members["ext"] == .bool(false), extractable {
            throw CryptoFailure.data("The JSON Web Key isn't extractable.")
        }
    }

    static func export(_ format: KeyFormat, _ key: WebKey) throws -> CryptoResult {
        guard key.name != "HKDF", key.name != "PBKDF2" else {
            throw CryptoFailure.notSupported("\(key.name) keys can't be exported.")
        }
        guard key.extractable else { throw CryptoFailure.invalidAccess("The key isn't extractable.") }
        return try family(key.name).export(format, key)
    }

    private static func derive(
        _ method: String, _ argument: (Int) -> JSONValue?, inputs: CryptoInputs
    ) throws -> CryptoResult {
        let params = try Params(argument(0), for: .deriveBits, inputs: inputs)
        let key = try inputs.key(argument(1), "baseKey")
        guard method == "deriveKey" else {
            let length = argument(2) == nil || argument(2) == .null ? nil : argument(2)?.integer
            try key.require(method, for: params.name)
            return .bytes(try family(params.name).deriveBits(params, key, length: length))
        }
        let importParams = try Params(argument(2), for: .importKey, inputs: inputs)
        let lengthParams = try Params(argument(2), for: .keyLength, inputs: inputs)
        let extractable = truthy(argument(3))
        let usages = try usages(argument(4))
        try key.require(method, for: params.name)
        let length = try family(lengthParams.name).keyLength(lengthParams)
        let secret = try family(params.name).deriveBits(params, key, length: length)
        return .key(try importKey(.raw, .bytes(secret), importParams, extractable: extractable, usages: usages))
    }

    private static func wrap(_ argument: (Int) -> JSONValue?, inputs: CryptoInputs) throws -> CryptoResult {
        let format = try format(argument(0))
        let key = try inputs.key(argument(1), "key")
        let wrappingKey = try inputs.key(argument(2), "wrappingKey")
        let params = try Params(argument(3), for: .wrapKey, .encrypt, inputs: inputs)
        try wrappingKey.require("wrapKey", for: params.name)
        let bytes: Data
        switch try export(format, key) {
        case let .bytes(data): bytes = data
        case let .json(jwk): bytes = try BridgeJSON.encoder().encode(jwk)
        default: bytes = Data()
        }
        if params.name == "AES-KW" { return .bytes(try AESKeys.wrap(bytes, with: wrappingKey)) }
        return .bytes(try crypt(true, params, wrappingKey, bytes))
    }

    private static func unwrap(_ argument: (Int) -> JSONValue?, inputs: CryptoInputs) throws -> CryptoResult {
        let format = try format(argument(0))
        let wrapped = try inputs.bytes(argument(1), "wrappedKey")
        let unwrappingKey = try inputs.key(argument(2), "unwrappingKey")
        let params = try Params(argument(3), for: .wrapKey, .encrypt, inputs: inputs)
        let importParams = try Params(argument(4), for: .importKey, inputs: inputs)
        let extractable = truthy(argument(5))
        let usages = try usages(argument(6))
        try unwrappingKey.require("unwrapKey", for: params.name)
        let bytes =
            params.name == "AES-KW"
            ? try AESKeys.unwrap(wrapped, with: unwrappingKey) : try crypt(false, params, unwrappingKey, wrapped)
        var data = KeyData.bytes(bytes)
        if format == .jwk {
            let json = try? BridgeJSON.decoder().decode(JSONValue.self, from: bytes)
            guard case let .object(members) = json else { throw CryptoFailure.data("The unwrapped key isn't a JSON Web Key.") }
            data = .jwk(members)
        }
        return .key(try importKey(format, data, importParams, extractable: extractable, usages: usages))
    }
}

nonisolated protocol CryptoFamily {
    static func generate(_ params: Params, extractable: Bool, usages: Array<String>) throws -> CryptoResult
    static func importKey(
        _ format: KeyFormat, _ data: KeyData, _ params: Params, extractable: Bool, usages: Array<String>
    ) throws -> WebKey
    static func export(_ format: KeyFormat, _ key: WebKey) throws -> CryptoResult
    static func sign(_ params: Params, _ key: WebKey, _ data: Data) throws -> Data
    static func verify(_ params: Params, _ key: WebKey, signature: Data, data: Data) throws -> Bool
    static func encrypt(_ params: Params, _ key: WebKey, _ data: Data) throws -> Data
    static func decrypt(_ params: Params, _ key: WebKey, _ data: Data) throws -> Data
    static func deriveBits(_ params: Params, _ key: WebKey, length: Int?) throws -> Data
    static func keyLength(_ params: Params) throws -> Int?
}

nonisolated extension CryptoFamily {
    static func generate(_ params: Params, extractable _: Bool, usages _: Array<String>) throws -> CryptoResult {
        throw CryptoFailure.notSupported("\(params.name) keys can't be generated.")
    }

    static func sign(_ params: Params, _: WebKey, _: Data) throws -> Data {
        throw CryptoFailure.notSupported("\(params.name) doesn't sign.")
    }

    static func verify(_ params: Params, _: WebKey, signature _: Data, data _: Data) throws -> Bool {
        throw CryptoFailure.notSupported("\(params.name) doesn't verify.")
    }

    static func encrypt(_ params: Params, _: WebKey, _: Data) throws -> Data {
        throw CryptoFailure.notSupported("\(params.name) doesn't encrypt.")
    }

    static func decrypt(_ params: Params, _: WebKey, _: Data) throws -> Data {
        throw CryptoFailure.notSupported("\(params.name) doesn't decrypt.")
    }

    static func deriveBits(_ params: Params, _: WebKey, length _: Int?) throws -> Data {
        throw CryptoFailure.notSupported("\(params.name) doesn't derive bits.")
    }

    static func keyLength(_ params: Params) throws -> Int? {
        throw CryptoFailure.notSupported("\(params.name) has no key length.")
    }
}
