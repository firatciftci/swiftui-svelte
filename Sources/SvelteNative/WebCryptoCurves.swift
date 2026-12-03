import CryptoKit
import Foundation

nonisolated protocol ECCurve {
    static var size: Int { get }
    static func generate() -> (private: Data, public: Data)
    static func publicKey(of raw: Data) throws -> Data
    static func privateKey(der: Data) throws -> Data
    static func publicKey(der: Data) throws -> Data
    static func publicKey(raw: Data) throws -> Data
    static func spki(_ point: Data) throws -> Data
    static func pkcs8(_ raw: Data) throws -> Data
    static func sign(_ raw: Data, _ digest: any Digest) throws -> Data
    static func verify(_ point: Data, _ signature: Data, _ digest: any Digest) -> Bool
    static func agree(_ raw: Data, _ point: Data) throws -> Data
}

nonisolated enum P256Curve: ECCurve {
    static let size = 32
    static func generate() -> (private: Data, public: Data) {
        let key = P256.Signing.PrivateKey()
        return (key.rawRepresentation, key.publicKey.x963Representation)
    }
    static func publicKey(of raw: Data) throws -> Data {
        try P256.Signing.PrivateKey(rawRepresentation: raw).publicKey.x963Representation
    }
    static func privateKey(der: Data) throws -> Data { try P256.Signing.PrivateKey(derRepresentation: der).rawRepresentation }
    static func publicKey(der: Data) throws -> Data { try P256.Signing.PublicKey(derRepresentation: der).x963Representation }
    static func publicKey(raw: Data) throws -> Data {
        raw.count == size + 1
            ? try P256.Signing.PublicKey(compressedRepresentation: raw).x963Representation
            : try P256.Signing.PublicKey(x963Representation: raw).x963Representation
    }
    static func spki(_ point: Data) throws -> Data { try P256.Signing.PublicKey(x963Representation: point).derRepresentation }
    static func pkcs8(_ raw: Data) throws -> Data { try P256.Signing.PrivateKey(rawRepresentation: raw).derRepresentation }
    static func sign(_ raw: Data, _ digest: any Digest) throws -> Data {
        try P256.Signing.PrivateKey(rawRepresentation: raw).signature(for: digest).rawRepresentation
    }
    static func verify(_ point: Data, _ signature: Data, _ digest: any Digest) -> Bool {
        guard let signature = try? P256.Signing.ECDSASignature(rawRepresentation: signature),
            let key = try? P256.Signing.PublicKey(x963Representation: point)
        else { return false }
        return key.isValidSignature(signature, for: digest)
    }
    static func agree(_ raw: Data, _ point: Data) throws -> Data {
        let key = try P256.KeyAgreement.PrivateKey(rawRepresentation: raw)
        let secret = try key.sharedSecretFromKeyAgreement(with: P256.KeyAgreement.PublicKey(x963Representation: point))
        return secret.withUnsafeBytes { Data($0) }
    }
}

nonisolated enum P384Curve: ECCurve {
    static let size = 48
    static func generate() -> (private: Data, public: Data) {
        let key = P384.Signing.PrivateKey()
        return (key.rawRepresentation, key.publicKey.x963Representation)
    }
    static func publicKey(of raw: Data) throws -> Data {
        try P384.Signing.PrivateKey(rawRepresentation: raw).publicKey.x963Representation
    }
    static func privateKey(der: Data) throws -> Data { try P384.Signing.PrivateKey(derRepresentation: der).rawRepresentation }
    static func publicKey(der: Data) throws -> Data { try P384.Signing.PublicKey(derRepresentation: der).x963Representation }
    static func publicKey(raw: Data) throws -> Data {
        raw.count == size + 1
            ? try P384.Signing.PublicKey(compressedRepresentation: raw).x963Representation
            : try P384.Signing.PublicKey(x963Representation: raw).x963Representation
    }
    static func spki(_ point: Data) throws -> Data { try P384.Signing.PublicKey(x963Representation: point).derRepresentation }
    static func pkcs8(_ raw: Data) throws -> Data { try P384.Signing.PrivateKey(rawRepresentation: raw).derRepresentation }
    static func sign(_ raw: Data, _ digest: any Digest) throws -> Data {
        try P384.Signing.PrivateKey(rawRepresentation: raw).signature(for: digest).rawRepresentation
    }
    static func verify(_ point: Data, _ signature: Data, _ digest: any Digest) -> Bool {
        guard let signature = try? P384.Signing.ECDSASignature(rawRepresentation: signature),
            let key = try? P384.Signing.PublicKey(x963Representation: point)
        else { return false }
        return key.isValidSignature(signature, for: digest)
    }
    static func agree(_ raw: Data, _ point: Data) throws -> Data {
        let key = try P384.KeyAgreement.PrivateKey(rawRepresentation: raw)
        let secret = try key.sharedSecretFromKeyAgreement(with: P384.KeyAgreement.PublicKey(x963Representation: point))
        return secret.withUnsafeBytes { Data($0) }
    }
}

nonisolated enum P521Curve: ECCurve {
    static let size = 66
    static func generate() -> (private: Data, public: Data) {
        let key = P521.Signing.PrivateKey()
        return (key.rawRepresentation, key.publicKey.x963Representation)
    }
    static func publicKey(of raw: Data) throws -> Data {
        try P521.Signing.PrivateKey(rawRepresentation: raw).publicKey.x963Representation
    }
    static func privateKey(der: Data) throws -> Data { try P521.Signing.PrivateKey(derRepresentation: der).rawRepresentation }
    static func publicKey(der: Data) throws -> Data { try P521.Signing.PublicKey(derRepresentation: der).x963Representation }
    static func publicKey(raw: Data) throws -> Data {
        raw.count == size + 1
            ? try P521.Signing.PublicKey(compressedRepresentation: raw).x963Representation
            : try P521.Signing.PublicKey(x963Representation: raw).x963Representation
    }
    static func spki(_ point: Data) throws -> Data { try P521.Signing.PublicKey(x963Representation: point).derRepresentation }
    static func pkcs8(_ raw: Data) throws -> Data { try P521.Signing.PrivateKey(rawRepresentation: raw).derRepresentation }
    static func sign(_ raw: Data, _ digest: any Digest) throws -> Data {
        try P521.Signing.PrivateKey(rawRepresentation: raw).signature(for: digest).rawRepresentation
    }
    static func verify(_ point: Data, _ signature: Data, _ digest: any Digest) -> Bool {
        guard let signature = try? P521.Signing.ECDSASignature(rawRepresentation: signature),
            let key = try? P521.Signing.PublicKey(x963Representation: point)
        else { return false }
        return key.isValidSignature(signature, for: digest)
    }
    static func agree(_ raw: Data, _ point: Data) throws -> Data {
        let key = try P521.KeyAgreement.PrivateKey(rawRepresentation: raw)
        let secret = try key.sharedSecretFromKeyAgreement(with: P521.KeyAgreement.PublicKey(x963Representation: point))
        return secret.withUnsafeBytes { Data($0) }
    }
}

nonisolated enum SharedSecret {
    static func truncate(_ secret: Data, to length: Int?) throws -> Data {
        guard let length else { return secret }
        guard length >= 0, length <= secret.count * 8 else {
            throw CryptoFailure.operation("The length is longer than the shared secret.")
        }
        var bytes = Data(secret.prefix((length + 7) / 8))
        if !length.isMultiple(of: 8), let last = bytes.indices.last {
            bytes[last] &= UInt8(truncatingIfNeeded: 0xff << (8 - length % 8))
        }
        return bytes
    }

    static func peer(_ params: Params, for key: WebKey) throws -> WebKey {
        let peer = try params.key("public")
        guard peer.kind == .public, peer.name == key.name, peer.namedCurve == key.namedCurve else {
            throw CryptoFailure.invalidAccess("The public key must be a \(key.name) public key on the same curve.")
        }
        return peer
    }
}

nonisolated enum ECKeys: CryptoFamily {
    private static func allowed(_ name: String, _ kind: WebKey.Kind) -> Set<String> {
        switch (name, kind) {
        case ("ECDSA", .private): ["sign"]
        case ("ECDSA", _): ["verify"]
        case (_, .private): ["deriveKey", "deriveBits"]
        default: []
        }
    }

    private static func curve(named name: String?) throws -> (curve: any ECCurve.Type, jwk: String) {
        switch name {
        case "P-256": return (P256Curve.self, "ES256")
        case "P-384": return (P384Curve.self, "ES384")
        case "P-521": return (P521Curve.self, "ES512")
        default: throw CryptoFailure.notSupported("The \(name ?? "unnamed") curve isn't supported.")
        }
    }

    private static func key(_ kind: WebKey.Kind, _ params: Params, curve: String, _ material: Data) -> WebKey {
        WebKey(kind: kind, algorithm: ["name": .string(params.name), "namedCurve": .string(curve)], material: material)
    }

    static func generate(_ params: Params, extractable: Bool, usages: Array<String>) throws -> CryptoResult {
        let name = try params.string("namedCurve")
        let curve = try curve(named: name).curve
        try WebKey.check(usages, allowed: allowed(params.name, .private).union(allowed(params.name, .public)))
        let pair = curve.generate()
        let publicKey = key(.public, params, curve: name, pair.public)
        let privateKey = key(.private, params, curve: name, pair.private)
        return .pair(
            public: publicKey.with(extractable: true, usages: usages, allowed: allowed(params.name, .public)),
            private: privateKey.with(extractable: extractable, usages: usages, allowed: allowed(params.name, .private)))
    }

    static func importKey(
        _ format: KeyFormat, _ data: KeyData, _ params: Params, extractable: Bool, usages: Array<String>
    ) throws -> WebKey {
        let name = try params.string("namedCurve")
        let (curve, jwkName) = try curve(named: name)
        let invalid = CryptoFailure.data("The key data isn't a valid \(name) key.")
        let key: WebKey
        switch format {
        case .spki:
            key = self.key(.public, params, curve: name, try CryptoFailure.attempt(invalid) { try curve.publicKey(der: data.bytes()) })
        case .raw:
            key = self.key(.public, params, curve: name, try CryptoFailure.attempt(invalid) { try curve.publicKey(raw: data.bytes()) })
        case .pkcs8:
            key = self.key(.private, params, curve: name, try CryptoFailure.attempt(invalid) { try curve.privateKey(der: data.bytes()) })
        case .jwk:
            let jwk = try data.jwk()
            try jwk.expect(type: "EC")
            guard jwk["crv"] == name else { throw invalid }
            if params.name == "ECDSA" { try jwk.expect(algorithm: [jwkName]) }
            let x = try jwk.bytes("x")
            let y = try jwk.bytes("y")
            guard x.count == curve.size, y.count == curve.size else { throw invalid }
            let point = try CryptoFailure.attempt(invalid) { try curve.publicKey(raw: Data([4]) + x + y) }
            if let scalar = try jwk.optionalBytes("d") {
                guard scalar.count == curve.size, (try? curve.publicKey(of: scalar)) == point else { throw invalid }
                key = self.key(.private, params, curve: name, scalar)
            } else {
                key = self.key(.public, params, curve: name, point)
            }
        }
        try WebKey.check(usages, allowed: allowed(params.name, key.kind))
        return key.with(extractable: extractable, usages: usages, allowed: allowed(params.name, key.kind))
    }

    static func export(_ format: KeyFormat, _ key: WebKey) throws -> CryptoResult {
        let (curve, _) = try curve(named: key.namedCurve)
        let failure = CryptoFailure.operation("The key couldn't be exported.")
        switch (format, key.kind) {
        case (.raw, .public): return .bytes(key.material)
        case (.spki, .public): return .bytes(try CryptoFailure.attempt(failure) { try curve.spki(key.material) })
        case (.pkcs8, .private): return .bytes(try CryptoFailure.attempt(failure) { try curve.pkcs8(key.material) })
        case (.jwk, _):
            let point = key.kind == .private ? try CryptoFailure.attempt(failure) { try curve.publicKey(of: key.material) } : key.material
            var members: [String: JSONValue] = [
                "kty": "EC", "crv": .string(key.namedCurve ?? ""),
                "x": .string(Base64URL.encode(point.dropFirst().prefix(curve.size))),
                "y": .string(Base64URL.encode(point.suffix(curve.size))),
            ]
            if key.kind == .private { members["d"] = .string(Base64URL.encode(key.material)) }
            return .json(JWK.exported(members, for: key))
        default:
            throw CryptoFailure.invalidAccess("A \(key.kind.rawValue) key can't be exported as \(format.rawValue).")
        }
    }

    static func sign(_ params: Params, _ key: WebKey, _ data: Data) throws -> Data {
        let curve = try curve(named: key.namedCurve).curve
        let digest = try params.hash().hashed(data)
        return try CryptoFailure.attempt(.operation("The data couldn't be signed.")) { try curve.sign(key.material, digest) }
    }

    static func verify(_ params: Params, _ key: WebKey, signature: Data, data: Data) throws -> Bool {
        let curve = try curve(named: key.namedCurve).curve
        return curve.verify(key.material, signature, try params.hash().hashed(data))
    }

    static func deriveBits(_ params: Params, _ key: WebKey, length: Int?) throws -> Data {
        let curve = try curve(named: key.namedCurve).curve
        let peer = try SharedSecret.peer(params, for: key)
        let secret = try CryptoFailure.attempt(.operation("The keys couldn't agree on a secret.")) {
            try curve.agree(key.material, peer.material)
        }
        return try SharedSecret.truncate(secret, to: length)
    }
}

nonisolated enum EdwardsKeys: CryptoFamily {
    private static func prefix(_ name: String, spki: Bool) -> Data {
        let oid: UInt8 = name == "Ed25519" ? 0x70 : 0x6e
        return spki
            ? Data([0x30, 0x2a, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, oid, 0x03, 0x21, 0x00])
            : Data([0x30, 0x2e, 0x02, 0x01, 0x00, 0x30, 0x05, 0x06, 0x03, 0x2b, 0x65, oid, 0x04, 0x22, 0x04, 0x20])
    }

    private static func allowed(_ name: String, _ kind: WebKey.Kind) -> Set<String> {
        switch (name, kind) {
        case ("Ed25519", .private): ["sign"]
        case ("Ed25519", _): ["verify"]
        case (_, .private): ["deriveKey", "deriveBits"]
        default: []
        }
    }

    private static func publicKey(of raw: Data, _ name: String) throws -> Data {
        name == "Ed25519"
            ? try Curve25519.Signing.PrivateKey(rawRepresentation: raw).publicKey.rawRepresentation
            : try Curve25519.KeyAgreement.PrivateKey(rawRepresentation: raw).publicKey.rawRepresentation
    }

    private static func validated(public raw: Data, _ name: String) throws -> Data {
        name == "Ed25519"
            ? try Curve25519.Signing.PublicKey(rawRepresentation: raw).rawRepresentation
            : try Curve25519.KeyAgreement.PublicKey(rawRepresentation: raw).rawRepresentation
    }

    private static func key(_ kind: WebKey.Kind, _ name: String, _ material: Data) -> WebKey {
        WebKey(kind: kind, algorithm: ["name": .string(name)], material: material)
    }

    static func generate(_ params: Params, extractable: Bool, usages: Array<String>) throws -> CryptoResult {
        let name = params.name
        try WebKey.check(usages, allowed: allowed(name, .private).union(allowed(name, .public)))
        let raw =
            name == "Ed25519"
            ? Curve25519.Signing.PrivateKey().rawRepresentation : Curve25519.KeyAgreement.PrivateKey().rawRepresentation
        let publicKey = key(.public, name, try publicKey(of: raw, name))
        return .pair(
            public: publicKey.with(extractable: true, usages: usages, allowed: allowed(name, .public)),
            private: key(.private, name, raw).with(extractable: extractable, usages: usages, allowed: allowed(name, .private)))
    }

    static func importKey(
        _ format: KeyFormat, _ data: KeyData, _ params: Params, extractable: Bool, usages: Array<String>
    ) throws -> WebKey {
        let name = params.name
        let invalid = CryptoFailure.data("The key data isn't a valid \(name) key.")
        let key: WebKey
        switch format {
        case .raw: key = self.key(.public, name, try CryptoFailure.attempt(invalid) { try validated(public: data.bytes(), name) })
        case .spki, .pkcs8:
            let bytes = try data.bytes()
            let prefix = prefix(name, spki: format == .spki)
            guard bytes.count == prefix.count + 32, bytes.starts(with: prefix) else { throw invalid }
            let raw = Data(bytes.suffix(32))
            key =
                format == .spki
                ? self.key(.public, name, try CryptoFailure.attempt(invalid) { try validated(public: raw, name) })
                : self.key(.private, name, raw)
        case .jwk:
            let jwk = try data.jwk()
            try jwk.expect(type: "OKP")
            guard jwk["crv"] == name else { throw invalid }
            if name == "Ed25519" { try jwk.expect(algorithm: ["Ed25519", "EdDSA"]) }
            let point = try jwk.bytes("x")
            guard point.count == 32 else { throw invalid }
            if let raw = try jwk.optionalBytes("d") {
                guard raw.count == 32, (try? publicKey(of: raw, name)) == point else { throw invalid }
                key = self.key(.private, name, raw)
            } else {
                key = self.key(.public, name, try CryptoFailure.attempt(invalid) { try validated(public: point, name) })
            }
        }
        try WebKey.check(usages, allowed: allowed(name, key.kind))
        return key.with(extractable: extractable, usages: usages, allowed: allowed(name, key.kind))
    }

    static func export(_ format: KeyFormat, _ key: WebKey) throws -> CryptoResult {
        switch (format, key.kind) {
        case (.raw, .public): return .bytes(key.material)
        case (.spki, .public): return .bytes(prefix(key.name, spki: true) + key.material)
        case (.pkcs8, .private): return .bytes(prefix(key.name, spki: false) + key.material)
        case (.jwk, _):
            let point = key.kind == .private ? try publicKey(of: key.material, key.name) : key.material
            var members: [String: JSONValue] = [
                "kty": "OKP", "crv": .string(key.name), "x": .string(Base64URL.encode(point)),
            ]
            if key.kind == .private { members["d"] = .string(Base64URL.encode(key.material)) }
            if key.name == "Ed25519" { members["alg"] = "Ed25519" }
            return .json(JWK.exported(members, for: key))
        default:
            throw CryptoFailure.invalidAccess("A \(key.kind.rawValue) key can't be exported as \(format.rawValue).")
        }
    }

    static func sign(_: Params, _ key: WebKey, _ data: Data) throws -> Data {
        try CryptoFailure.attempt(.operation("The data couldn't be signed.")) {
            try Curve25519.Signing.PrivateKey(rawRepresentation: key.material).signature(for: data)
        }
    }

    static func verify(_: Params, _ key: WebKey, signature: Data, data: Data) -> Bool {
        guard signature.count == 64, let publicKey = try? Curve25519.Signing.PublicKey(rawRepresentation: key.material)
        else { return false }
        return publicKey.isValidSignature(signature, for: data)
    }

    static func deriveBits(_ params: Params, _ key: WebKey, length: Int?) throws -> Data {
        let peer = try SharedSecret.peer(params, for: key)
        let secret = try CryptoFailure.attempt(.operation("The keys couldn't agree on a secret.")) {
            let privateKey = try Curve25519.KeyAgreement.PrivateKey(rawRepresentation: key.material)
            let publicKey = try Curve25519.KeyAgreement.PublicKey(rawRepresentation: peer.material)
            return try privateKey.sharedSecretFromKeyAgreement(with: publicKey).withUnsafeBytes { Data($0) }
        }
        guard secret.contains(where: { $0 != 0 }) else { throw CryptoFailure.operation("The shared secret is all zeros.") }
        return try SharedSecret.truncate(secret, to: length)
    }
}
