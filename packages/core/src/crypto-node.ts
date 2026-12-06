/**
 * Ed25519 signing/verification on Node, over the shared canonicalization.
 *
 * The Initiative's private key is distributed base64-encoded (the
 * `OAC_PRIVATE_KEY_B64` secret) as EITHER a raw 32-byte Ed25519 seed or a
 * PKCS8 DER Ed25519 key — `privateKeyFromB64` accepts both. `node:crypto`
 * builds Ed25519 KeyObjects only from PKCS8 (private) / SPKI (public) DER, so
 * a raw seed is wrapped in the fixed RFC 8410 PKCS8 prefix.
 *
 * Node-only module — never part of the browser bundle.
 */
import {
  createPrivateKey,
  createPublicKey,
  generateKeyPairSync,
  sign as edSign,
  verify as edVerify,
  type KeyObject,
} from "node:crypto";
import { canonicalBytesInput } from "./canonicalize.js";

// PKCS8 prefix for an Ed25519 private key (RFC 8410); the 32-byte seed follows.
// SEQ { INT 0, SEQ { OID 1.3.101.112 }, OCTET STRING { OCTET STRING(seed) } }
const PKCS8_ED25519_PREFIX = Buffer.from(
  "302e020100300506032b657004220420",
  "hex",
);

/** Build an Ed25519 private KeyObject from a base64 raw 32-byte seed. */
export function privateKeyFromSeedB64(seedB64: string): KeyObject {
  const seed = Buffer.from(seedB64.trim(), "base64");
  if (seed.length !== 32) {
    throw new Error(`expected a 32-byte Ed25519 seed, got ${seed.length} bytes`);
  }
  const der = Buffer.concat([PKCS8_ED25519_PREFIX, seed]);
  return createPrivateKey({ key: der, format: "der", type: "pkcs8" });
}

// Strict base64 shape: canonical alphabet, 4-character groups, correct
// padding. `Buffer.from(s, "base64")` silently skips garbage characters, so a
// mangled secret would otherwise "decode" to some unrelated byte string.
const STRICT_B64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;

/**
 * Build an Ed25519 private KeyObject from a base64 value in EITHER supported
 * representation:
 *
 *   - base64 of the raw 32-byte seed (the historical `OAC_PRIVATE_KEY_B64`
 *     format) — delegates to {@link privateKeyFromSeedB64};
 *   - base64 of a PKCS8 DER Ed25519 private key (what `openssl genpkey`
 *     emits) — imported via the DER parser, then required to actually be
 *     Ed25519.
 *
 * Anything else is rejected: non-strict base64, decoded lengths that are
 * neither 32 bytes nor parseable PKCS8, malformed DER, and PKCS8 keys of any
 * other algorithm (RSA/EC/X25519/...). Error messages carry lengths and
 * formats only — never the key material.
 */
export function privateKeyFromB64(value: string): KeyObject {
  const trimmed = value.trim();
  // The PKCS8 PEM itself — what `openssl genpkey` prints — is accepted
  // as-is: secrets are routinely pasted with the armor still on (this is
  // exactly how a production signing run once failed).
  if (trimmed.includes("-----BEGIN")) {
    if (!trimmed.includes("-----BEGIN PRIVATE KEY-----")) {
      throw new Error(
        'unsupported PEM type — only an unencrypted PKCS8 "PRIVATE KEY" block is accepted',
      );
    }
    let pemKey: KeyObject;
    try {
      pemKey = createPrivateKey({ key: trimmed, format: "pem" });
    } catch {
      throw new Error("invalid PKCS8 PEM private key");
    }
    if (pemKey.asymmetricKeyType !== "ed25519") {
      throw new Error(
        `PKCS8 private key algorithm is "${pemKey.asymmetricKeyType}" — only ed25519 is supported`,
      );
    }
    return pemKey;
  }
  // Base64 often arrives wrapped across lines; internal whitespace carries
  // no ambiguity, so compact it before the strict shape check.
  const compact = trimmed.replace(/\s+/g, "");
  if (compact.length === 0 || !STRICT_B64.test(compact)) {
    throw new Error(
      "private key is not valid base64 (expected the base64 of a raw 32-byte Ed25519 seed or of a PKCS8 DER Ed25519 key, or the PKCS8 PEM itself)",
    );
  }
  const decoded = Buffer.from(compact, "base64");
  if (decoded.length === 32) {
    return privateKeyFromSeedB64(compact);
  }
  // Not a raw seed — let the DER parser decide whether this is PKCS8. Never
  // guess from the length and never slice bytes out of the blob.
  let key: KeyObject;
  try {
    key = createPrivateKey({ key: decoded, format: "der", type: "pkcs8" });
  } catch {
    throw new Error(
      `private key is neither a raw 32-byte Ed25519 seed nor valid PKCS8 DER (decoded ${decoded.length} bytes)`,
    );
  }
  if (key.asymmetricKeyType !== "ed25519") {
    throw new Error(
      `PKCS8 private key algorithm is "${key.asymmetricKeyType}" — only ed25519 is supported`,
    );
  }
  return key;
}

/** Load an Ed25519 public KeyObject from an SPKI PEM string. */
export function publicKeyFromPem(pem: string): KeyObject {
  return createPublicKey({ key: pem, format: "pem", type: "spki" });
}

/** Derive the SPKI PEM public key from a private key — the two can never drift. */
export function publicPemFromPrivate(priv: KeyObject): string {
  return createPublicKey(priv)
    .export({ format: "pem", type: "spki" })
    .toString();
}

/**
 * Does the SPKI PEM public key match the given private key? Compares the
 * CANONICAL representation — both sides exported as SPKI DER bytes — never
 * PEM text, which can differ in wrapping/whitespace for the same key.
 */
export function publicPemMatchesPrivate(pem: string, priv: KeyObject): boolean {
  const fromPem = publicKeyFromPem(pem).export({ format: "der", type: "spki" });
  const fromPriv = createPublicKey(priv).export({ format: "der", type: "spki" });
  return fromPem.equals(fromPriv);
}

/** Recover the raw 32-byte seed (base64) from a private KeyObject. */
export function seedB64FromPrivate(priv: KeyObject): string {
  const der = priv.export({ format: "der", type: "pkcs8" });
  return der.subarray(der.length - 32).toString("base64");
}

export interface GeneratedKeyPair {
  seedB64: string;
  publicKeyPem: string;
}

/** Generate a fresh Ed25519 keypair as (seed base64, SPKI PEM). */
export function generateKeyPair(): GeneratedKeyPair {
  const { privateKey } = generateKeyPairSync("ed25519");
  return {
    seedB64: seedB64FromPrivate(privateKey),
    publicKeyPem: publicPemFromPrivate(privateKey),
  };
}

/** Sign a badge body, returning the base64 signature (algorithm is null for Ed25519). */
export function signBadge(badge: object, priv: KeyObject): string {
  const message = Buffer.from(canonicalBytesInput(badge), "utf8");
  return edSign(null, message, priv).toString("base64");
}

/** Verify a badge's `digital_signature` against a public key. */
export function verifyBadge(badge: object, pub: KeyObject): boolean {
  const signatureB64 = String(
    (badge as Record<string, unknown>)["digital_signature"] ?? "",
  );
  if (!signatureB64) return false;
  // Strict decode: Buffer.from(b64) silently ignores garbage characters,
  // so many mangled strings would "decode" — require the canonical base64
  // spelling of exactly 64 signature bytes.
  if (!/^[A-Za-z0-9+/]{86}==$/.test(signatureB64)) return false;
  const signature = Buffer.from(signatureB64, "base64");
  if (signature.length !== 64) return false;
  const message = Buffer.from(canonicalBytesInput(badge), "utf8");
  return edVerify(null, message, pub, signature);
}
