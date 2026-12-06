import { describe, it, expect, beforeEach, afterEach } from "vitest";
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
import {
  probeBadge,
  updateState,
  runProbe,
  type Fetcher,
  type TcpProbe,
  type ProbeState,
  type BadgeProbeResult,
} from "./probe.js";
import type { Badge } from "@openauthcert/core";

function badge(checks: Badge["checks"]): Badge {
  return {
    vendor: "acme-cloud",
    application: "cloud-sso",
    version: "1.0.0",
    badge_types: ["free-oidc-support"],
    status: "certified",
    issued_at: "2026-12-01T00:00:00Z",
    expires_at: "2099-01-01T00:00:00Z",
    checks,
    digital_signature: "AA==",
  };
}

const okFetcher: Fetcher = async (url) => {
  if (url.includes("openid-configuration")) {
    return { status: 200, text: '{"issuer":"x","authorization_endpoint":"y"}' };
  }
  if (url.includes("saml")) {
    return { status: 200, text: "<EntityDescriptor><SPSSODescriptor/></EntityDescriptor>" };
  }
  return { status: 200, text: "free and open docs" };
};
const tcpOk: TcpProbe = async () => true;

describe("probeBadge", () => {
  it("passes when all declared checks succeed", async () => {
    const r = await probeBadge(
      badge({
        oidc_discovery: "https://x/.well-known/openid-configuration",
        saml_metadata: "https://x/saml/metadata",
        ldap: "ldap.example.org:636",
        docs: "https://x/docs",
      }),
      { fetcher: okFetcher, tcp: tcpOk },
    );
    expect(r.result).toBe("pass");
    expect(r.checks.map((c) => c.name).sort()).toEqual(["docs", "ldap", "oidc", "saml"]);
  });

  it("skips when no checks are declared", async () => {
    const r = await probeBadge(badge(undefined), { fetcher: okFetcher });
    expect(r.result).toBe("skip");
    expect(r.checks).toHaveLength(0);
  });

  it("fails on a non-200 oidc discovery", async () => {
    const r = await probeBadge(
      badge({ oidc_discovery: "https://x/.well-known/openid-configuration" }),
      { fetcher: async () => ({ status: 404, text: "" }) },
    );
    expect(r.result).toBe("fail");
  });

  it("flags paywall language for human review without counting a strike", async () => {
    const r = await probeBadge(badge({ docs: "https://x/docs" }), {
      fetcher: async () => ({ status: 200, text: "Please upgrade to the Enterprise plan" }),
    });
    // Heuristic, not evidence: the page answered, so the check PASSES, but
    // the detail carries the flag a human reviews.
    expect(r.result).toBe("pass");
    expect(r.checks[0]!.detail).toMatch(/flagged for human review/i);
  });

  it("fails (without throwing) on a network error or bad ldap target", async () => {
    const r1 = await probeBadge(badge({ docs: "https://x/docs" }), {
      fetcher: async () => {
        throw new Error("ECONNREFUSED");
      },
    });
    expect(r1.result).toBe("fail");

    const r2 = await probeBadge(badge({ ldap: "host:99999" }), { tcp: tcpOk });
    expect(r2.result).toBe("fail");
    expect(r2.checks[0]!.detail).toMatch(/invalid ldap/);
  });
});

describe("updateState", () => {
  const result = (res: BadgeProbeResult["result"]): BadgeProbeResult => ({
    slug: "acme-cloud/cloud-sso/1.0.0",
    vendor: "acme-cloud",
    application: "cloud-sso",
    version: "1.0.0",
    timestamp: "2026-12-01T00:00:00Z",
    checks: [],
    result: res,
  });

  it("increments on consecutive failures and resets on pass", () => {
    const state: ProbeState = {};
    expect(updateState(state, result("fail")).consecutiveFailures).toBe(1);
    expect(updateState(state, result("fail")).consecutiveFailures).toBe(2);
    expect(updateState(state, result("fail")).consecutiveFailures).toBe(3);
    expect(updateState(state, result("pass")).consecutiveFailures).toBe(0);
  });

  it("treats skip as a reset (not a failure)", () => {
    const state: ProbeState = {
      "acme-cloud/cloud-sso/1.0.0": {
        consecutiveFailures: 2,
        lastResult: "fail",
        lastChecked: "",
      },
    };
    expect(updateState(state, result("skip")).consecutiveFailures).toBe(0);
  });
});

describe("runProbe (threshold crossing, shared state across runs)", () => {
  let root: string;
  let out: string;
  let statePath: string;

  const failingFetcher: Fetcher = async () => ({ status: 500, text: "" });

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "oac-probe-"));
    out = join(root, "evidence");
    statePath = join(out, "probe-state.json");
    const dir = join(root, "reg", "acme-cloud", "cloud-sso");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(dir, "1.0.0.json"),
      JSON.stringify(badge({ docs: "https://dead.example.org/docs" })),
    );
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  const run = () =>
    runProbe({
      registry: join(root, "reg"),
      out,
      statePath,
      threshold: 3,
      deps: { fetcher: failingFetcher },
    });

  it("enqueues revocation at the threshold and KEEPS enqueuing until it lands", async () => {
    const r1 = await run();
    expect(r1.toRevoke).toEqual([]);
    const r2 = await run();
    expect(r2.toRevoke).toEqual([]);
    const r3 = await run();
    expect(r3.toRevoke).toEqual(["acme-cloud/cloud-sso/1.0.0"]);
    // Run 4: still certified and still failing — re-enqueued (liveness: a
    // lost revocation PR must not silence revocation forever). The workflow
    // dedupes against already-open auto-revoke PRs.
    const r4 = await run();
    expect(r4.toRevoke).toEqual(["acme-cloud/cloud-sso/1.0.0"]);
    expect(r4.state["acme-cloud/cloud-sso/1.0.0"]!.consecutiveFailures).toBe(4);
  });

  it("a pass resets the counter before the threshold", async () => {
    await run();
    await run();
    const pass = await runProbe({
      registry: join(root, "reg"),
      out,
      statePath,
      threshold: 3,
      deps: { fetcher: okFetcher },
    });
    expect(pass.toRevoke).toEqual([]);
    expect(pass.state["acme-cloud/cloud-sso/1.0.0"]!.consecutiveFailures).toBe(0);
    const r3 = await run();
    expect(r3.toRevoke).toEqual([]);
  });

  it("writes dated evidence and persists state", async () => {
    // Pin the clock: deriving `day` from a separate Date() read can flake
    // when a run straddles UTC midnight.
    const now = Date.parse("2027-01-15T06:30:00Z");
    await runProbe({
      registry: join(root, "reg"),
      out,
      statePath,
      threshold: 3,
      now,
      deps: { fetcher: failingFetcher },
    });
    expect(existsSync(statePath)).toBe(true);
    const state = JSON.parse(readFileSync(statePath, "utf8")) as ProbeState;
    expect(state["acme-cloud/cloud-sso/1.0.0"]!.lastResult).toBe("fail");
    const day = new Date(now).toISOString().slice(0, 10).replace(/-/g, "");
    expect(
      existsSync(join(out, "acme-cloud", "cloud-sso", "1.0.0", day, "summary.json")),
    ).toBe(true);
  });

  it("does not probe expired or revoked badges", async () => {
    const dir = join(root, "reg", "old-vendor", "old-app");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(dir, "1.json"),
      JSON.stringify({
        ...badge({ docs: "https://dead.example.org" }),
        vendor: "old-vendor",
        application: "old-app",
        version: "1",
        expires_at: "2020-01-01T00:00:00Z",
      }),
    );
    const r = await run();
    expect(r.results.map((x) => x.slug)).toEqual(["acme-cloud/cloud-sso/1.0.0"]);
  });
});

describe("runProbe grace window and state pruning", () => {
  let root: string;
  let out: string;
  let statePath: string;
  const NOW = Date.parse("2027-06-15T06:00:00Z");
  const failingFetcher: Fetcher = async () => ({ status: 500, text: "" });

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "oac-grace-"));
    out = join(root, "evidence");
    statePath = join(out, "probe-state.json");
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  function writeBadgeFile(expiresAt: string): void {
    const dir = join(root, "reg", "acme-cloud", "cloud-sso");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(dir, "1.0.0.json"),
      JSON.stringify({
        ...badge({ docs: "https://dead.example.org/docs" }),
        expires_at: expiresAt,
      }),
    );
  }
  const run = () =>
    runProbe({
      registry: join(root, "reg"),
      out,
      statePath,
      threshold: 2,
      now: NOW,
      deps: { fetcher: failingFetcher },
    });

  it("probes a badge expired INSIDE the 30-day grace but never enqueues it for revocation", async () => {
    writeBadgeFile("2027-06-05T00:00:00Z"); // expired 10 days ago
    let r = await run();
    r = await run();
    r = await run();
    // Still probed every night (the renewal path needs fresh evidence)…
    expect(r.results.map((x) => x.slug)).toEqual(["acme-cloud/cloud-sso/1.0.0"]);
    const state = JSON.parse(readFileSync(statePath, "utf8")) as ProbeState;
    expect(state["acme-cloud/cloud-sso/1.0.0"]!.consecutiveFailures).toBeGreaterThanOrEqual(2);
    // …but revocation is for CERTIFIED badges; expired ones just lapse.
    expect(r.toRevoke).toEqual([]);
  });

  it("skips a badge expired beyond the grace window entirely", async () => {
    writeBadgeFile("2027-05-01T00:00:00Z"); // expired 45 days ago
    const r = await run();
    expect(r.results).toEqual([]);
  });

  it("prunes state entries for slugs that no longer probe", async () => {
    writeBadgeFile("2028-06-15T00:00:00Z"); // healthy, probed
    mkdirSync(out, { recursive: true });
    writeFileSync(
      statePath,
      JSON.stringify({
        "ghost-vendor/ghost-app/0.1": {
          consecutiveFailures: 6,
          lastResult: "fail",
          lastChecked: "2027-06-14T06:00:00Z",
        },
      }),
    );
    const r = await run();
    const state = JSON.parse(readFileSync(statePath, "utf8")) as ProbeState;
    expect(state["ghost-vendor/ghost-app/0.1"]).toBeUndefined();
    expect(state["acme-cloud/cloud-sso/1.0.0"]).toBeDefined();
    expect(r.toRevoke).toEqual([]);
  });
});

describe("probe constants and network layer", () => {
  it("the revocation threshold is a full week", async () => {
    const { DEFAULT_REVOKE_THRESHOLD } = await import("./probe.js");
    expect(DEFAULT_REVOKE_THRESHOLD).toBe(7);
  });

  it("fetchOnce caps bodies at 1MiB and cancels the stream", async () => {
    const { defaultFetcher } = await import("./probe.js");
    let cancelled = false;
    const chunk = new TextEncoder().encode("x".repeat(65536));
    let sent = 0;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (sent >= 64) {
          controller.close();
          return;
        }
        sent += 1;
        controller.enqueue(chunk);
      },
      cancel() {
        cancelled = true;
      },
    });
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async () =>
      new Response(body, { status: 200 })) as typeof fetch;
    try {
      const out = await defaultFetcher("https://cap.example");
      expect(out.status).toBe(200);
      // Cap is "stop once reached": length lands at/near 1MiB, far below 4MiB.
      expect(out.text.length).toBeGreaterThanOrEqual(1_048_576 - 65536);
      expect(out.text.length).toBeLessThanOrEqual(1_048_576 + 65536);
      expect(cancelled).toBe(true);
    } finally {
      globalThis.fetch = realFetch;
    }
  });

  it("defaultFetcher retries 5xx up to 3 attempts and returns 4xx immediately", async () => {
    const { defaultFetcher } = await import("./probe.js");
    const vi = await import("vitest").then((m) => m.vi);
    vi.useFakeTimers();
    const realFetch = globalThis.fetch;
    try {
      let calls = 0;
      globalThis.fetch = (async () => {
        calls += 1;
        return new Response("", { status: calls < 3 ? 500 : 200 });
      }) as typeof fetch;
      const p = defaultFetcher("https://retry.example");
      await vi.advanceTimersByTimeAsync(60_000);
      const out = await p;
      expect(calls).toBe(3);
      expect(out.status).toBe(200);

      calls = 0;
      globalThis.fetch = (async () => {
        calls += 1;
        return new Response("", { status: 404 });
      }) as typeof fetch;
      const p2 = defaultFetcher("https://notfound.example");
      await vi.advanceTimersByTimeAsync(60_000);
      const out2 = await p2;
      expect(calls).toBe(1);
      expect(out2.status).toBe(404);
    } finally {
      globalThis.fetch = realFetch;
      vi.useRealTimers();
    }
  });

  it("defaultTcpProbe: open port true, closed port false", async () => {
    const { defaultTcpProbe } = await import("./probe.js");
    const net = await import("node:net");
    const server = net.createServer();
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    const port = (server.address() as { port: number }).port;
    expect(await defaultTcpProbe("127.0.0.1", port)).toBe(true);
    await new Promise<void>((r) => server.close(() => r()));
    expect(await defaultTcpProbe("127.0.0.1", port)).toBe(false);
  });
});

