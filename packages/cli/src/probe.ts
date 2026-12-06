/**
 * Live compliance probing.
 *
 * For every currently-certified badge, re-tests the endpoints declared in its
 * `checks` block to confirm the vendor still offers the certified feature for
 * free. Results are written as dated evidence; a per-badge consecutive-failure
 * counter is persisted so a vendor is only flagged for revocation after
 * `threshold` failures in a row (guards against transient outages).
 *
 * Network access is injectable so the orchestration is unit-testable without
 * real I/O.
 */
import { connect } from "node:net";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { effectiveStatus, type Badge } from "@openauthcert/core";
import { walkRegistry } from "./registry.js";

/** A full week of consecutive nightly failures before automatic revocation. */
export const DEFAULT_REVOKE_THRESHOLD = 7;

export interface CheckResult {
  name: string;
  ok: boolean;
  detail: string;
}

export interface BadgeProbeResult {
  slug: string;
  vendor: string;
  application: string;
  version: string;
  timestamp: string;
  checks: CheckResult[];
  /** pass = all declared checks ok; fail = at least one failed; skip = none declared. */
  result: "pass" | "fail" | "skip";
}

export interface ProbeStateEntry {
  consecutiveFailures: number;
  lastResult: string;
  lastChecked: string;
}

export type ProbeState = Record<string, ProbeStateEntry>;

export interface FetchResult {
  status: number;
  text: string;
}
export type Fetcher = (url: string) => Promise<FetchResult>;
export type TcpProbe = (host: string, port: number) => Promise<boolean>;

export interface ProbeDeps {
  fetcher?: Fetcher;
  tcp?: TcpProbe;
}

const REQUEST_TIMEOUT_MS = 10_000;
const TCP_TIMEOUT_MS = 8_000;
/** Cap on fetched response bodies: enough for any discovery/metadata/docs page. */
const MAX_BODY_BYTES = 1_048_576;
/** HTTP attempts per check per night — a brief blip must not count as a strike. */
const FETCH_ATTEMPTS = 3;
const RETRY_DELAY_MS = 15_000;
/**
 * Expired badges are still probed for this long past `expires_at`, so the
 * renewal path never has to trust evidence older than one night.
 */
export const PROBE_GRACE_DAYS = 30;

/** Language that suggests a previously-free feature moved behind a paywall. */
const PAYWALL_RE =
  /(upgrade to|enterprise plan|contact sales|paid plan|premium plan|behind a paywall|paid add-?on)/i;

async function fetchOnce(url: string): Promise<FetchResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(url, { signal: controller.signal, redirect: "follow" });
    // Stream with a hard cap: a hostile or misconfigured endpoint must not be
    // able to balloon the nightly job's memory.
    let text = "";
    if (res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let bytes = 0;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        text += decoder.decode(value, { stream: true });
        if (bytes >= MAX_BODY_BYTES) {
          await reader.cancel().catch(() => {});
          break;
        }
      }
      text += decoder.decode();
    }
    return { status: res.status, text };
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Default network: up to FETCH_ATTEMPTS tries with a pause between them, so a
 * single transient failure (or a brief, well-timed outage) cannot mint a
 * strike — only sustained unavailability counts.
 */
export const defaultFetcher: Fetcher = async (url) => {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= FETCH_ATTEMPTS; attempt += 1) {
    try {
      const out = await fetchOnce(url);
      if (out.status < 500) return out; // 5xx retries; 4xx/2xx are answers
      lastErr = new Error(`status ${out.status}`);
      if (attempt === FETCH_ATTEMPTS) return out;
    } catch (err) {
      lastErr = err;
      if (attempt === FETCH_ATTEMPTS) throw err;
    }
    await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
  }
  throw lastErr;
};

export const defaultTcpProbe: TcpProbe = (host, port) =>
  new Promise((resolve) => {
    const socket = connect({ host, port });
    const finish = (ok: boolean): void => {
      socket.destroy();
      resolve(ok);
    };
    socket.setTimeout(TCP_TIMEOUT_MS);
    socket.once("connect", () => finish(true));
    socket.once("timeout", () => finish(false));
    socket.once("error", () => finish(false));
  });

async function guard(
  name: string,
  fn: () => Promise<{ ok: boolean; detail: string }>,
): Promise<CheckResult> {
  try {
    const { ok, detail } = await fn();
    return { name, ok, detail };
  } catch (err) {
    return { name, ok: false, detail: `error: ${String(err)}` };
  }
}

/** Run every declared check for one badge and aggregate pass/fail/skip. */
export async function probeBadge(
  badge: Badge,
  deps: ProbeDeps = {},
): Promise<BadgeProbeResult> {
  const fetcher = deps.fetcher ?? defaultFetcher;
  const tcp = deps.tcp ?? defaultTcpProbe;
  const checks: CheckResult[] = [];
  const c = badge.checks ?? {};

  if (c.oidc_discovery) {
    const url = c.oidc_discovery;
    checks.push(
      await guard("oidc", async () => {
        const { status, text } = await fetcher(url);
        const ok =
          status === 200 &&
          /"issuer"/.test(text) &&
          /"authorization_endpoint"/.test(text);
        return {
          ok,
          detail: ok
            ? "discovery document reachable"
            : status === 200
              ? "status 200 but not an OIDC discovery document"
              : `status ${status}`,
        };
      }),
    );
  }
  if (c.saml_metadata) {
    const url = c.saml_metadata;
    checks.push(
      await guard("saml", async () => {
        const { status, text } = await fetcher(url);
        // The free-saml-support claim certifies the SP role, so the vendor's
        // own SP metadata (SPSSODescriptor) is required — any random SAML
        // metadata (or any page containing "EntityDescriptor") is not
        // evidence for it.
        const ok =
          status === 200 &&
          /EntityDescriptor/.test(text) &&
          /SPSSODescriptor/.test(text);
        return {
          ok,
          detail: ok
            ? "SP metadata reachable"
            : status === 200
              ? "status 200 but not SP metadata (no SPSSODescriptor)"
              : `status ${status}`,
        };
      }),
    );
  }
  if (c.ldap) {
    const ldap = c.ldap;
    checks.push(
      await guard("ldap", async () => {
        const [host, portStr] = ldap.split(":");
        const port = Number(portStr ?? "389");
        if (!host || !Number.isInteger(port) || port < 1 || port > 65535) {
          return { ok: false, detail: `invalid ldap target: ${ldap}` };
        }
        const ok = await tcp(host, port);
        return { ok, detail: ok ? "tcp reachable" : `cannot reach ${ldap}` };
      }),
    );
  }
  if (c.docs) {
    const url = c.docs;
    checks.push(
      await guard("docs", async () => {
        const { status, text } = await fetcher(url);
        // Paywall phrasing is a HEURISTIC ("contact sales" lives in half the
        // internet's footers): a hit flags the badge for human review but
        // never counts a strike toward automatic revocation. Only a
        // technical failure (page gone) counts.
        const paywalled = PAYWALL_RE.test(text);
        const ok = status === 200;
        return {
          ok,
          detail: !ok
            ? `status ${status}`
            : paywalled
              ? "paywall language detected — flagged for human review (not a strike)"
              : "reachable, no paywall language",
        };
      }),
    );
  }

  const result: BadgeProbeResult["result"] =
    checks.length === 0 ? "skip" : checks.every((x) => x.ok) ? "pass" : "fail";

  return {
    slug: `${badge.vendor}/${badge.application}/${badge.version}`,
    vendor: badge.vendor,
    application: badge.application,
    version: badge.version,
    timestamp: new Date().toISOString(),
    checks,
    result,
  };
}

/** Advance a badge's failure counter: increment on fail, reset on pass/skip. */
export function updateState(
  state: ProbeState,
  result: BadgeProbeResult,
): ProbeStateEntry {
  const prev = state[result.slug]?.consecutiveFailures ?? 0;
  const consecutiveFailures = result.result === "fail" ? prev + 1 : 0;
  const entry: ProbeStateEntry = {
    consecutiveFailures,
    lastResult: result.result,
    lastChecked: result.timestamp,
  };
  state[result.slug] = entry;
  return entry;
}

export interface RunProbeOptions {
  registry: string;
  out: string;
  statePath: string;
  threshold?: number;
  now?: number;
  deps?: ProbeDeps;
}

export interface RunProbeOutcome {
  results: BadgeProbeResult[];
  state: ProbeState;
  /** Slugs that crossed the threshold ON THIS RUN → revoke (idempotent). */
  toRevoke: string[];
}

/**
 * Probe every currently-certified badge, write dated evidence + updated state,
 * and return the slugs that crossed the revocation threshold on this run.
 */
export async function runProbe(opts: RunProbeOptions): Promise<RunProbeOutcome> {
  const threshold = opts.threshold ?? DEFAULT_REVOKE_THRESHOLD;
  const now = opts.now ?? Date.now();
  const day = new Date(now).toISOString().slice(0, 10).replace(/-/g, "");
  const state: ProbeState = existsSync(opts.statePath)
    ? (JSON.parse(readFileSync(opts.statePath, "utf8")) as ProbeState)
    : {};

  const results: BadgeProbeResult[] = [];
  const toRevoke: string[] = [];
  const probedSlugs = new Set<string>();

  for (const { badge } of walkRegistry(opts.registry)) {
    // Probe signed-certified badges, including recently expired ones (inside
    // the grace window): the renewal path must never act on evidence that is
    // more than one night old.
    if (badge.status !== "certified" || !badge.digital_signature) continue;
    const eff = effectiveStatus(badge, now);
    if (eff === "revoked") continue;
    if (eff === "expired") {
      const expires = Date.parse(badge.expires_at ?? "");
      if (Number.isNaN(expires) || now > expires + PROBE_GRACE_DAYS * 86_400_000) {
        continue;
      }
    }

    const result = await probeBadge(badge, opts.deps);
    results.push(result);
    probedSlugs.add(result.slug);

    const dir = join(opts.out, badge.vendor, badge.application, badge.version, day);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "summary.json"), JSON.stringify(result, null, 2) + "\n");

    // Enqueue every run at/above threshold (not only the crossing run): if one
    // night's revocation PR fails to land, the next night re-raises it —
    // revocation must be LIVE, not fire-once. The workflow dedupes open PRs.
    const entry = updateState(state, result);
    if (entry.consecutiveFailures >= threshold && eff === "certified") {
      toRevoke.push(result.slug);
    }
  }

  // Prune state for slugs no longer probed (revoked, long-expired, removed):
  // a later re-certification starts with a clean counter instead of
  // inheriting stale strikes.
  for (const slug of Object.keys(state)) {
    if (!probedSlugs.has(slug)) delete state[slug];
  }

  mkdirSync(dirname(opts.statePath), { recursive: true });
  writeFileSync(opts.statePath, JSON.stringify(state, null, 2) + "\n");

  return { results, state, toRevoke };
}
