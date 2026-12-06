import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { renewCandidates } from "./renew.js";
import type { ProbeState } from "./probe.js";
import type { Badge } from "@openauthcert/core";

// Fixed "now" so window math is deterministic: 2027-06-15T00:00:00Z.
const NOW = Date.parse("2027-06-15T00:00:00Z");

function writeRegistryBadge(root: string, badge: Badge): string {
  const dir = join(root, badge.vendor, badge.application);
  mkdirSync(dir, { recursive: true });
  const file = join(dir, `${badge.version}.json`);
  writeFileSync(file, JSON.stringify(badge, null, 2) + "\n");
  return file;
}

function makeBadge(overrides: Partial<Badge>): Badge {
  return {
    vendor: "acme-cloud",
    application: "cloud-sso",
    version: "1.0.0",
    badge_types: ["free-sso-idp"],
    status: "certified",
    issued_at: "2026-06-20T00:00:00Z",
    expires_at: "2027-06-20T00:00:00Z", // 5 days after NOW
    checks: { oidc_discovery: "https://x/.well-known/openid-configuration" },
    digital_signature: "AA==",
    ...overrides,
  };
}

const cleanState = (slug: string): ProbeState => ({
  [slug]: {
    consecutiveFailures: 0,
    lastResult: "pass",
    lastChecked: "2027-06-14T06:00:00Z",
  },
});

describe("renewCandidates", () => {
  let root: string;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "oac-renew-"));
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it("selects a certified badge expiring inside the window with a clean probe record", () => {
    writeRegistryBadge(root, makeBadge({}));
    const out = renewCandidates(root, cleanState("acme-cloud/cloud-sso/1.0.0"), {
      now: NOW,
    });
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({
      slug: "acme-cloud/cloud-sso/1.0.0",
      reason: "expiring",
      expires_at: "2027-06-20T00:00:00Z",
    });
  });

  it("selects a recently-expired badge inside the grace window, flagged as grace", () => {
    // Expired 10 days before NOW; default grace is 30 days.
    writeRegistryBadge(root, makeBadge({ expires_at: "2027-06-05T00:00:00Z" }));
    const out = renewCandidates(root, cleanState("acme-cloud/cloud-sso/1.0.0"), {
      now: NOW,
    });
    expect(out).toHaveLength(1);
    expect(out[0]?.reason).toBe("grace");
  });

  it("skips a badge expiring beyond the window (too early to renew)", () => {
    writeRegistryBadge(root, makeBadge({ expires_at: "2027-08-15T00:00:00Z" }));
    expect(
      renewCandidates(root, cleanState("acme-cloud/cloud-sso/1.0.0"), { now: NOW }),
    ).toHaveLength(0);
  });

  it("skips a badge expired beyond the grace window", () => {
    writeRegistryBadge(root, makeBadge({ expires_at: "2027-05-01T00:00:00Z" }));
    expect(
      renewCandidates(root, cleanState("acme-cloud/cloud-sso/1.0.0"), { now: NOW }),
    ).toHaveLength(0);
  });

  it("skips badges with no declared checks — the probe cannot vouch for them", () => {
    writeRegistryBadge(root, makeBadge({ checks: undefined }));
    writeRegistryBadge(
      root,
      makeBadge({ application: "empty-checks", version: "1.0.0", checks: {} }),
    );
    const state: ProbeState = {
      ...cleanState("acme-cloud/cloud-sso/1.0.0"),
      ...cleanState("acme-cloud/empty-checks/1.0.0"),
    };
    expect(renewCandidates(root, state, { now: NOW })).toHaveLength(0);
  });

  it("skips a badge whose probe record is failing or missing", () => {
    writeRegistryBadge(root, makeBadge({}));
    // Missing state entry.
    expect(renewCandidates(root, {}, { now: NOW })).toHaveLength(0);
    // Failing record.
    const failing: ProbeState = {
      "acme-cloud/cloud-sso/1.0.0": {
        consecutiveFailures: 2,
        lastResult: "fail",
        lastChecked: "2027-06-14T06:00:00Z",
      },
    };
    expect(renewCandidates(root, failing, { now: NOW })).toHaveLength(0);
    // Skip record (checks declared but probe recorded skip — stale/mismatch).
    const skipState: ProbeState = {
      "acme-cloud/cloud-sso/1.0.0": {
        consecutiveFailures: 0,
        lastResult: "skip",
        lastChecked: "2027-06-14T06:00:00Z",
      },
    };
    expect(renewCandidates(root, skipState, { now: NOW })).toHaveLength(0);
  });

  it("skips revoked, pending and unsigned badges outright", () => {
    writeRegistryBadge(
      root,
      makeBadge({ status: "revoked", revoked_at: "2027-06-01T00:00:00Z" }),
    );
    writeRegistryBadge(
      root,
      makeBadge({ application: "pending-app", status: "pending", digital_signature: "" }),
    );
    writeRegistryBadge(
      root,
      makeBadge({ application: "unsigned-cert", digital_signature: "" }),
    );
    const state: ProbeState = {
      ...cleanState("acme-cloud/cloud-sso/1.0.0"),
      ...cleanState("acme-cloud/pending-app/1.0.0"),
      ...cleanState("acme-cloud/unsigned-cert/1.0.0"),
    };
    expect(renewCandidates(root, state, { now: NOW })).toHaveLength(0);
  });

  it("skips a badge whose probe record is stale (probe not actually watching)", () => {
    writeRegistryBadge(root, makeBadge({}));
    const stale: ProbeState = {
      "acme-cloud/cloud-sso/1.0.0": {
        consecutiveFailures: 0,
        lastResult: "pass",
        lastChecked: "2027-06-10T06:00:00Z", // 5 days before NOW > 72h freshness
      },
    };
    expect(renewCandidates(root, stale, { now: NOW })).toHaveLength(0);
  });

  it("never auto-renews a badge with an LDAP claim — review-verified by policy", () => {
    writeRegistryBadge(
      root,
      makeBadge({
        badge_types: ["free-sso-idp", "free-ldap-support"],
        checks: {
          oidc_discovery: "https://x/.well-known/openid-configuration",
          ldap: "ldap.example.org:636",
        },
      }),
    );
    expect(
      renewCandidates(root, cleanState("acme-cloud/cloud-sso/1.0.0"), { now: NOW }),
    ).toHaveLength(0);
  });

  it("requires every claim to be probe-covered, not just one check somewhere", () => {
    // The OIDC-RP claim is review-verified BY POLICY (a discovery document
    // is the IdP's artifact, not the product's), so it is never machine-vouched.
    writeRegistryBadge(
      root,
      makeBadge({ badge_types: ["free-oidc-support"] }),
    );
    expect(
      renewCandidates(root, cleanState("acme-cloud/cloud-sso/1.0.0"), { now: NOW }),
    ).toHaveLength(0);
  });

  it("honors custom window and grace sizes", () => {
    writeRegistryBadge(root, makeBadge({})); // expires NOW + 5 days
    const state = cleanState("acme-cloud/cloud-sso/1.0.0");
    // Window of 3 days: 5 days out is too early.
    expect(
      renewCandidates(root, state, { now: NOW, windowDays: 3 }),
    ).toHaveLength(0);
    // Window of 7 days: eligible.
    expect(
      renewCandidates(root, state, { now: NOW, windowDays: 7 }),
    ).toHaveLength(1);
  });
});

describe("renew policy (review panel)", () => {
  let root: string;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "oac-renewpol-"));
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it("multi-idp-ready never auto-renews, even with both checks and a clean record", () => {
    writeRegistryBadge(
      root,
      makeBadge({
        badge_types: ["multi-idp-ready"],
        checks: {
          oidc_discovery: "https://x/.well-known/openid-configuration",
          saml_metadata: "https://x/saml/metadata",
        },
      }),
    );
    expect(
      renewCandidates(root, cleanState("acme-cloud/cloud-sso/1.0.0"), { now: NOW }),
    ).toHaveLength(0);
  });

  it("free-oidc-support (RP role) never auto-renews — a discovery doc is the IdP's artifact", () => {
    writeRegistryBadge(
      root,
      makeBadge({
        badge_types: ["free-oidc-support"],
        checks: { oidc_discovery: "https://x/.well-known/openid-configuration" },
      }),
    );
    expect(
      renewCandidates(root, cleanState("acme-cloud/cloud-sso/1.0.0"), { now: NOW }),
    ).toHaveLength(0);
  });

  it("free-sso-idp with its own discovery document IS auto-renewable", () => {
    writeRegistryBadge(root, makeBadge({ badge_types: ["free-sso-idp"] }));
    expect(
      renewCandidates(root, cleanState("acme-cloud/cloud-sso/1.0.0"), { now: NOW }),
    ).toHaveLength(1);
  });

  it("free-saml-support with SP metadata IS auto-renewable", () => {
    writeRegistryBadge(
      root,
      makeBadge({
        badge_types: ["free-saml-support"],
        checks: { saml_metadata: "https://x/saml/metadata" },
      }),
    );
    expect(
      renewCandidates(root, cleanState("acme-cloud/cloud-sso/1.0.0"), { now: NOW }),
    ).toHaveLength(1);
  });

  it("evidence freshness boundary: exactly 72h still vouches, a second older does not", () => {
    writeRegistryBadge(root, makeBadge({}));
    const at = (iso: string) => ({
      "acme-cloud/cloud-sso/1.0.0": {
        consecutiveFailures: 0,
        lastResult: "pass" as const,
        lastChecked: iso,
      },
    });
    // Implemented comparison is `now - checked > 72h`: exactly 72h passes.
    expect(
      renewCandidates(root, at("2027-06-12T00:00:00Z"), { now: NOW }),
    ).toHaveLength(1);
    expect(
      renewCandidates(root, at("2027-06-11T23:59:59Z"), { now: NOW }),
    ).toHaveLength(0);
  });
});

