import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { walkRegistry, pathConsistencyError, registryAnomalies } from "./registry.js";
import type { Badge } from "@openauthcert/core";

const badge: Badge = {
  vendor: "acme-cloud",
  application: "cloud-sso",
  version: "1.0.0",
  badge_types: ["free-oidc-support"],
  status: "certified",
  issued_at: "2026-12-01T12:00:00Z",
  expires_at: "2027-12-01T12:00:00Z",
  digital_signature: "AA==",
};

describe("registry helpers", () => {
  let root: string;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "oac-reg-"));
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it("walks nested badge files", () => {
    const dir = join(root, "acme-cloud", "cloud-sso");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "1.0.0.json"), JSON.stringify(badge));
    const entries = walkRegistry(root);
    expect(entries).toHaveLength(1);
    expect(entries[0]!.rel).toBe(join("acme-cloud", "cloud-sso", "1.0.0.json"));
  });

  it("skips symlinks so the walk stays inside the tree", () => {
    const outside = mkdtempSync(join(tmpdir(), "oac-outside-"));
    try {
      mkdirSync(join(outside, "evil", "app"), { recursive: true });
      writeFileSync(join(outside, "evil", "app", "9.json"), JSON.stringify(badge));
      symlinkSync(outside, join(root, "linked"));
      expect(walkRegistry(root)).toHaveLength(0);
    } finally {
      rmSync(outside, { recursive: true, force: true });
    }
  });

  it("accepts a path whose segments match the badge", () => {
    const entry = { file: "x", rel: join("acme-cloud", "cloud-sso", "1.0.0.json"), badge };
    expect(pathConsistencyError(entry)).toBeNull();
  });

  it("flags flat paths and mismatched fields", () => {
    expect(
      pathConsistencyError({ file: "x", rel: "acme_flat.json", badge }),
    ).toMatch(/expected nested path/);
    expect(
      pathConsistencyError({
        file: "x",
        rel: join("other-vendor", "cloud-sso", "1.0.0.json"),
        badge,
      }),
    ).toMatch(/vendor/);
  });
});

describe("registryAnomalies (symlink refusal — security property of validate)", () => {
  let root: string;
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "oac-anom-"));
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it("reports a symlinked badge file instead of silently skipping it", () => {
    const dir = join(root, "acme-cloud", "cloud-sso");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "real.json"), JSON.stringify(badge));
    symlinkSync(join(dir, "real.json"), join(dir, "1.0.0.json"));
    const anomalies = registryAnomalies(root);
    expect(anomalies.length).toBeGreaterThan(0);
    expect(anomalies.join(" ")).toMatch(/symlink/i);
  });

  it("reports a non-regular file (FIFO) where the platform supports it", async () => {
    const dir = join(root, "acme-cloud", "cloud-sso");
    mkdirSync(dir, { recursive: true });
    const { execFileSync } = await import("node:child_process");
    try {
      execFileSync("mkfifo", [join(dir, "1.0.0.json")]);
    } catch {
      return; // platform without mkfifo: nothing to assert
    }
    const anomalies = registryAnomalies(root);
    expect(anomalies.length).toBeGreaterThan(0);
  });

  it("is empty for a clean tree", () => {
    const dir = join(root, "acme-cloud", "cloud-sso");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "1.0.0.json"), JSON.stringify(badge));
    expect(registryAnomalies(root)).toEqual([]);
  });
});

describe("pathConsistencyError covers every segment", () => {
  it("flags application and version mismatches, not only vendor", () => {
    const entry = {
      file: "/x/acme-cloud/cloud-sso/1.0.0.json",
      rel: "acme-cloud/cloud-sso/1.0.0.json",
      badge,
    };
    expect(
      pathConsistencyError({ ...entry, badge: { ...badge, application: "other-app" } }),
    ).toBeTruthy();
    expect(
      pathConsistencyError({ ...entry, badge: { ...badge, version: "2.0.0" } }),
    ).toBeTruthy();
    expect(pathConsistencyError(entry)).toBeNull();
  });
});

