import { describe, it, expect } from "vitest";
import {
  canonicalize,
  canonicalBytesInput,
  findDuplicateJsonKey,
} from "./canonicalize.js";
import {
  generateKeyPair,
  privateKeyFromSeedB64,
  publicKeyFromPem,
  signBadge,
  verifyBadge,
} from "./crypto-node.js";
import type { Badge } from "./types.js";

describe("canonicalize guards", () => {
  it("honors toJSON exactly like JSON.stringify (Date)", () => {
    const d = new Date("2026-01-02T03:04:05.000Z");
    expect(canonicalize({ at: d })).toBe(JSON.stringify({ at: d }));
    expect(canonicalize({ at: d })).toBe('{"at":"2026-01-02T03:04:05.000Z"}');
  });

  it("a badge holding a Date signs the SAME bytes it persists (round-trip verifies)", () => {
    const { seedB64, publicKeyPem } = generateKeyPair();
    const priv = privateKeyFromSeedB64(seedB64);
    const pub = publicKeyFromPem(publicKeyPem);
    const badge = {
      spec_version: "2",
      vendor: "v",
      application: "a",
      version: "1",
      badge_types: ["free-sso-idp"],
      status: "certified",
      // Programmatic construction: a Date object, not a string.
      issued_at: new Date("2026-12-01T00:00:00Z") as unknown as string,
      expires_at: "2027-12-01T00:00:00Z",
      digital_signature: "",
    } as unknown as Badge;
    badge.digital_signature = signBadge(badge, priv);
    // Persist + reload, the way every real consumer sees it.
    const reloaded = JSON.parse(JSON.stringify(badge)) as Badge;
    expect(verifyBadge(reloaded, pub)).toBe(true);
  });

  it("throws on non-finite numbers instead of silently writing null", () => {
    expect(() => canonicalize({ n: NaN })).toThrow(TypeError);
    expect(() => canonicalize({ n: Infinity })).toThrow(TypeError);
    expect(() => canonicalize([-Infinity])).toThrow(TypeError);
  });

  it("matches JSON.stringify on number edge cases", () => {
    for (const n of [-0, 1e21, 1e-7, 9007199254740993, 0.1 + 0.2]) {
      expect(canonicalize({ n })).toBe(JSON.stringify({ n }));
    }
    expect(canonicalize({ n: -0 })).toBe('{"n":0}');
    expect(canonicalize({ n: 1e21 })).toBe('{"n":1e+21}');
  });

  it("sorts non-ASCII keys by UTF-16 code units, byte-exact", () => {
    const obj = { "é": 1, Z: 2, z: 3, "é😀": 4 };
    // Code-unit order: "Z" (0x5A) < "z" (0x7A) < "é" (0xE9) < "é😀".
    expect(canonicalize(obj)).toBe('{"Z":2,"z":3,"é":1,"é😀":4}');
  });

  it("deep nested arrays of objects with embedded undefined match JSON.stringify", () => {
    const v = { a: [{ b: undefined, c: [undefined, { d: 1 }] }], e: undefined };
    expect(canonicalize(v)).toBe(JSON.stringify(v));
  });

  it("canonicalBytesInput works when digital_signature is absent entirely", () => {
    const body = { vendor: "v", status: "pending" };
    expect(canonicalBytesInput(body)).toBe('{"status":"pending","vendor":"v"}');
  });
});

describe("findDuplicateJsonKey", () => {
  it("finds a top-level duplicate", () => {
    expect(findDuplicateJsonKey('{"a":1,"a":2}')).toBe("a");
  });

  it("finds a nested duplicate", () => {
    expect(findDuplicateJsonKey('{"a":1,"b":{"x":1,"y":2,"x":3}}')).toBe("x");
  });

  it("decodes escapes: \\u0073 collides with the plain spelling", () => {
    expect(findDuplicateJsonKey('{"status":1,"statu\\u0073":2}')).toBe("status");
  });

  it("same key in SIBLING objects is not a duplicate", () => {
    expect(findDuplicateJsonKey('{"a":{"k":1},"b":{"k":2}}')).toBeNull();
    expect(findDuplicateJsonKey('[{"k":1},{"k":2}]')).toBeNull();
  });

  it("duplicate-looking strings as VALUES are not keys", () => {
    expect(findDuplicateJsonKey('{"a":"x","b":"x","c":["x","x"]}')).toBeNull();
    // A value containing something that LOOKS like a key:value pair.
    expect(findDuplicateJsonKey('{"a":"\\"a\\": 1","b":2}')).toBeNull();
  });

  it("returns null on clean real-world documents", () => {
    const doc = JSON.stringify({
      spec_version: "2",
      vendor: "acme",
      checks: { docs: "https://x" },
      evidence_urls: ["https://a", "https://b"],
      notes: 'quote " and \\ backslash and {braces: "inside"}',
    });
    expect(findDuplicateJsonKey(doc)).toBeNull();
  });
});
