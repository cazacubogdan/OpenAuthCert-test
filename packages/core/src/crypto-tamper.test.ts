import { describe, it, expect } from "vitest";
import {
  generateKeyPair,
  privateKeyFromSeedB64,
  publicKeyFromPem,
  signBadge,
  verifyBadge,
} from "./crypto-node.js";
import type { Badge } from "./types.js";

const { seedB64, publicKeyPem } = generateKeyPair();
const priv = privateKeyFromSeedB64(seedB64);
const pub = publicKeyFromPem(publicKeyPem);

function signedBadge(): Badge {
  const badge: Badge = {
    spec_version: "2",
    vendor: "acme-cloud",
    application: "cloud-sso",
    version: "1.0.0",
    badge_types: ["free-sso-idp", "free-saml-support"],
    status: "certified",
    issued_at: "2026-12-01T12:00:00Z",
    expires_at: "2027-12-01T12:00:00Z",
    evidence_urls: ["https://example.org/docs"],
    notes: "original note",
    digital_signature: "",
  };
  badge.digital_signature = signBadge(badge, priv);
  return badge;
}

describe("tamper detection covers every signed field", () => {
  const tampers: Array<[string, (b: Badge) => void]> = [
    ["vendor", (b) => (b.vendor = "evil-corp")],
    ["application", (b) => (b.application = "other-app")],
    ["version", (b) => (b.version = "9.9.9")],
    ["badge_types[0]", (b) => (b.badge_types[0] = "free-ldap-support")],
    ["badge_types grows", (b) => b.badge_types.push("multi-idp-ready")],
    ["status", (b) => (b.status = "revoked")],
    ["spec_version", (b) => (b.spec_version = "3")],
    ["issued_at", (b) => (b.issued_at = "2020-01-01T00:00:00Z")],
    ["expires_at", (b) => (b.expires_at = "2099-01-01T00:00:00Z")],
    ["notes", (b) => (b.notes = "polished note")],
    ["evidence_urls[0]", (b) => (b.evidence_urls![0] = "https://evil.example")],
    ["submission appears", (b) => (b.submission = "community")],
    ["revoked_at appears", (b) => (b.revoked_at = "2026-12-02T00:00:00Z")],
  ];

  for (const [name, mutate] of tampers) {
    it(`altering ${name} invalidates the signature`, () => {
      const badge = signedBadge();
      expect(verifyBadge(badge, pub)).toBe(true);
      mutate(badge);
      expect(verifyBadge(badge, pub)).toBe(false);
    });
  }
});

describe("signature string strictness", () => {
  it("rejects truncated, suffixed, non-canonical and empty signatures", () => {
    const badge = signedBadge();
    const good = badge.digital_signature;

    badge.digital_signature = good.slice(0, 40);
    expect(verifyBadge(badge, pub)).toBe(false);

    badge.digital_signature = `${good}garbage`;
    expect(verifyBadge(badge, pub)).toBe(false);

    // Same decoded bytes, non-canonical spelling (whitespace smuggled in):
    badge.digital_signature = `${good.slice(0, 10)}\n${good.slice(10)}`;
    expect(verifyBadge(badge, pub)).toBe(false);

    badge.digital_signature = "";
    expect(verifyBadge(badge, pub)).toBe(false);

    badge.digital_signature = good;
    expect(verifyBadge(badge, pub)).toBe(true);
  });

  it("rejects a badge with no digital_signature key at all", () => {
    const badge = signedBadge() as Record<string, unknown>;
    delete badge.digital_signature;
    expect(verifyBadge(badge as object, pub)).toBe(false);
  });
});
