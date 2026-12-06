import { describe, it, expect } from "vitest";
import { generateKeyPairSync } from "node:crypto";
import {
  generateKeyPair,
  privateKeyFromB64,
  privateKeyFromSeedB64,
  publicKeyFromPem,
  publicPemFromPrivate,
  publicPemMatchesPrivate,
  signBadge,
  verifyBadge,
} from "./crypto-node.js";
import type { Badge } from "./types.js";

const sampleBadge: Badge = {
  vendor: "acme-cloud",
  application: "cloud-sso",
  version: "1.0.0",
  badge_types: ["free-oidc-support"],
  status: "certified",
  issued_at: "2026-12-01T12:00:00Z",
  expires_at: "2027-12-01T12:00:00Z",
  evidence_urls: ["https://example.org/docs/oidc"],
  notes: "key-format tests",
  digital_signature: "",
};

/** A disposable Ed25519 keypair in every representation the loader handles. */
function freshKeyMaterial() {
  const { seedB64, publicKeyPem } = generateKeyPair();
  const priv = privateKeyFromSeedB64(seedB64);
  const pkcs8Der = priv.export({ format: "der", type: "pkcs8" }) as Buffer;
  return { seedB64, publicKeyPem, priv, pkcs8Der, pkcs8B64: pkcs8Der.toString("base64") };
}

/** Assert privateKeyFromB64 throws, and the message never echoes the input. */
function expectRejectionWithoutEcho(input: string, pattern: RegExp): void {
  let message = "";
  try {
    privateKeyFromB64(input);
  } catch (err) {
    message = String(err);
  }
  expect(message).toMatch(pattern);
  if (input.length > 0) {
    expect(message).not.toContain(input);
  }
}

describe("privateKeyFromB64 — accepted formats", () => {
  it("accepts a base64 raw 32-byte seed (delegating to the seed path)", () => {
    const { seedB64, publicKeyPem } = freshKeyMaterial();
    const priv = privateKeyFromB64(seedB64);
    const badge = { ...sampleBadge };
    badge.digital_signature = signBadge(badge, priv);
    expect(verifyBadge(badge, publicKeyFromPem(publicKeyPem))).toBe(true);
  });

  it("accepts base64 PKCS8 DER of the SAME key and signs identically", () => {
    const { seedB64, pkcs8B64 } = freshKeyMaterial();
    const fromSeed = privateKeyFromB64(seedB64);
    const fromPkcs8 = privateKeyFromB64(pkcs8B64);
    // Ed25519 is deterministic: the same key over the same canonical bytes
    // must yield byte-identical signatures whichever representation loaded it.
    const badge = { ...sampleBadge };
    expect(signBadge(badge, fromPkcs8)).toBe(signBadge(badge, fromSeed));
  });

  it("tolerates surrounding whitespace (trimmed secrets from files)", () => {
    const { pkcs8B64, publicKeyPem } = freshKeyMaterial();
    const priv = privateKeyFromB64(`\n  ${pkcs8B64}  \n`);
    expect(publicPemMatchesPrivate(publicKeyPem, priv)).toBe(true);
  });

  it("a badge signed via the seed path still verifies after a PKCS8 reload", () => {
    const { seedB64, pkcs8B64, publicKeyPem } = freshKeyMaterial();
    const badge = { ...sampleBadge };
    badge.digital_signature = signBadge(badge, privateKeyFromSeedB64(seedB64));
    // Reload the key from its PKCS8 form and re-derive the public key: the
    // existing signature must remain valid — no re-signing required.
    const reloaded = privateKeyFromB64(pkcs8B64);
    const pub = publicKeyFromPem(publicPemFromPrivate(reloaded));
    expect(verifyBadge(badge, pub)).toBe(true);
    expect(verifyBadge(badge, publicKeyFromPem(publicKeyPem))).toBe(true);
  });
});

describe("privateKeyFromB64 — rejected inputs", () => {
  it("rejects invalid base64 (strict shape, no silent garbage-skipping)", () => {
    expectRejectionWithoutEcho("not base64!!", /not valid base64/);
    expectRejectionWithoutEcho("####", /not valid base64/);
    // Length not a multiple of 4: Buffer.from would still "decode" this.
    expectRejectionWithoutEcho("abcde", /not valid base64/);
    // Misplaced padding.
    expectRejectionWithoutEcho("ab=c", /not valid base64/);
    expectRejectionWithoutEcho("", /not valid base64/);
  });

  it("rejects 31/33/47-byte blobs (neither seed nor PKCS8)", () => {
    for (const len of [31, 33, 47]) {
      const blob = Buffer.alloc(len, 0xab).toString("base64");
      expectRejectionWithoutEcho(
        blob,
        new RegExp(
          `neither a raw 32-byte Ed25519 seed nor valid PKCS8 DER \\(decoded ${len} bytes\\)`,
        ),
      );
    }
  });

  it("rejects malformed DER (one corrupted byte in a valid PKCS8 key)", () => {
    const { pkcs8Der } = freshKeyMaterial();
    const corrupted = Buffer.from(pkcs8Der);
    corrupted[1] ^= 0xff; // break the outer SEQUENCE length — the DER parser must fail
    expectRejectionWithoutEcho(
      corrupted.toString("base64"),
      /neither a raw 32-byte Ed25519 seed nor valid PKCS8 DER/,
    );
  });

  it("rejects a PKCS8 X25519 key, naming the algorithm", () => {
    const { privateKey } = generateKeyPairSync("x25519");
    const b64 = (privateKey.export({ format: "der", type: "pkcs8" }) as Buffer).toString(
      "base64",
    );
    expectRejectionWithoutEcho(b64, /"x25519".*only ed25519 is supported/);
  });

  it("rejects a PKCS8 EC P-256 key, naming the algorithm", () => {
    const { privateKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
    const b64 = (privateKey.export({ format: "der", type: "pkcs8" }) as Buffer).toString(
      "base64",
    );
    expectRejectionWithoutEcho(b64, /"ec".*only ed25519 is supported/);
  });

  it("rejects a PKCS8 RSA key, naming the algorithm", () => {
    const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
    const b64 = (privateKey.export({ format: "der", type: "pkcs8" }) as Buffer).toString(
      "base64",
    );
    expectRejectionWithoutEcho(b64, /"rsa".*only ed25519 is supported/);
  });
});

describe("publicPemMatchesPrivate", () => {
  it("is true for the matching pair, whichever representation loaded the key", () => {
    const { seedB64, pkcs8B64, publicKeyPem } = freshKeyMaterial();
    expect(publicPemMatchesPrivate(publicKeyPem, privateKeyFromB64(seedB64))).toBe(true);
    expect(publicPemMatchesPrivate(publicKeyPem, privateKeyFromB64(pkcs8B64))).toBe(true);
  });

  it("is false for a different key", () => {
    const a = freshKeyMaterial();
    const b = freshKeyMaterial();
    expect(publicPemMatchesPrivate(b.publicKeyPem, a.priv)).toBe(false);
  });

  it("compares canonical SPKI DER, not PEM text", () => {
    const { priv, publicKeyPem } = freshKeyMaterial();
    // Same key, different PEM spelling (extra blank line + CRLF endings).
    const respelled = publicKeyPem.trim().replace(/\n/g, "\r\n") + "\r\n\r\n";
    expect(publicPemMatchesPrivate(respelled, priv)).toBe(true);
  });
});

describe("privateKeyFromB64 accepts pasted PEM and wrapped base64", () => {
  const { seedB64, publicKeyPem } = generateKeyPair();
  const priv = privateKeyFromSeedB64(seedB64);
  const pem = priv.export({ format: "pem", type: "pkcs8" }).toString();
  const badge = {
    spec_version: "2",
    vendor: "v",
    application: "a",
    version: "1",
    badge_types: ["free-sso-idp"],
    status: "certified",
    issued_at: "2026-12-01T00:00:00Z",
    expires_at: "2027-12-01T00:00:00Z",
    digital_signature: "",
  } as Badge;

  it("accepts the PKCS8 PEM itself, with identical signatures", () => {
    const fromPem = privateKeyFromB64(pem);
    expect(signBadge(badge, fromPem)).toBe(signBadge(badge, priv));
    expect(publicPemMatchesPrivate(publicKeyPem, fromPem)).toBe(true);
  });

  it("accepts CRLF line endings in the PEM", () => {
    const crlf = pem.replace(/\n/g, "\r\n");
    expect(signBadge(badge, privateKeyFromB64(crlf))).toBe(signBadge(badge, priv));
  });

  it("rejects non-PKCS8 PEM blocks by type", () => {
    const openssh = "-----BEGIN OPENSSH PRIVATE KEY-----\nAAAA\n-----END OPENSSH PRIVATE KEY-----";
    expect(() => privateKeyFromB64(openssh)).toThrow(/unsupported PEM type/);
    const encrypted = "-----BEGIN ENCRYPTED PRIVATE KEY-----\nAAAA\n-----END ENCRYPTED PRIVATE KEY-----";
    expect(() => privateKeyFromB64(encrypted)).toThrow(/unsupported PEM type/);
  });

  it("accepts base64 wrapped across lines", () => {
    const der64 = priv.export({ format: "der", type: "pkcs8" }).toString("base64");
    const wrapped = der64.slice(0, 32) + "\n" + der64.slice(32);
    expect(signBadge(badge, privateKeyFromB64(wrapped))).toBe(signBadge(badge, priv));
  });
});
