/**
 * End-to-end CLI integration: drives the BUILT dist/cli.js as a child process
 * through the full lifecycle (keygen → sign → verify → tamper → validate →
 * revoke). Requires `pnpm build` to have run (vitest runs after build in CI;
 * locally `pnpm -r build` precedes `pnpm -r test`).
 */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const run = promisify(execFile);
const CLI = fileURLToPath(new URL("../dist/cli.js", import.meta.url));

interface CliResult {
  code: number;
  stdout: string;
  stderr: string;
}

async function oac(args: string[], cwd: string): Promise<CliResult> {
  try {
    const { stdout, stderr } = await run(process.execPath, [CLI, ...args], { cwd });
    return { code: 0, stdout, stderr };
  } catch (err) {
    const e = err as { code?: number; stdout?: string; stderr?: string };
    return { code: e.code ?? 1, stdout: e.stdout ?? "", stderr: e.stderr ?? "" };
  }
}

describe("oac CLI integration", () => {
  let work: string;
  let seedPath: string;
  let pubPath: string;
  const badgeRel = join("registry", "acme-cloud", "cloud-sso", "1.0.0.json");

  beforeAll(() => {
    expect(existsSync(CLI), `built CLI missing at ${CLI}; run pnpm build first`).toBe(true);
    work = mkdtempSync(join(tmpdir(), "oac-e2e-"));
  });
  afterAll(() => rmSync(work, { recursive: true, force: true }));

  it("keygen emits a seed and a PEM", async () => {
    const r = await oac(["keygen"], work);
    expect(r.code).toBe(0);
    const seed = r.stdout.split("\n")[1]!.trim();
    expect(Buffer.from(seed, "base64")).toHaveLength(32);
    const pem = r.stdout.slice(r.stdout.indexOf("-----BEGIN"));
    expect(pem).toContain("BEGIN PUBLIC KEY");
    seedPath = join(work, "seed.b64");
    pubPath = join(work, "public.pem");
    writeFileSync(seedPath, seed + "\n");
    writeFileSync(pubPath, pem);
  });

  it("sign defaults the dates and signs in place", async () => {
    mkdirSync(join(work, "registry", "acme-cloud", "cloud-sso"), { recursive: true });
    writeFileSync(
      join(work, badgeRel),
      JSON.stringify(
        {
          vendor: "acme-cloud",
          application: "cloud-sso",
          version: "1.0.0",
          badge_types: ["free-sso-idp"],
          status: "certified",
          digital_signature: "",
        },
        null,
        2,
      ),
    );
    const r = await oac(["sign", badgeRel, "--seed-b64", `@${seedPath}`], work);
    expect(r.code, r.stderr).toBe(0);
    const badge = JSON.parse(readFileSync(join(work, badgeRel), "utf8"));
    expect(badge.issued_at).toMatch(/Z$/);
    expect(badge.expires_at).toMatch(/Z$/);
    expect(Date.parse(badge.expires_at)).toBeGreaterThan(Date.parse(badge.issued_at));
    expect(badge.digital_signature.length).toBeGreaterThan(40);
  });

  it("verify accepts the signed badge and rejects a tampered one", async () => {
    const ok = await oac(["verify", badgeRel, "--pub", pubPath], work);
    expect(ok.code).toBe(0);
    expect(ok.stdout).toContain("valid");

    const tampered = JSON.parse(readFileSync(join(work, badgeRel), "utf8"));
    tampered.notes = "tampered";
    const tamperedPath = join(work, "tampered.json");
    writeFileSync(tamperedPath, JSON.stringify(tampered));
    const bad = await oac(["verify", "tampered.json", "--pub", pubPath], work);
    expect(bad.code).toBe(1);
    expect(bad.stdout).toContain("invalid");
  });

  it("validate passes a clean registry and fails a path mismatch", async () => {
    const ok = await oac(["validate", "--registry", "registry", "--pub", pubPath], work);
    expect(ok.code, ok.stderr).toBe(0);
    expect(ok.stdout).toContain("✓ 1 badge(s) valid");

    // Copy the signed badge into a mismatched path.
    mkdirSync(join(work, "registry", "other-vendor", "cloud-sso"), { recursive: true });
    writeFileSync(
      join(work, "registry", "other-vendor", "cloud-sso", "1.0.0.json"),
      readFileSync(join(work, badgeRel)),
    );
    const bad = await oac(["validate", "--registry", "registry", "--pub", pubPath], work);
    expect(bad.code).toBe(1);
    expect(bad.stderr).toMatch(/vendor/);
    rmSync(join(work, "registry", "other-vendor"), { recursive: true, force: true });
  });

  it("revoke re-signs with revoked status and still validates", async () => {
    const r = await oac(
      ["revoke", badgeRel, "--seed-b64", `@${seedPath}`, "--notes", "e2e revocation"],
      work,
    );
    expect(r.code, r.stderr).toBe(0);
    const badge = JSON.parse(readFileSync(join(work, badgeRel), "utf8"));
    expect(badge.status).toBe("revoked");
    expect(badge.revoked_at).toMatch(/Z$/);
    expect(badge.notes).toBe("e2e revocation");

    const verify = await oac(["verify", badgeRel, "--pub", pubPath], work);
    expect(verify.code).toBe(0);
    const validate = await oac(
      ["validate", "--registry", "registry", "--pub", pubPath],
      work,
    );
    expect(validate.code, validate.stderr).toBe(0);
  });

  it("validate accepts an unsigned pending application", async () => {
    mkdirSync(join(work, "registry", "new-vendor", "new-app"), { recursive: true });
    writeFileSync(
      join(work, "registry", "new-vendor", "new-app", "2.0.json"),
      JSON.stringify({
        // A spec-faithful application: pending, no dates (the Initiative
        // stamps them at signing), spec_version pinned.
        spec_version: "2",
        vendor: "new-vendor",
        application: "new-app",
        version: "2.0",
        badge_types: ["free-saml-support"],
        status: "pending",
        digital_signature: "",
      }),
    );
    const r = await oac(["validate", "--registry", "registry", "--pub", pubPath], work);
    expect(r.code, r.stderr).toBe(0);
    rmSync(join(work, "registry", "new-vendor"), { recursive: true, force: true });
  });

  it("renew extends a probe-vouched badge by 12 months and re-signs it", async () => {
    const DAY = 86_400_000;
    const oldExpiry = new Date(Date.now() + 15 * DAY).toISOString().replace(/\.\d{3}Z$/, "Z");
    const rel = join("registry", "renew-vendor", "sso", "1.0.0.json");
    mkdirSync(join(work, "registry", "renew-vendor", "sso"), { recursive: true });
    writeFileSync(
      join(work, rel),
      JSON.stringify({
        vendor: "renew-vendor",
        application: "sso",
        version: "1.0.0",
        badge_types: ["free-sso-idp"],
        status: "certified",
        issued_at: new Date(Date.now() - 350 * DAY).toISOString().replace(/\.\d{3}Z$/, "Z"),
        expires_at: oldExpiry,
        checks: { oidc_discovery: "https://sso.example.org/.well-known/openid-configuration" },
        digital_signature: "",
      }),
    );
    const signed = await oac(["sign", rel, "--seed-b64", `@${seedPath}`], work);
    expect(signed.code, signed.stderr).toBe(0);

    const statePath = join(work, "probe-state.json");
    writeFileSync(
      statePath,
      JSON.stringify({
        "renew-vendor/sso/1.0.0": {
          consecutiveFailures: 0,
          lastResult: "pass",
          lastChecked: new Date().toISOString(),
        },
      }),
    );

    const dry = await oac(
      ["renew", "--registry", "registry", "--state", statePath, "--dry-run"],
      work,
    );
    expect(dry.code, dry.stderr).toBe(0);
    expect(dry.stdout).toContain("WOULD RENEW renew-vendor/sso/1.0.0");

    const real = await oac(
      ["renew", "--registry", "registry", "--state", statePath, "--seed-b64", `@${seedPath}`],
      work,
    );
    expect(real.code, real.stderr).toBe(0);
    expect(real.stdout).toContain("renewed 1 badge(s)");

    const badge = JSON.parse(readFileSync(join(work, rel), "utf8"));
    // Extended from the OLD expiry, one TTL (12 months) later; issuance untouched.
    const o = new Date(oldExpiry);
    expect(new Date(badge.expires_at).getUTCFullYear()).toBe(o.getUTCFullYear() + 1);
    expect(badge.status).toBe("certified");

    const verify = await oac(["verify", rel, "--pub", pubPath], work);
    expect(verify.code).toBe(0);

    // A second run finds nothing: the expiry has moved out of the window.
    const again = await oac(
      ["renew", "--registry", "registry", "--state", statePath, "--dry-run"],
      work,
    );
    expect(again.code).toBe(0);
    expect(again.stdout).toContain("no badges are due");
    rmSync(join(work, "registry", "renew-vendor"), { recursive: true, force: true });
  });

  it("rejects a non-positive --ttl-months", async () => {
    writeFileSync(
      join(work, "draft.json"),
      JSON.stringify({
        vendor: "v",
        application: "a",
        version: "1",
        badge_types: ["free-sso-idp"],
        status: "pending",
        digital_signature: "",
      }),
    );
    const r = await oac(
      ["sign", "draft.json", "--seed-b64", `@${seedPath}`, "--ttl-months", "0"],
      work,
    );
    expect(r.code).toBe(1);
    expect(r.stderr).toMatch(/positive integer/);
  });
});

describe("oac CLI guardrails (review panel)", () => {
  let work: string;
  beforeAll(() => {
    work = mkdtempSync(join(tmpdir(), "oac-guard-"));
  });
  afterAll(() => rmSync(work, { recursive: true, force: true }));

  it("prints usage: exit 1 with no args, exit 0 with --help/help", async () => {
    const none = await oac([], work);
    expect(none.code).toBe(1);
    expect(none.stdout + none.stderr).toMatch(/Commands:/);
    const help = await oac(["--help"], work);
    expect(help.code).toBe(0);
    expect(help.stdout).toMatch(/keygen/);
    const helpWord = await oac(["help"], work);
    expect(helpWord.code).toBe(0);
  });

  it("verify rejects a badge without spec_version 2", async () => {
    const kg = await oac(["keygen"], work);
    const seed = kg.stdout.split("\n").find((l) => /^[A-Za-z0-9+/]{43}=$/.test(l.trim()))!.trim();
    const pubStart = kg.stdout.indexOf("-----BEGIN PUBLIC KEY-----");
    const pem = kg.stdout.slice(pubStart);
    writeFileSync(join(work, "seed.txt"), seed);
    writeFileSync(join(work, "pub.pem"), pem);
    writeFileSync(
      join(work, "v1ish.json"),
      JSON.stringify({
        vendor: "v",
        application: "a",
        version: "1",
        badge_types: ["free-sso-idp"],
        status: "pending",
        digital_signature: "",
      }),
    );
    // sign stamps spec_version — so strip it afterwards to simulate a
    // v1-shaped (or hand-stripped) document.
    const signed = await oac(["sign", "v1ish.json", "--seed-b64", `@${join(work, "seed.txt")}`], work);
    expect(signed.code, signed.stderr).toBe(0);
    const b = JSON.parse(readFileSync(join(work, "v1ish.json"), "utf8"));
    delete b.spec_version;
    writeFileSync(join(work, "v1ish.json"), JSON.stringify(b));
    const r = await oac(["verify", "v1ish.json", "--pub", `@${join(work, "pub.pem")}`], work);
    expect(r.code).toBe(1);
    expect(r.stdout).toMatch(/spec_version/);
  });

  it("refuses documents with duplicate JSON keys", async () => {
    writeFileSync(
      join(work, "dup.json"),
      '{"spec_version":"2","vendor":"v","vendor":"w","application":"a","version":"1","badge_types":["free-sso-idp"],"status":"pending","digital_signature":""}',
    );
    const r = await oac(["verify", "dup.json", "--pub", `@${join(work, "pub.pem")}`], work);
    expect(r.code).toBe(1);
    expect(r.stderr).toMatch(/duplicate JSON key/i);
  });

  it("revoke --notes APPENDS to the vendor's existing note", async () => {
    writeFileSync(
      join(work, "note.json"),
      JSON.stringify({
        spec_version: "2",
        vendor: "v",
        application: "a",
        version: "1",
        badge_types: ["free-sso-idp"],
        status: "pending",
        notes: "vendor description",
        digital_signature: "",
      }),
    );
    await oac(["sign", "note.json", "--seed-b64", `@${join(work, "seed.txt")}`], work);
    const r = await oac(
      ["revoke", "note.json", "--seed-b64", `@${join(work, "seed.txt")}`, "--notes", "probe failed"],
      work,
    );
    expect(r.code, r.stderr).toBe(0);
    const b = JSON.parse(readFileSync(join(work, "note.json"), "utf8"));
    expect(b.notes).toBe("vendor description — probe failed");
    expect(b.status).toBe("revoked");
  });

  it("the REAL committed registry validates against the REAL committed public key", async () => {
    // Self-checking signing contract: a bad re-sign or canonicalization
    // drift breaks every test run, not just one path-filtered workflow.
    const repoRoot = join(__dirname, "..", "..", "..");
    const r = await oac(
      [
        "validate",
        "--registry",
        join(repoRoot, "registry", "badge-registry"),
        "--pub",
        join(repoRoot, "specs", "badge-spec", "public.pem"),
      ],
      work,
    );
    expect(r.code, r.stderr + r.stdout).toBe(0);
    expect(r.stdout).toMatch(/badge\(s\) valid/);
  });
});

