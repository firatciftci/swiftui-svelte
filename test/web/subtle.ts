import { generateKeyPair, jwtVerify, SignJWT } from "jose";
import type { Case, Web } from "./suite.ts";
import { deep, equal, hex, ok, rejects } from "./assert.ts";
import vectors from "./subtle.json" with { type: "json" };

export const subtleCases: Array<Case> = [];

function test(name: string, run: Case["run"]): void {
  subtleCases.push({ name, run });
}

function bytes(value: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(value.match(/../gu) ?? [], (pair) =>
    Number.parseInt(pair, 16),
  );
}

function decoded(web: Web, value: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(web.atob(value), (character) =>
    character.charCodeAt(0),
  );
}

function utf8(web: Web, value: string): Uint8Array<ArrayBuffer> {
  return new web.TextEncoder().encode(value);
}

function flipped(value: ArrayBuffer, index: number): Uint8Array<ArrayBuffer> {
  const copy = Uint8Array.from(new Uint8Array(value));
  copy[index] = (copy[index] ?? 0) ^ 1;
  return copy;
}

test("crypto.subtle signs and verifies HMAC vectors", async (web) => {
  const { subtle } = web.crypto;
  const data = utf8(web, "what do ya want for nothing?");
  const expected = {
    "SHA-1": "effcdf6ae5eb2fa2d27416d5f184df9c259a7c79",
    "SHA-256":
      "5bdcc146bf60754e6a042426089575c75a003f089d2739839dec58b964ec3843",
    "SHA-512":
      "164b7a7bfcf819e2e395fbe73b56e0a387bd64222e831fd610270cd7ea2505549758bf75c05a994a6d034f65f8f0e6fdcaeab1a34d4a6b4b636e070a38bce737",
  };
  for (const [hash, mac] of Object.entries(expected)) {
    const key = await subtle.importKey(
      "raw",
      utf8(web, "Jefe"),
      { name: "hmac", hash },
      true,
      ["verify", "sign"],
    );
    equal(Object.prototype.toString.call(key), "[object CryptoKey]");
    equal(key.type, "secret");
    equal(key.extractable, true);
    deep(key.algorithm, { name: "HMAC", hash: { name: hash }, length: 32 });
    deep(key.usages, ["sign", "verify"]);
    const signature = await subtle.sign("HMAC", key, data);
    equal(hex(signature), mac, hash);
    equal(await subtle.verify({ name: "HMAC" }, key, signature, data), true);
    equal(await subtle.verify("HMAC", key, flipped(signature, 0), data), false);
  }
});

test("crypto.subtle checks HMAC key usages, formats, and lengths", async (web) => {
  const { subtle } = web.crypto;
  const algorithm = { name: "HMAC", hash: "SHA-256" };
  const secret = utf8(web, "Jefe");
  const verifier = await subtle.importKey("raw", secret, algorithm, false, [
    "verify",
  ]);
  await rejects(subtle.sign("HMAC", verifier, secret), "InvalidAccessError");
  await rejects(subtle.exportKey("raw", verifier), "InvalidAccessError");
  await rejects(
    subtle.importKey("raw", secret, algorithm, false, ["encrypt"]),
    "SyntaxError",
  );
  await rejects(
    subtle.importKey("raw", secret, algorithm, false, []),
    "SyntaxError",
  );
  await rejects(
    subtle.importKey("raw", secret, { name: "HMAC" }, false, ["sign"]),
    "TypeError",
  );
  await rejects(
    subtle.importKey("raw", secret, "HMAC-ish", false, ["sign"]),
    "NotSupportedError",
  );
  await rejects(
    subtle.encrypt(
      { name: "AES-GCM", iv: new Uint8Array(12) },
      verifier,
      secret,
    ),
    "InvalidAccessError",
  );

  const key = await subtle.importKey("raw", secret, algorithm, true, ["sign"]);
  deep(await subtle.exportKey("jwk", key), {
    kty: "oct",
    k: "SmVmZQ",
    alg: "HS256",
    ext: true,
    key_ops: ["sign"],
  });
  const imported = await subtle.importKey(
    "jwk",
    { kty: "oct", k: "SmVmZQ", alg: "HS256" },
    algorithm,
    false,
    ["sign"],
  );
  equal(
    hex(await subtle.sign("HMAC", imported, secret)),
    hex(await subtle.sign("HMAC", key, secret)),
  );
  await rejects(
    subtle.importKey(
      "jwk",
      { kty: "oct", k: "SmVmZQ", alg: "HS512" },
      algorithm,
      false,
      ["sign"],
    ),
    "DataError",
  );

  const generated = await subtle.generateKey(
    { name: "HMAC", hash: "SHA-512" },
    true,
    ["sign"],
  );
  ok(!("privateKey" in generated), "an HMAC key is a single key");
  deep(generated.algorithm, {
    name: "HMAC",
    hash: { name: "SHA-512" },
    length: 1024,
  });
  const exported = await subtle.exportKey("raw", generated);
  equal(exported.byteLength, 128);
});

test("crypto.subtle encrypts with AES-GCM vectors", async (web) => {
  const { subtle } = web.crypto;
  const key = await subtle.importKey(
    "raw",
    new Uint8Array(16),
    "AES-GCM",
    true,
    ["encrypt", "decrypt"],
  );
  deep(key.algorithm, { name: "AES-GCM", length: 128 });
  const iv = new Uint8Array(12);
  const sealed = await subtle.encrypt(
    { name: "AES-GCM", iv },
    key,
    new Uint8Array(16),
  );
  equal(
    hex(sealed),
    "0388dace60b6a392f328c2b971b2fe78ab6e47d42cec13bdf53a67b21257bddf",
  );
  equal(
    hex(await subtle.encrypt({ name: "AES-GCM", iv }, key, new Uint8Array())),
    "58e2fccefa7e3061367f1d57a4e7455a",
  );
  deep(
    new Uint8Array(await subtle.decrypt({ name: "AES-GCM", iv }, key, sealed)),
    new Uint8Array(16),
  );
  await rejects(
    subtle.decrypt({ name: "AES-GCM", iv }, key, flipped(sealed, 3)),
    "OperationError",
  );
  await rejects(
    subtle.decrypt({ name: "AES-GCM", iv }, key, new Uint8Array(8)),
    "OperationError",
  );

  const additionalData = utf8(web, "header");
  const message = utf8(web, "secret message");
  const tagged = await subtle.encrypt(
    { name: "AES-GCM", iv, additionalData },
    key,
    message,
  );
  deep(
    new Uint8Array(
      await subtle.decrypt(
        { name: "AES-GCM", iv, additionalData },
        key,
        tagged,
      ),
    ),
    message,
  );
  await rejects(
    subtle.decrypt(
      { name: "AES-GCM", iv, additionalData: utf8(web, "other") },
      key,
      tagged,
    ),
    "OperationError",
  );
  await rejects(
    subtle.importKey("raw", new Uint8Array(15), "AES-GCM", false, ["encrypt"]),
    "DataError",
  );

  const generated = await subtle.generateKey(
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt", "decrypt"],
  );
  deep(generated.algorithm, { name: "AES-GCM", length: 256 });
  const jwk = await subtle.exportKey("jwk", generated);
  equal(jwk.alg, "A256GCM");
  equal(jwk.k?.length, 43);
  deep(jwk.key_ops, ["encrypt", "decrypt"]);
  await rejects(
    subtle.generateKey({ name: "AES-GCM", length: 100 }, true, ["encrypt"]),
    "OperationError",
  );
});

test("crypto.subtle takes long AES-GCM ivs and short tags", async (web) => {
  const { subtle } = web.crypto;
  const key = await subtle.importKey(
    "raw",
    Uint8Array.from({ length: 16 }, (_, index) => index),
    "AES-GCM",
    false,
    ["encrypt", "decrypt"],
  );
  const message = utf8(web, "hello, world");
  const additionalData = utf8(web, "ad");
  for (const [ivLength, tagLength, expected] of [
    [12, 96, "c775b0e19f24fdf0990eedbc1183c29887afe90fcd2f2526"],
    [16, 128, "a5206b6e773d01fadb7b00df674fbb033bd31884e518bbd649f2c1c8"],
    [60, 32, "2203f059a615faa8288a525c7db0501f"],
  ] as const) {
    const iv = Uint8Array.from({ length: ivLength }, (_, index) => 255 - index);
    const params = { name: "AES-GCM", iv, tagLength, additionalData };
    const sealed = await subtle.encrypt(params, key, message);
    equal(hex(sealed), expected, `a ${String(ivLength)}-byte iv`);
    deep(new Uint8Array(await subtle.decrypt(params, key, sealed)), message);
    await rejects(
      subtle.decrypt(params, key, flipped(sealed, sealed.byteLength - 1)),
      "OperationError",
    );
  }
});

test("crypto.subtle encrypts with AES-CBC and AES-CTR vectors", async (web) => {
  const { subtle } = web.crypto;
  const raw = bytes("2b7e151628aed2a6abf7158809cf4f3c");
  const plaintext = bytes(
    "6bc1bee22e409f96e93d7e117393172aae2d8a571e03ac9c9eb76fac45af8e51",
  );
  const cbc = await subtle.importKey("raw", raw, "AES-CBC", false, [
    "encrypt",
    "decrypt",
  ]);
  const iv = bytes("000102030405060708090a0b0c0d0e0f");
  const encrypted = await subtle.encrypt(
    { name: "AES-CBC", iv },
    cbc,
    plaintext.subarray(0, 16),
  );
  equal(encrypted.byteLength, 32);
  equal(hex(encrypted.slice(0, 16)), "7649abac8119b246cee98e9b12e9197d");
  deep(
    new Uint8Array(
      await subtle.decrypt({ name: "AES-CBC", iv }, cbc, encrypted),
    ),
    plaintext.subarray(0, 16),
  );
  await rejects(
    subtle.decrypt({ name: "AES-CBC", iv }, cbc, flipped(encrypted, 15)),
    "OperationError",
  );
  await rejects(
    subtle.encrypt({ name: "AES-CBC", iv: new Uint8Array(8) }, cbc, plaintext),
    "OperationError",
  );

  const ctr = await subtle.importKey("raw", raw, "AES-CTR", false, [
    "encrypt",
    "decrypt",
  ]);
  const counter = bytes("f0f1f2f3f4f5f6f7f8f9fafbfcfdfeff");
  equal(
    hex(
      await subtle.encrypt(
        { name: "AES-CTR", counter, length: 64 },
        ctr,
        plaintext,
      ),
    ),
    "874d6191b620e3261bef6864990db6ce9806f66b7970fdff8617187bb9fffdff",
  );
  const wrapped = await subtle.encrypt(
    { name: "AES-CTR", counter: bytes(`${"00".repeat(15)}ff`), length: 8 },
    ctr,
    new Uint8Array(32),
  );
  const restarted = await subtle.encrypt(
    { name: "AES-CTR", counter: new Uint8Array(16), length: 128 },
    ctr,
    new Uint8Array(16),
  );
  equal(hex(wrapped.slice(16)), hex(restarted));
  await rejects(
    subtle.encrypt({ name: "AES-CTR", counter, length: 0 }, ctr, plaintext),
    "OperationError",
  );
  await rejects(
    subtle.encrypt(
      { name: "AES-CTR", counter: new Uint8Array(8), length: 64 },
      ctr,
      plaintext,
    ),
    "OperationError",
  );
});

test("crypto.subtle wraps keys with AES-KW and with an encryption key", async (web) => {
  const { subtle } = web.crypto;
  const kek = await subtle.importKey(
    "raw",
    bytes("000102030405060708090a0b0c0d0e0f"),
    "AES-KW",
    false,
    ["wrapKey", "unwrapKey"],
  );
  const material = bytes("00112233445566778899aabbccddeeff");
  const inner = await subtle.importKey("raw", material, "AES-GCM", true, [
    "encrypt",
  ]);
  const wrapped = await subtle.wrapKey("raw", inner, kek, "AES-KW");
  equal(hex(wrapped), "1fa68b0a8112b447aef34bd8fb5a7b829d3e862371d2cfe5");
  const unwrapped = await subtle.unwrapKey(
    "raw",
    wrapped,
    kek,
    "AES-KW",
    "AES-GCM",
    true,
    ["encrypt"],
  );
  deep(unwrapped.algorithm, { name: "AES-GCM", length: 128 });
  deep(new Uint8Array(await subtle.exportKey("raw", unwrapped)), material);
  await rejects(
    subtle.unwrapKey(
      "raw",
      flipped(wrapped, 0),
      kek,
      "AES-KW",
      "AES-GCM",
      true,
      ["encrypt"],
    ),
    "OperationError",
  );

  const gcm = await subtle.importKey("raw", material, "AES-GCM", false, [
    "wrapKey",
    "unwrapKey",
  ]);
  const hmacAlgorithm = { name: "HMAC", hash: "SHA-256" };
  const hmac = await subtle.importKey(
    "raw",
    utf8(web, "Jefe"),
    hmacAlgorithm,
    true,
    ["sign"],
  );
  const iv = new Uint8Array(12);
  const sealed = await subtle.wrapKey("jwk", hmac, gcm, {
    name: "AES-GCM",
    iv,
  });
  const opened = await subtle.unwrapKey(
    "jwk",
    sealed,
    gcm,
    { name: "AES-GCM", iv },
    hmacAlgorithm,
    false,
    ["sign"],
  );
  equal(opened.extractable, false);
  const data = utf8(web, "data");
  equal(
    hex(await subtle.sign("HMAC", opened, data)),
    hex(await subtle.sign("HMAC", hmac, data)),
  );
});

test("crypto.subtle derives bits and keys with HKDF and PBKDF2", async (web) => {
  const { subtle } = web.crypto;
  const ikm = await subtle.importKey(
    "raw",
    new Uint8Array(22).fill(0x0b),
    "HKDF",
    false,
    ["deriveBits", "deriveKey"],
  );
  deep(ikm.algorithm, { name: "HKDF" });
  equal(ikm.extractable, false);
  const hkdf = {
    name: "HKDF",
    hash: "SHA-256",
    salt: bytes("000102030405060708090a0b0c"),
    info: bytes("f0f1f2f3f4f5f6f7f8f9"),
  };
  const okm =
    "3cb25f25faacd57a90434f64d0362f2a2d2d0a90cf1a5a4c5db02d56ecc4c5bf34007208d5b887185865";
  equal(hex(await subtle.deriveBits(hkdf, ikm, 336)), okm);
  await rejects(subtle.deriveBits(hkdf, ikm, 333), "OperationError");
  await rejects(
    subtle.importKey("raw", new Uint8Array(8), "HKDF", true, ["deriveBits"]),
    "SyntaxError",
  );
  const derived = await subtle.deriveKey(
    hkdf,
    ikm,
    { name: "AES-GCM", length: 256 },
    true,
    ["encrypt"],
  );
  deep(derived.algorithm, { name: "AES-GCM", length: 256 });
  equal(hex(await subtle.exportKey("raw", derived)), okm.slice(0, 64));

  const password = await subtle.importKey(
    "raw",
    utf8(web, "password"),
    { name: "PBKDF2" },
    false,
    ["deriveBits", "deriveKey"],
  );
  const salt = utf8(web, "salt");
  const expected: Array<[string, number, string]> = [
    ["SHA-1", 1, "0c60c80f961f0e71f3a9b524af6012062fe037a6"],
    ["SHA-1", 4096, "4b007901b765489abead49d926f721d065a429c1"],
    [
      "SHA-256",
      1,
      "120fb6cffcf8b32c43e7225256c4f837a86548c92ccc35480805987cb70be17b",
    ],
  ];
  for (const [hash, iterations, result] of expected) {
    const length = result.length * 4;
    const bits = await subtle.deriveBits(
      { name: "PBKDF2", hash, salt, iterations },
      password,
      length,
    );
    equal(hex(bits), result, `${hash} × ${String(iterations)}`);
  }
  await rejects(
    subtle.deriveBits(
      { name: "PBKDF2", hash: "SHA-256", salt, iterations: 0 },
      password,
      256,
    ),
    "OperationError",
  );
  const hmac = await subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: 1 },
    password,
    { name: "HMAC", hash: "SHA-256", length: 256 },
    true,
    ["sign"],
  );
  deep(hmac.algorithm, {
    name: "HMAC",
    hash: { name: "SHA-256" },
    length: 256,
  });
  equal(hex(await subtle.exportKey("raw", hmac)), expected[2]?.[2]);
});

test("crypto.subtle signs with ECDSA on each curve", async (web) => {
  const { subtle } = web.crypto;
  const data = utf8(web, "hello");
  const curves: Array<[string, string, number]> = [
    ["P-256", "SHA-256", 64],
    ["P-384", "SHA-384", 96],
    ["P-521", "SHA-512", 132],
  ];
  for (const [namedCurve, hash, length] of curves) {
    const pair = await subtle.generateKey({ name: "ECDSA", namedCurve }, true, [
      "sign",
      "verify",
    ]);
    deep(pair.publicKey.algorithm, { name: "ECDSA", namedCurve });
    equal(pair.publicKey.type, "public");
    equal(pair.privateKey.type, "private");
    deep(pair.publicKey.usages, ["verify"]);
    deep(pair.privateKey.usages, ["sign"]);
    const signature = await subtle.sign(
      { name: "ECDSA", hash },
      pair.privateKey,
      data,
    );
    equal(signature.byteLength, length, namedCurve);
    const algorithm = { name: "ECDSA", hash };
    equal(
      await subtle.verify(algorithm, pair.publicKey, signature, data),
      true,
    );
    equal(
      await subtle.verify(algorithm, pair.publicKey, signature, utf8(web, "x")),
      false,
    );
    equal(
      await subtle.verify(algorithm, pair.publicKey, signature.slice(1), data),
      false,
    );

    const raw = await subtle.exportKey("raw", pair.publicKey);
    equal(raw.byteLength, length + 1);
    equal(new Uint8Array(raw)[0], 4);
    const jwk = await subtle.exportKey("jwk", pair.privateKey);
    equal(jwk.kty, "EC");
    equal(jwk.crv, namedCurve);
    ok(jwk.d != null && jwk.x != null && jwk.y != null, "a private JWK");
    for (const [format, key] of [
      ["spki", pair.publicKey],
      ["raw", pair.publicKey],
    ] as const) {
      const imported = await subtle.importKey(
        format,
        await subtle.exportKey(format, key),
        { name: "ECDSA", namedCurve },
        true,
        ["verify"],
      );
      equal(await subtle.verify(algorithm, imported, signature, data), true);
    }
    const signers = [
      await subtle.importKey(
        "pkcs8",
        await subtle.exportKey("pkcs8", pair.privateKey),
        { name: "ECDSA", namedCurve },
        false,
        ["sign"],
      ),
      await subtle.importKey("jwk", jwk, { name: "ECDSA", namedCurve }, false, [
        "sign",
      ]),
    ];
    for (const signer of signers) {
      const signed = await subtle.sign(algorithm, signer, data);
      equal(await subtle.verify(algorithm, pair.publicKey, signed, data), true);
    }
  }
  const pair = await subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" },
    true,
    ["sign"],
  );
  await rejects(subtle.exportKey("raw", pair.privateKey), "InvalidAccessError");
  await rejects(
    subtle.importKey(
      "spki",
      await subtle.exportKey("spki", pair.publicKey),
      { name: "ECDSA", namedCurve: "P-384" },
      false,
      ["verify"],
    ),
    "DataError",
  );
});

test("crypto.subtle reads EC keys that another implementation wrote", async (web) => {
  const { subtle } = web.crypto;
  const curve = { name: "ECDSA", namedCurve: "P-256" };
  const verifier = await subtle.importKey(
    "spki",
    decoded(web, vectors.ec.spki),
    curve,
    false,
    ["verify"],
  );
  equal(
    await subtle.verify(
      { name: "ECDSA", hash: "SHA-256" },
      verifier,
      bytes(vectors.ec.signature),
      utf8(web, "hello"),
    ),
    true,
  );
  const ecdh = { name: "ECDH", namedCurve: "P-256" };
  const own = await subtle.importKey(
    "pkcs8",
    decoded(web, vectors.ec.pkcs8),
    ecdh,
    true,
    ["deriveBits", "deriveKey"],
  );
  deep(own.usages, ["deriveKey", "deriveBits"]);
  const peer = await subtle.importKey(
    "spki",
    decoded(web, vectors.ec.peer),
    ecdh,
    true,
    [],
  );
  equal(
    hex(await subtle.deriveBits({ name: "ECDH", public: peer }, own, 256)),
    vectors.ec.shared,
  );
  equal(
    hex(await subtle.deriveBits({ name: "ECDH", public: peer }, own, 128)),
    vectors.ec.shared.slice(0, 32),
  );
  equal(
    hex(await subtle.exportKey("pkcs8", own)),
    hex(decoded(web, vectors.ec.pkcs8)),
  );
  equal(
    hex(await subtle.exportKey("spki", peer)),
    hex(decoded(web, vectors.ec.peer)),
  );
  const key = await subtle.deriveKey(
    { name: "ECDH", public: peer },
    own,
    { name: "AES-GCM", length: 128 },
    true,
    ["encrypt"],
  );
  equal(
    hex(await subtle.exportKey("raw", key)),
    vectors.ec.shared.slice(0, 32),
  );
  const other = await subtle.generateKey(
    { name: "ECDH", namedCurve: "P-384" },
    false,
    ["deriveBits"],
  );
  await rejects(
    subtle.deriveBits({ name: "ECDH", public: other.publicKey }, own, 256),
    "InvalidAccessError",
  );
  await rejects(
    subtle.deriveBits({ name: "ECDH", public: own }, own, 256),
    "InvalidAccessError",
  );
});

test("crypto.subtle signs with Ed25519 and agrees with X25519 vectors", async (web) => {
  const { subtle } = web.crypto;
  const secret =
    "9d61b19deffd5a60ba844af492ec2cc44449c5697b326919703bac031cae7f60";
  const publicKey =
    "d75a980182b10ab7d54bfed3c964073a0ee172f3daa62325af021a68f707511a";
  const signature =
    "e5564300c360ac729086e2cc806e828a84877f1eb8e5d974d873e065224901555fb8821590a33bacc61e39701cf9b46bd25bf5f0595bbe24655141438e7a100b";
  const verifier = await subtle.importKey(
    "raw",
    bytes(publicKey),
    "Ed25519",
    true,
    ["verify"],
  );
  deep(verifier.algorithm, { name: "Ed25519" });
  const empty = new Uint8Array();
  equal(
    await subtle.verify("Ed25519", verifier, bytes(signature), empty),
    true,
  );
  equal(
    await subtle.verify("Ed25519", verifier, bytes(signature), utf8(web, "x")),
    false,
  );
  const signer = await subtle.importKey(
    "pkcs8",
    bytes(`302e020100300506032b657004220420${secret}`),
    { name: "Ed25519" },
    true,
    ["sign"],
  );
  const signed = await subtle.sign("Ed25519", signer, empty);
  equal(signed.byteLength, 64);
  equal(await subtle.verify("Ed25519", verifier, signed, empty), true);
  const jwk = await subtle.exportKey("jwk", signer);
  equal(jwk.kty, "OKP");
  equal(jwk.crv, "Ed25519");
  equal(
    hex(decoded(web, (jwk.x ?? "").replaceAll("-", "+").replaceAll("_", "/"))),
    publicKey,
  );
  equal(
    hex(await subtle.exportKey("spki", verifier)),
    `302a300506032b6570032100${publicKey}`,
  );
  const pair = await subtle.generateKey("Ed25519", false, ["sign", "verify"]);
  deep(pair.publicKey.usages, ["verify"]);
  equal(pair.publicKey.extractable, true);
  const generated = await subtle.sign("Ed25519", pair.privateKey, empty);
  equal(await subtle.verify("Ed25519", pair.publicKey, generated, empty), true);

  const alice = await subtle.importKey(
    "pkcs8",
    bytes(
      "302e020100300506032b656e04220420" +
        "77076d0a7318a57d3c16c17251b26645df4c2f87ebc0992ab177fba51db92c2a",
    ),
    "X25519",
    false,
    ["deriveBits"],
  );
  const bob = await subtle.importKey(
    "raw",
    bytes("de9edb7d7b7dc1b4d35b61c2ece435373f8343c85b78674dadfc7e146f882b4f"),
    "X25519",
    true,
    [],
  );
  equal(
    hex(await subtle.deriveBits({ name: "X25519", public: bob }, alice, null)),
    "4a5d9d5ba4ce2de1728e3bf480350f25e07e21c947d19e3376f09b3c1e161742",
  );
  const agreed = await subtle.generateKey({ name: "X25519" }, true, [
    "deriveKey",
  ]);
  deep(agreed.publicKey.usages, []);
  deep(agreed.privateKey.usages, ["deriveKey"]);
});

test("crypto.subtle signs and encrypts with RSA", async (web) => {
  const { subtle } = web.crypto;
  const data = utf8(web, "hello");
  const pkcs8 = decoded(web, vectors.rsa.pkcs8);
  const spki = decoded(web, vectors.rsa.spki);
  const pkcs1 = { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
  const signer = await subtle.importKey("pkcs8", pkcs8, pkcs1, true, ["sign"]);
  deep(signer.algorithm, {
    name: "RSASSA-PKCS1-v1_5",
    modulusLength: 2048,
    publicExponent: new Uint8Array([1, 0, 1]),
    hash: { name: "SHA-256" },
  });
  equal(hex(await subtle.sign(pkcs1, signer, data)), vectors.rsa.signature);
  const verifier = await subtle.importKey("spki", spki, pkcs1, true, [
    "verify",
  ]);
  equal(
    await subtle.verify(pkcs1, verifier, bytes(vectors.rsa.signature), data),
    true,
  );
  equal(hex(await subtle.exportKey("pkcs8", signer)), hex(pkcs8));
  equal(hex(await subtle.exportKey("spki", verifier)), hex(spki));
  const jwk = await subtle.exportKey("jwk", signer);
  equal(jwk.kty, "RSA");
  equal(jwk.alg, "RS256");
  equal(jwk.e, "AQAB");
  ok(
    ["n", "d", "p", "q", "dp", "dq", "qi"].every(
      (name) => typeof Reflect.get(jwk, name) === "string",
    ),
    "a private RSA JWK",
  );
  const fromJWK = await subtle.importKey("jwk", jwk, pkcs1, false, ["sign"]);
  equal(hex(await subtle.sign(pkcs1, fromJWK, data)), vectors.rsa.signature);

  const pss = { name: "RSA-PSS", hash: "SHA-256" };
  const pssSigner = await subtle.importKey("pkcs8", pkcs8, pss, false, [
    "sign",
  ]);
  const pssVerifier = await subtle.importKey("spki", spki, pss, false, [
    "verify",
  ]);
  const pssSignature = await subtle.sign(
    { name: "RSA-PSS", saltLength: 32 },
    pssSigner,
    data,
  );
  equal(
    await subtle.verify(
      { name: "RSA-PSS", saltLength: 32 },
      pssVerifier,
      pssSignature,
      data,
    ),
    true,
  );

  const oaep = { name: "RSA-OAEP", hash: "SHA-256" };
  const decrypter = await subtle.importKey("pkcs8", pkcs8, oaep, false, [
    "decrypt",
  ]);
  deep(
    new Uint8Array(
      await subtle.decrypt(
        { name: "RSA-OAEP" },
        decrypter,
        decoded(web, vectors.rsa.oaep),
      ),
    ),
    data,
  );
  const encrypter = await subtle.importKey("spki", spki, oaep, false, [
    "encrypt",
  ]);
  const ciphertext = await subtle.encrypt(
    { name: "RSA-OAEP" },
    encrypter,
    data,
  );
  deep(
    new Uint8Array(
      await subtle.decrypt({ name: "RSA-OAEP" }, decrypter, ciphertext),
    ),
    data,
  );

  const pair = await subtle.generateKey(
    {
      name: "RSA-PSS",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-384",
    },
    false,
    ["sign", "verify"],
  );
  deep(pair.publicKey.algorithm, {
    name: "RSA-PSS",
    modulusLength: 2048,
    publicExponent: new Uint8Array([1, 0, 1]),
    hash: { name: "SHA-384" },
  });
  const generated = await subtle.sign(
    { name: "RSA-PSS", saltLength: 48 },
    pair.privateKey,
    data,
  );
  equal(
    await subtle.verify(
      { name: "RSA-PSS", saltLength: 48 },
      pair.publicKey,
      generated,
      data,
    ),
    true,
  );
});

test("crypto.subtle keys clone with structuredClone", async (web) => {
  const { subtle } = web.crypto;
  const key = await subtle.importKey(
    "raw",
    utf8(web, "Jefe"),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const copy = web.structuredClone(key);
  ok(copy !== key, "a new key");
  deep(copy.algorithm, key.algorithm);
  deep(copy.usages, key.usages);
  equal(copy.extractable, false);
  const data = utf8(web, "data");
  equal(
    hex(await subtle.sign("HMAC", copy, data)),
    hex(await subtle.sign("HMAC", key, data)),
  );
});

test("jose signs and verifies JWTs with HS256, ES256, RS256, and EdDSA", async (web) => {
  const secret = utf8(web, "a secret that is at least thirty-two bytes");
  const token = await new SignJWT({ sub: "user" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("2h")
    .sign(secret);
  const verified = await jwtVerify(token, secret);
  equal(verified.payload.sub, "user");
  await rejects(
    jwtVerify(token, utf8(web, "another secret of thirty-two bytes!")),
  );
  for (const alg of ["ES256", "RS256", "EdDSA"]) {
    const { privateKey, publicKey } = await generateKeyPair(alg);
    const signed = await new SignJWT({ sub: alg })
      .setProtectedHeader({ alg })
      .sign(privateKey);
    const { payload } = await jwtVerify(signed, publicKey);
    equal(payload.sub, alg);
  }
});

test("crypto.subtle checks padding, long GCM ivs, and usage names", async (web) => {
  const { subtle } = web.crypto;
  const iv = new Uint8Array(16);
  const cbc = await subtle.importKey(
    "raw",
    new Uint8Array(16),
    "AES-CBC",
    false,
    ["encrypt", "decrypt"],
  );
  const empty = await subtle.encrypt(
    { name: "AES-CBC", iv },
    cbc,
    new Uint8Array(),
  );
  equal(empty.byteLength, 16);
  const opened = await subtle.decrypt({ name: "AES-CBC", iv }, cbc, empty);
  equal(opened.byteLength, 0);
  const block = await subtle.encrypt(
    { name: "AES-CBC", iv },
    cbc,
    new Uint8Array(16),
  );
  await rejects(
    subtle.decrypt({ name: "AES-CBC", iv }, cbc, flipped(block, 14)),
    "OperationError",
  );
  await rejects(
    subtle.decrypt({ name: "AES-CBC", iv }, cbc, new Uint8Array(15)),
    "OperationError",
  );

  const gcm = await subtle.importKey(
    "raw",
    new Uint8Array(16),
    "AES-GCM",
    false,
    ["encrypt"],
  );
  const longIV = Uint8Array.from({ length: 16 }, (_, index) => index);
  equal(
    hex(await subtle.encrypt({ name: "AES-GCM", iv: longIV }, gcm, iv)),
    "d36752e3d40d947bc8b6793351e4141cefc74248a9a230b3dd1556c824159cb5",
  );
  await rejects(
    subtle.importKey("raw", iv, "AES-GCM", false, ["bogus" as KeyUsage]),
    "TypeError",
  );
  const digests = await Promise.all(
    Array.from({ length: 20 }, async (_, index) =>
      hex(await subtle.digest("SHA-256", new Uint8Array([index]))),
    ),
  );
  equal(new Set(digests).size, 20);
  equal(
    digests[0],
    "6e340b9cffb37a989ca544e6bb780a2c78901d3fb33738768511a30617afa01d",
  );
});
