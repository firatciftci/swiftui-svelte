import CommonCrypto
import CryptoKit
import Foundation

nonisolated enum SecureRandom {
    static func fill(_ buffer: UnsafeMutableRawBufferPointer) -> OSStatus {
        guard let base = buffer.baseAddress else { return errSecSuccess }
        return SecRandomCopyBytes(kSecRandomDefault, buffer.count, base)
    }

    static func bytes(_ count: Int) throws -> Data {
        var data = Data(count: count)
        let status = data.withUnsafeMutableBytes(fill)
        guard status == errSecSuccess else { throw CryptoFailure.operation("The platform's random source failed (\(status)).") }
        return data
    }
}

nonisolated enum CommonCryptor {
    static func crypt(_ operation: Int, options: Int, key: Data, iv: Data?, data: Data) throws -> Data {
        let keyBytes = Array(key) + [0]
        let ivBytes = iv.map { Array($0) + [0] }
        let input = Array(data) + [0]
        var output = Array<UInt8>(repeating: 0, count: data.count + kCCBlockSizeAES128)
        var moved = 0
        let status = keyBytes.withUnsafeBytes { keyPointer in
            input.withUnsafeBytes { inputPointer in
                output.withUnsafeMutableBytes { outputPointer in
                    let run = { (vector: UnsafeRawPointer?) in
                        CCCrypt(
                            CCOperation(operation), CCAlgorithm(kCCAlgorithmAES), CCOptions(options),
                            keyPointer.baseAddress, key.count, vector, inputPointer.baseAddress, data.count,
                            outputPointer.baseAddress, outputPointer.count, &moved)
                    }
                    return ivBytes.map { $0.withUnsafeBytes { run($0.baseAddress) } } ?? run(nil)
                }
            }
        }
        guard status == kCCSuccess else {
            throw CryptoFailure.operation("The data couldn't be \(operation == kCCEncrypt ? "encrypted" : "decrypted").")
        }
        return Data(output.prefix(moved))
    }

    static func pbkdf2(_ password: Data, salt: Data, iterations: Int, hash: HashName, count: Int) throws -> Data {
        let prf =
            switch hash {
            case .sha1: kCCPRFHmacAlgSHA1
            case .sha256: kCCPRFHmacAlgSHA256
            case .sha384: kCCPRFHmacAlgSHA384
            case .sha512: kCCPRFHmacAlgSHA512
            }
        let passwordBytes = Array(password) + [0]
        let saltBytes = Array(salt) + [0]
        var output = Array<UInt8>(repeating: 0, count: count)
        let status = passwordBytes.withUnsafeBufferPointer { passwordPointer in
            saltBytes.withUnsafeBufferPointer { saltPointer in
                output.withUnsafeMutableBufferPointer { outputPointer in
                    passwordPointer.baseAddress?.withMemoryRebound(to: CChar.self, capacity: passwordBytes.count) {
                        CCKeyDerivationPBKDF(
                            CCPBKDFAlgorithm(kCCPBKDF2), $0, password.count, saltPointer.baseAddress, salt.count,
                            CCPseudoRandomAlgorithm(prf), UInt32(clamping: iterations), outputPointer.baseAddress, count)
                    } ?? Int32(kCCParamError)
                }
            }
        }
        guard status == kCCSuccess else { throw CryptoFailure.operation("PBKDF2 couldn't derive the bits.") }
        return Data(output)
    }
}

nonisolated enum AESKeys: CryptoFamily {
    private static let lengths = [128, 192, 256]

    private static func allowed(_ name: String) -> Set<String> {
        name == "AES-KW" ? ["wrapKey", "unwrapKey"] : ["encrypt", "decrypt", "wrapKey", "unwrapKey"]
    }

    private static func jwkName(_ name: String, bits: Int) -> String {
        "A\(bits)\(name.dropFirst(4))"
    }

    private static func key(_ name: String, _ raw: Data) -> WebKey {
        WebKey(kind: .secret, algorithm: ["name": .string(name), "length": JSONValue(raw.count * 8)], material: raw)
    }

    static func generate(_ params: Params, extractable: Bool, usages: Array<String>) throws -> CryptoResult {
        try WebKey.check(usages, allowed: allowed(params.name))
        let length = try keyLength(params) ?? 0
        let key = key(params.name, try SecureRandom.bytes(length / 8))
        return .key(key.with(extractable: extractable, usages: usages, allowed: allowed(params.name)))
    }

    static func importKey(
        _ format: KeyFormat, _ data: KeyData, _ params: Params, extractable: Bool, usages: Array<String>
    ) throws -> WebKey {
        try WebKey.check(usages, allowed: allowed(params.name))
        let raw: Data
        switch format {
        case .raw: raw = try data.bytes()
        case .jwk:
            let jwk = try data.jwk()
            try jwk.expect(type: "oct")
            raw = try jwk.bytes("k")
            try jwk.expect(algorithm: [jwkName(params.name, bits: raw.count * 8)])
        case .spki, .pkcs8: throw CryptoFailure.notSupported("AES keys import from raw or jwk.")
        }
        guard lengths.contains(raw.count * 8) else { throw CryptoFailure.data("An AES key must be 128, 192, or 256 bits.") }
        return key(params.name, raw).with(extractable: extractable, usages: usages, allowed: allowed(params.name))
    }

    static func export(_ format: KeyFormat, _ key: WebKey) throws -> CryptoResult {
        switch format {
        case .raw: return .bytes(key.material)
        case .jwk:
            let members: [String: JSONValue] = [
                "kty": "oct", "k": .string(Base64URL.encode(key.material)),
                "alg": .string(jwkName(key.name, bits: key.material.count * 8)),
            ]
            return .json(JWK.exported(members, for: key))
        case .spki, .pkcs8: throw CryptoFailure.notSupported("AES keys export to raw or jwk.")
        }
    }

    static func keyLength(_ params: Params) throws -> Int? {
        guard let length = try params.integer("length", upTo: 0xFFFF) else {
            throw CryptoFailure.type("The \(params.name) algorithm needs length.")
        }
        guard lengths.contains(length) else { throw CryptoFailure.operation("An AES key must be 128, 192, or 256 bits.") }
        return length
    }

    static func encrypt(_ params: Params, _ key: WebKey, _ data: Data) throws -> Data {
        switch params.name {
        case "AES-GCM": try gcm(params, key, data, encrypt: true)
        case "AES-CBC": try cbc(params, key, data, encrypt: true)
        default: try ctr(params, key, data)
        }
    }

    static func decrypt(_ params: Params, _ key: WebKey, _ data: Data) throws -> Data {
        switch params.name {
        case "AES-GCM": try gcm(params, key, data, encrypt: false)
        case "AES-CBC": try cbc(params, key, data, encrypt: false)
        default: try ctr(params, key, data)
        }
    }

    private static func gcm(_ params: Params, _ key: WebKey, _ data: Data, encrypt: Bool) throws -> Data {
        let iv = try params.bytes("iv")
        let additionalData = try params.optionalBytes("additionalData") ?? Data()
        let tagLength = try params.optionalInteger("tagLength") ?? 128
        guard [32, 64, 96, 104, 112, 120, 128].contains(tagLength), !iv.isEmpty else {
            throw CryptoFailure.operation("The AES-GCM iv or tagLength is invalid.")
        }
        guard iv.count >= 12 else { throw CryptoFailure.notSupported("AES-GCM supports only an iv of at least 12 bytes.") }
        let symmetric = SymmetricKey(data: key.material)
        let nonce = try CryptoFailure.attempt(.operation("The AES-GCM iv is invalid.")) { try AES.GCM.Nonce(data: iv) }
        let tagSize = tagLength / 8
        if encrypt {
            return try CryptoFailure.attempt(.operation("The data couldn't be encrypted.")) {
                let box = try AES.GCM.seal(data, using: symmetric, nonce: nonce, authenticating: additionalData)
                return box.ciphertext + box.tag.prefix(tagSize)
            }
        }
        guard data.count >= tagSize else { throw CryptoFailure.operation("The data is shorter than the tag.") }
        let ciphertext = data.dropLast(tagSize)
        let tag = data.suffix(tagSize)
        return try CryptoFailure.attempt(.operation("The data couldn't be decrypted.")) {
            guard tagSize < 16 else {
                let box = try AES.GCM.SealedBox(nonce: nonce, ciphertext: ciphertext, tag: tag)
                return try AES.GCM.open(box, using: symmetric, authenticating: additionalData)
            }
            let keystream = try AES.GCM.seal(Data(count: ciphertext.count), using: symmetric, nonce: nonce).ciphertext
            let plaintext = Data(zip(ciphertext, keystream).map { $0 ^ $1 })
            let expected = try AES.GCM.seal(plaintext, using: symmetric, nonce: nonce, authenticating: additionalData).tag
            var difference: UInt8 = 0
            for (left, right) in zip(expected.prefix(tagSize), tag) { difference |= left ^ right }
            guard difference == 0 else { throw CryptoKitError.authenticationFailure }
            return plaintext
        }
    }

    private static func cbc(_ params: Params, _ key: WebKey, _ data: Data, encrypt: Bool) throws -> Data {
        let iv = try params.bytes("iv")
        guard iv.count == 16 else { throw CryptoFailure.operation("The AES-CBC iv must be 16 bytes.") }
        if encrypt {
            return try CommonCryptor.crypt(kCCEncrypt, options: kCCOptionPKCS7Padding, key: key.material, iv: iv, data: data)
        }
        let invalid = CryptoFailure.operation("The data couldn't be decrypted.")
        guard !data.isEmpty, data.count.isMultiple(of: 16) else { throw invalid }
        let padded = try CommonCryptor.crypt(kCCDecrypt, options: 0, key: key.material, iv: iv, data: data)
        guard let last = padded.last, (1...16).contains(last), padded.suffix(Int(last)).allSatisfy({ $0 == last }) else {
            throw invalid
        }
        return padded.dropLast(Int(last))
    }

    private static func ctr(_ params: Params, _ key: WebKey, _ data: Data) throws -> Data {
        let counter = try params.bytes("counter")
        let length = try params.integer("length")
        guard counter.count == 16, (1...128).contains(length) else {
            throw CryptoFailure.operation("AES-CTR needs a 16-byte counter and a length from 1 to 128.")
        }
        let blocks = (data.count + 15) / 16
        if length < 62, blocks > 1 << length {
            throw CryptoFailure.operation("The data is too long for the counter length.")
        }
        var block = Array(counter)
        var stream = Data(capacity: blocks * 16)
        for _ in 0..<blocks {
            stream.append(contentsOf: block)
            increment(&block, bits: length)
        }
        let keystream = try CommonCryptor.crypt(
            kCCEncrypt, options: kCCOptionECBMode, key: key.material, iv: nil, data: stream)
        return Data(zip(data, keystream).map { $0 ^ $1 })
    }

    private static func increment(_ block: inout Array<UInt8>, bits: Int) {
        var remaining = bits
        var index = block.count - 1
        while remaining > 0, index >= 0 {
            let width = min(8, remaining)
            let mask = UInt8(truncatingIfNeeded: (1 << width) - 1)
            let next = (block[index] &+ 1) & mask
            block[index] = (block[index] & ~mask) | next
            if next != 0 { return }
            remaining -= width
            index -= 1
        }
    }

    static func wrap(_ data: Data, with key: WebKey) throws -> Data {
        guard data.count >= 16, data.count.isMultiple(of: 8) else {
            throw CryptoFailure.operation("AES-KW wraps only data of 16 bytes or more in multiples of 8.")
        }
        return try CryptoFailure.attempt(.operation("The key couldn't be wrapped.")) {
            try AES.KeyWrap.wrap(SymmetricKey(data: data), using: SymmetricKey(data: key.material))
        }
    }

    static func unwrap(_ data: Data, with key: WebKey) throws -> Data {
        try CryptoFailure.attempt(.operation("The key couldn't be unwrapped.")) {
            try AES.KeyWrap.unwrap(data, using: SymmetricKey(data: key.material)).withUnsafeBytes { Data($0) }
        }
    }
}

nonisolated enum HMACKeys: CryptoFamily {
    private static let allowed: Set<String> = ["sign", "verify"]

    private static func jwkName(_ hash: HashName) -> String { "HS\(hash.bits)" }

    private static func key(_ hash: HashName, _ raw: Data, length: Int) -> WebKey {
        let algorithm: [String: JSONValue] = [
            "name": "HMAC", "hash": ["name": .string(hash.rawValue)], "length": JSONValue(length),
        ]
        return WebKey(kind: .secret, algorithm: algorithm, material: raw)
    }

    static func generate(_ params: Params, extractable: Bool, usages: Array<String>) throws -> CryptoResult {
        let hash = try params.hash()
        try WebKey.check(usages, allowed: allowed)
        let length = try keyLength(params) ?? hash.blockBits
        let key = key(hash, try SecureRandom.bytes((length + 7) / 8), length: length)
        return .key(key.with(extractable: extractable, usages: usages, allowed: allowed))
    }

    static func importKey(
        _ format: KeyFormat, _ data: KeyData, _ params: Params, extractable: Bool, usages: Array<String>
    ) throws -> WebKey {
        let hash = try params.hash()
        try WebKey.check(usages, allowed: allowed)
        let raw: Data
        switch format {
        case .raw: raw = try data.bytes()
        case .jwk:
            let jwk = try data.jwk()
            try jwk.expect(type: "oct")
            raw = try jwk.bytes("k")
            try jwk.expect(algorithm: [jwkName(hash)])
        case .spki, .pkcs8: throw CryptoFailure.notSupported("HMAC keys import from raw or jwk.")
        }
        let bits = raw.count * 8
        let length = try params.integer("length", upTo: 0xFFFF_FFFF) ?? bits
        guard bits > 0, length <= bits, length > bits - 8 else {
            throw CryptoFailure.data("The HMAC key length doesn't match the key data.")
        }
        return key(hash, raw, length: length).with(extractable: extractable, usages: usages, allowed: allowed)
    }

    static func export(_ format: KeyFormat, _ key: WebKey) throws -> CryptoResult {
        switch format {
        case .raw: return .bytes(key.material)
        case .jwk:
            let members: [String: JSONValue] = [
                "kty": "oct", "k": .string(Base64URL.encode(key.material)),
                "alg": .string(jwkName(key.hash ?? .sha256)),
            ]
            return .json(JWK.exported(members, for: key))
        case .spki, .pkcs8: throw CryptoFailure.notSupported("HMAC keys export to raw or jwk.")
        }
    }

    static func keyLength(_ params: Params) throws -> Int? {
        guard let length = try params.integer("length", upTo: 0xFFFF_FFFF) else { return try params.hash().blockBits }
        guard length > 0 else { throw CryptoFailure.operation("An HMAC key can't be empty.") }
        return length
    }

    static func sign(_: Params, _ key: WebKey, _ data: Data) -> Data {
        (key.hash ?? .sha256).authenticationCode(for: data, key: key.material)
    }

    static func verify(_: Params, _ key: WebKey, signature: Data, data: Data) -> Bool {
        (key.hash ?? .sha256).isValidAuthenticationCode(signature, for: data, key: key.material)
    }
}

nonisolated enum DerivationKeys: CryptoFamily {
    private static let allowed: Set<String> = ["deriveKey", "deriveBits"]

    static func importKey(
        _ format: KeyFormat, _ data: KeyData, _ params: Params, extractable: Bool, usages: Array<String>
    ) throws -> WebKey {
        guard format == .raw else { throw CryptoFailure.notSupported("\(params.name) keys import from raw only.") }
        try WebKey.check(usages, allowed: allowed)
        guard !extractable else { throw CryptoFailure.syntax("\(params.name) keys can't be extractable.") }
        let key = WebKey(kind: .secret, algorithm: ["name": .string(params.name)], material: try data.bytes())
        return key.with(extractable: false, usages: usages, allowed: allowed)
    }

    static func export(_: KeyFormat, _ key: WebKey) throws -> CryptoResult {
        throw CryptoFailure.notSupported("\(key.name) keys can't be exported.")
    }

    static func keyLength(_: Params) -> Int? { nil }

    static func deriveBits(_ params: Params, _ key: WebKey, length: Int?) throws -> Data {
        guard let length, length.isMultiple(of: 8), length >= 0 else {
            throw CryptoFailure.operation("\(params.name) needs a length that is a multiple of 8.")
        }
        let hash = try params.hash()
        let salt = try params.bytes("salt")
        let count = length / 8
        if params.name == "PBKDF2" {
            let iterations = try params.integer("iterations")
            guard iterations > 0 else { throw CryptoFailure.operation("PBKDF2 needs at least one iteration.") }
            return count == 0
                ? Data() : try CommonCryptor.pbkdf2(key.material, salt: salt, iterations: iterations, hash: hash, count: count)
        }
        let info = try params.bytes("info")
        guard count <= 255 * hash.byteCount else { throw CryptoFailure.operation("The HKDF length is too long.") }
        return count == 0 ? Data() : hash.expand(key.material, salt: salt, info: info, count: count)
    }
}
