import { describe, it, expect } from "vitest";
import { BADGE_TYPES } from "./types.js";
import { badgeSchema } from "./schema-embedded.js";
import { schemaErrors } from "./schema.js";

const valid = {
  spec_version: "2",
  id: "9f1b6c2a-3d4e-4f5a-8b6c-7d8e9f0a1b2c",
  vendor: "acme-cloud",
  application: "cloud-sso",
  version: "1.0.0",
  badge_types: ["free-oidc-support"],
  status: "certified",
  issued_at: "2026-12-01T12:00:00Z",
  expires_at: "2027-12-01T12:00:00Z",
  evidence_urls: ["https://example.org/docs"],
  checks: { oidc_discovery: "https://example.org/.well-known/openid-configuration" },
  notes: "ok",
  digital_signature: "AA==",
};

describe("badge schema v2", () => {
  it("accepts a fully valid badge", () => {
    expect(schemaErrors(valid)).toEqual([]);
  });

  it("accepts a minimal badge without optional fields", () => {
    const { id, evidence_urls, checks, notes, ...minimal } = valid;
    void id; void evidence_urls; void checks; void notes;
    expect(schemaErrors(minimal)).toEqual([]);
  });

  it("rejects a missing expires_at", () => {
    const { expires_at, ...bad } = valid;
    void expires_at;
    expect(schemaErrors(bad).join(" ")).toMatch(/expires_at/);
  });

  it("rejects unknown badge_type and status", () => {
    expect(schemaErrors({ ...valid, badge_types: ["free-beer"] }).length).toBeGreaterThan(0);
    expect(schemaErrors({ ...valid, status: "golden" }).length).toBeGreaterThan(0);
  });

  it("requires revoked_at when status is revoked", () => {
    expect(schemaErrors({ ...valid, status: "revoked" }).join(" ")).toMatch(/revoked_at/);
    expect(
      schemaErrors({ ...valid, status: "revoked", revoked_at: "2026-12-02T00:00:00Z" }),
    ).toEqual([]);
  });

  it("rejects additional properties", () => {
    expect(schemaErrors({ ...valid, sneaky: true }).length).toBeGreaterThan(0);
  });

  it("rejects a malformed id (must be lowercase UUID v4)", () => {
    expect(schemaErrors({ ...valid, id: "not-a-uuid" }).length).toBeGreaterThan(0);
    expect(
      schemaErrors({ ...valid, id: "9F1B6C2A-3D4E-4F5A-8B6C-7D8E9F0A1B2C" }).length,
    ).toBeGreaterThan(0);
  });

  it("allows an unsigned badge only while pending or denied", () => {
    expect(schemaErrors({ ...valid, status: "pending", digital_signature: "" })).toEqual([]);
    expect(schemaErrors({ ...valid, status: "denied", digital_signature: "" })).toEqual([]);
    expect(
      schemaErrors({ ...valid, status: "certified", digital_signature: "" }).length,
    ).toBeGreaterThan(0);
    expect(
      schemaErrors({
        ...valid,
        status: "revoked",
        revoked_at: "2026-12-05T00:00:00Z",
        digital_signature: "",
      }).length,
    ).toBeGreaterThan(0);
  });

  it("rejects a bad ldap endpoint and a bad signature alphabet", () => {
    expect(
      schemaErrors({ ...valid, checks: { ldap: "ldap://host:389" } }).length,
    ).toBeGreaterThan(0);
    expect(schemaErrors({ ...valid, digital_signature: "***" }).length).toBeGreaterThan(0);
  });
});

describe("schema/type sync", () => {
  it("BADGE_TYPES matches the schema enum exactly", () => {
    const schemaEnum = (badgeSchema as any).properties.badge_types.items.enum as string[];
    expect([...BADGE_TYPES].sort()).toEqual([...schemaEnum].sort());
  });
});

describe("schema regression locks (review panel)", () => {
  it("rejects duplicate badge_types", () => {
    const b = { ...valid, badge_types: ["free-oidc-support", "free-oidc-support"] };
    expect(schemaErrors(b).length).toBeGreaterThan(0);
  });

  it("rejects an empty badge_types array", () => {
    const b = { ...valid, badge_types: [] };
    expect(schemaErrors(b).length).toBeGreaterThan(0);
  });

  it("rejects http:// in evidence_urls and every checks URL", () => {
    expect(schemaErrors({ ...valid, evidence_urls: ["http://x"] }).length).toBeGreaterThan(0);
    expect(
      schemaErrors({ ...valid, checks: { oidc_discovery: "http://x" } }).length,
    ).toBeGreaterThan(0);
    expect(
      schemaErrors({ ...valid, checks: { saml_metadata: "http://x" } }).length,
    ).toBeGreaterThan(0);
    expect(schemaErrors({ ...valid, checks: { docs: "http://x" } }).length).toBeGreaterThan(0);
  });

  it("requires spec_version to be exactly the string \"2\"", () => {
    const { spec_version, ...missing } = valid;
    void spec_version;
    expect(schemaErrors(missing).length).toBeGreaterThan(0);
    expect(schemaErrors({ ...valid, spec_version: "1" }).length).toBeGreaterThan(0);
    expect(schemaErrors({ ...valid, spec_version: 2 }).length).toBeGreaterThan(0);
  });

  it("accepts a pending application WITHOUT dates; requires them once certified", () => {
    const { issued_at, expires_at, id, evidence_urls, checks, notes, ...rest } = valid;
    void issued_at; void expires_at; void id; void evidence_urls; void checks; void notes;
    const pending = { ...rest, status: "pending", digital_signature: "" };
    expect(schemaErrors(pending)).toEqual([]);
    const certified = { ...rest, status: "certified", digital_signature: "AA==" };
    expect(schemaErrors(certified).length).toBeGreaterThan(0);
  });

  it("accepts the community submission flag and rejects unknown values", () => {
    expect(schemaErrors({ ...valid, submission: "community" })).toEqual([]);
    expect(schemaErrors({ ...valid, submission: "vendor" })).toEqual([]);
    expect(schemaErrors({ ...valid, submission: "anonymous" }).length).toBeGreaterThan(0);
  });
});

