import Foundation
import Security

nonisolated enum DER {
    struct Reader {
        private var bytes: ArraySlice<UInt8>

        init(_ data: Data) { bytes = ArraySlice(data) }
        init(_ bytes: ArraySlice<UInt8>) { self.bytes = bytes }

        var isAtEnd: Bool { bytes.isEmpty }

        mutating func read(_ tag: UInt8) throws -> ArraySlice<UInt8> {
            let invalid = CryptoFailure.data("The key data isn't valid DER.")
            guard bytes.count >= 2, bytes.first == tag else { throw invalid }
            var index = bytes.startIndex + 1
            var length = Int(bytes[index])
            index += 1
            if length & 0x80 != 0 {
                let count = length & 0x7f
                guard (1...4).contains(count), bytes.endIndex - index >= count else { throw invalid }
                length = 0
                for byte in bytes[index..<index + count] { length = length << 8 | Int(byte) }
                index += count
            }
            guard bytes.endIndex - index >= length else { throw invalid }
            defer { bytes = bytes[(index + length)...] }
            return bytes[index..<index + length]
        }

        mutating func integer() throws -> Data {
            Data(try read(0x02).drop { $0 == 0 })
        }
    }

    static let rsaAlgorithm = Data([0x30, 0x0d, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x01, 0x01, 0x05, 0x00])

    static func element(_ tag: UInt8, _ content: Data) -> Data {
        var length = Array<UInt8>()
        var count = content.count
        repeat {
            length.insert(UInt8(count & 0xff), at: 0)
            count >>= 8
        } while count > 0
        let header = content.count < 0x80 ? [UInt8(content.count)] : [0x80 | UInt8(length.count)] + length
        return Data([tag] + header) + content
    }

    static func integer(_ magnitude: Data) -> Data {
        let trimmed = Data(magnitude.drop { $0 == 0 })
        let needsPadding = (trimmed.first ?? 0x80) & 0x80 != 0
        return element(0x02, needsPadding ? Data([0]) + trimmed : trimmed)
    }

    static func sequence(_ parts: Array<Data>) -> Data {
        var content = Data()
        for part in parts { content.append(part) }
        return element(0x30, content)
    }
}

nonisolated enum RSAKeys: CryptoFamily {
    private static let members = ["n", "e", "d", "p", "q", "dp", "dq", "qi"]

    private static func allowed(_ name: String, _ kind: WebKey.Kind) -> Set<String> {
        switch (name, kind) {
        case ("RSA-OAEP", .private): ["decrypt", "unwrapKey"]
        case ("RSA-OAEP", _): ["encrypt", "wrapKey"]
        case (_, .private): ["sign"]
        default: ["verify"]
        }
    }

    private static func jwkName(_ name: String, _ hash: HashName) -> String {
        switch name {
        case "RSA-OAEP": hash == .sha1 ? "RSA-OAEP" : "RSA-OAEP-\(hash.bits)"
        case "RSA-PSS": "PS\(hash.bits)"
        default: "RS\(hash.bits)"
        }
    }

    private static func integers(_ pkcs1: Data, isPrivate: Bool) throws -> Array<Data> {
        var outer = DER.Reader(pkcs1)
        var reader = DER.Reader(try outer.read(0x30))
        if isPrivate { _ = try reader.integer() }
        var values: Array<Data> = []
        while !reader.isAtEnd, values.count < (isPrivate ? 8 : 2) { values.append(try reader.integer()) }
        guard values.count == (isPrivate ? 8 : 2) else { throw CryptoFailure.data("The RSA key is incomplete.") }
        return values
    }

    private static func key(_ kind: WebKey.Kind, _ name: String, _ hash: HashName, _ pkcs1: Data) throws -> WebKey {
        let values = try integers(pkcs1, isPrivate: kind == .private)
        let modulus = values[0]
        let bits = modulus.count * 8 - (modulus.first.map(\.leadingZeroBitCount) ?? 0)
        let algorithm: [String: JSONValue] = [
            "name": .string(name), "modulusLength": JSONValue(bits),
            "publicExponent": .array(values[1].map { JSONValue(Int($0)) }), "hash": ["name": .string(hash.rawValue)],
        ]
        _ = try secKey(pkcs1, isPrivate: kind == .private)
        return WebKey(kind: kind, algorithm: algorithm, material: pkcs1)
    }

    private static func secKey(_ pkcs1: Data, isPrivate: Bool) throws -> SecKey {
        let attributes: [CFString: Any] = [
            kSecAttrKeyType: kSecAttrKeyTypeRSA,
            kSecAttrKeyClass: isPrivate ? kSecAttrKeyClassPrivate : kSecAttrKeyClassPublic,
        ]
        guard let key = SecKeyCreateWithData(pkcs1 as CFData, attributes as CFDictionary, nil) else {
            throw CryptoFailure.data("The key data isn't a valid RSA key.")
        }
        return key
    }

    private static func external(_ key: SecKey) throws -> Data {
        guard let data = SecKeyCopyExternalRepresentation(key, nil) as Data? else {
            throw CryptoFailure.operation("The RSA key couldn't be read.")
        }
        return data
    }

    static func generate(_ params: Params, extractable: Bool, usages: Array<String>) throws -> CryptoResult {
        let name = params.name
        let hash = try params.hash()
        guard let modulusLength = try params.integer("modulusLength", upTo: 0xFFFF_FFFF) else {
            throw CryptoFailure.type("The \(name) algorithm needs modulusLength.")
        }
        try WebKey.check(usages, allowed: allowed(name, .private).union(allowed(name, .public)))
        guard Data(try params.bytes("publicExponent").drop { $0 == 0 }) == Data([1, 0, 1]) else {
            throw CryptoFailure.notSupported("RSA keys support only the public exponent 65537.")
        }
        let attributes: [CFString: Any] = [kSecAttrKeyType: kSecAttrKeyTypeRSA, kSecAttrKeySizeInBits: modulusLength]
        guard let privateKey = SecKeyCreateRandomKey(attributes as CFDictionary, nil),
            let publicKey = SecKeyCopyPublicKey(privateKey)
        else { throw CryptoFailure.operation("An RSA key of \(modulusLength) bits couldn't be generated.") }
        let privateWebKey = try key(.private, name, hash, external(privateKey))
        let publicWebKey = try key(.public, name, hash, external(publicKey))
        return .pair(
            public: publicWebKey.with(extractable: true, usages: usages, allowed: allowed(name, .public)),
            private: privateWebKey.with(extractable: extractable, usages: usages, allowed: allowed(name, .private)))
    }

    static func importKey(
        _ format: KeyFormat, _ data: KeyData, _ params: Params, extractable: Bool, usages: Array<String>
    ) throws -> WebKey {
        let name = params.name
        let hash = try params.hash()
        let key: WebKey
        switch format {
        case .spki:
            var outer = DER.Reader(try data.bytes())
            var reader = DER.Reader(try outer.read(0x30))
            guard Data(DER.element(0x30, Data(try reader.read(0x30)))) == DER.rsaAlgorithm else {
                throw CryptoFailure.data("The key data isn't an RSA public key.")
            }
            let bits = try reader.read(0x03)
            guard bits.first == 0 else { throw CryptoFailure.data("The key data isn't an RSA public key.") }
            key = try self.key(.public, name, hash, Data(bits.dropFirst()))
        case .pkcs8:
            var outer = DER.Reader(try data.bytes())
            var reader = DER.Reader(try outer.read(0x30))
            _ = try reader.read(0x02)
            guard Data(DER.element(0x30, Data(try reader.read(0x30)))) == DER.rsaAlgorithm else {
                throw CryptoFailure.data("The key data isn't an RSA private key.")
            }
            key = try self.key(.private, name, hash, Data(try reader.read(0x04)))
        case .jwk:
            let jwk = try data.jwk()
            try jwk.expect(type: "RSA")
            try jwk.expect(algorithm: [jwkName(name, hash)])
            key = try importJWK(jwk, name, hash)
        case .raw:
            throw CryptoFailure.notSupported("RSA keys import from spki, pkcs8, or jwk.")
        }
        try WebKey.check(usages, allowed: allowed(name, key.kind))
        return key.with(extractable: extractable, usages: usages, allowed: allowed(name, key.kind))
    }

    private static func importJWK(_ jwk: JWK, _ name: String, _ hash: HashName) throws -> WebKey {
        guard jwk.members["d"] != nil else {
            let pkcs1 = DER.sequence([DER.integer(try jwk.bytes("n")), DER.integer(try jwk.bytes("e"))])
            return try key(.public, name, hash, pkcs1)
        }
        guard jwk.members["oth"] == nil, members.allSatisfy({ jwk.members[$0] != nil }) else {
            throw CryptoFailure.notSupported("A private RSA JSON Web Key needs all of n, e, d, p, q, dp, dq, and qi.")
        }
        let values = try members.map { DER.integer(try jwk.bytes($0)) }
        return try key(.private, name, hash, DER.sequence([DER.integer(Data([0]))] + values))
    }

    static func export(_ format: KeyFormat, _ key: WebKey) throws -> CryptoResult {
        switch (format, key.kind) {
        case (.spki, .public):
            return .bytes(DER.sequence([DER.rsaAlgorithm, DER.element(0x03, Data([0]) + key.material)]))
        case (.pkcs8, .private):
            return .bytes(DER.sequence([DER.integer(Data([0])), DER.rsaAlgorithm, DER.element(0x04, key.material)]))
        case (.jwk, _):
            let values = try integers(key.material, isPrivate: key.kind == .private)
            var exported: [String: JSONValue] = [
                "kty": "RSA", "alg": .string(jwkName(key.name, key.hash ?? .sha256)),
            ]
            for (member, value) in zip(members, values) { exported[member] = .string(Base64URL.encode(value)) }
            return .json(JWK.exported(exported, for: key))
        default:
            throw CryptoFailure.invalidAccess("A \(key.kind.rawValue) key can't be exported as \(format.rawValue).")
        }
    }

    private static func signing(_ params: Params, _ key: WebKey) throws -> SecKeyAlgorithm {
        let hash = key.hash ?? .sha256
        guard params.name == "RSA-PSS" else {
            return switch hash {
            case .sha1: .rsaSignatureMessagePKCS1v15SHA1
            case .sha256: .rsaSignatureMessagePKCS1v15SHA256
            case .sha384: .rsaSignatureMessagePKCS1v15SHA384
            case .sha512: .rsaSignatureMessagePKCS1v15SHA512
            }
        }
        guard try params.integer("saltLength") == hash.byteCount else {
            throw CryptoFailure.notSupported("RSA-PSS supports only a salt as long as the hash (\(hash.byteCount) bytes).")
        }
        return switch hash {
        case .sha1: .rsaSignatureMessagePSSSHA1
        case .sha256: .rsaSignatureMessagePSSSHA256
        case .sha384: .rsaSignatureMessagePSSSHA384
        case .sha512: .rsaSignatureMessagePSSSHA512
        }
    }

    private static func encryption(_ params: Params, _ key: WebKey) throws -> SecKeyAlgorithm {
        guard (try params.optionalBytes("label") ?? Data()).isEmpty else {
            throw CryptoFailure.notSupported("RSA-OAEP doesn't support a label.")
        }
        return switch key.hash ?? .sha1 {
        case .sha1: .rsaEncryptionOAEPSHA1
        case .sha256: .rsaEncryptionOAEPSHA256
        case .sha384: .rsaEncryptionOAEPSHA384
        case .sha512: .rsaEncryptionOAEPSHA512
        }
    }

    static func sign(_ params: Params, _ key: WebKey, _ data: Data) throws -> Data {
        let algorithm = try signing(params, key)
        guard let signature = SecKeyCreateSignature(try secKey(key.material, isPrivate: true), algorithm, data as CFData, nil)
        else { throw CryptoFailure.operation("The data couldn't be signed.") }
        return signature as Data
    }

    static func verify(_ params: Params, _ key: WebKey, signature: Data, data: Data) throws -> Bool {
        let algorithm = try signing(params, key)
        let publicKey = try secKey(key.material, isPrivate: false)
        return SecKeyVerifySignature(publicKey, algorithm, data as CFData, signature as CFData, nil)
    }

    static func encrypt(_ params: Params, _ key: WebKey, _ data: Data) throws -> Data {
        let algorithm = try encryption(params, key)
        guard let output = SecKeyCreateEncryptedData(try secKey(key.material, isPrivate: false), algorithm, data as CFData, nil)
        else { throw CryptoFailure.operation("The data couldn't be encrypted.") }
        return output as Data
    }

    static func decrypt(_ params: Params, _ key: WebKey, _ data: Data) throws -> Data {
        let algorithm = try encryption(params, key)
        guard let output = SecKeyCreateDecryptedData(try secKey(key.material, isPrivate: true), algorithm, data as CFData, nil)
        else { throw CryptoFailure.operation("The data couldn't be decrypted.") }
        return output as Data
    }
}
