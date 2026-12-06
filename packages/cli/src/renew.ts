/**
 * Probe-backed automatic renewal.
 *
 * A certified badge whose `checks` endpoints have a clean nightly-probe record
 * does not need a fresh human review to renew: the probe has re-verified the
 * public signals every night since issuance. `renewCandidates` selects the
 * badges the probe can vouch for inside the renewal window:
 *
 *   - stored status `certified` and already signed;
 *   - at least one declared check (no checks -> nothing the probe can vouch
 *     for -> renewal stays a manual PR + review);
 *   - probe state shows a passing last run with zero consecutive failures;
 *   - `expires_at` within [now - graceDays, now + windowDays] — i.e. expiring
 *     soon, or recently expired but still inside the grace window.
 *
 * Renewal extends `expires_at` by the TTL from the OLD expiry (renewing early
 * never costs validity time; lapsing into grace never grants extra time) and
 * leaves `issued_at` — the original review date — untouched.
 */
import { type Badge, type BadgeType } from "@openauthcert/core";
import { walkRegistry } from "./registry.js";
import type { ProbeState } from "./probe.js";

export const DEFAULT_RENEW_WINDOW_DAYS = 30;
export const DEFAULT_RENEW_GRACE_DAYS = 30;
/**
 * The probe record must be at most this old to vouch for a renewal. The probe
 * runs nightly (and keeps probing through the grace window), so anything
 * older means the probe has NOT been watching this badge — no unattended
 * renewal on stale evidence.
 */
export const MAX_EVIDENCE_AGE_MS = 72 * 3_600_000;

const DAY_MS = 86_400_000;

export interface RenewCandidate {
  slug: string;
  /** Absolute path to the badge JSON file. */
  file: string;
  /** The expiry being extended (the OLD `expires_at`). */
  expires_at: string;
  reason: "expiring" | "grace";
}

export interface RenewCandidateOptions {
  windowDays?: number;
  graceDays?: number;
  now?: number;
}

/**
 * Does the nightly probe actually cover THIS claim? Unattended renewal is only
 * honest when every certified capability is machine-re-verified; a badge with
 * any claim the probe cannot vouch for (LDAP by policy — a TCP connect can
 * never prove free-ness — or an OIDC/SAML claim without its matching
 * endpoint) stays on the manual, human-review renewal path.
 */
function probeCovers(type: BadgeType, badge: Badge): boolean {
  const checks = badge.checks ?? {};
  const has = (k: "oidc_discovery" | "saml_metadata"): boolean =>
    typeof checks[k] === "string" && checks[k]!.length > 0;
  switch (type) {
    case "free-sso-idp":
      // The product IS the identity provider, so the discovery document is
      // the product's own artifact — the one claim OIDC discovery can vouch.
      return has("oidc_discovery");
    case "free-saml-support":
      // SP metadata is a legitimate SP-side public artifact.
      return has("saml_metadata");
    case "free-oidc-support":
      // Review-verified by policy: this certifies the RP (client) role, and
      // a discovery document is the IdP's artifact, not the product's — it
      // stays public even after the vendor paywalls OIDC login. Same
      // argument as LDAP below.
      return false;
    case "multi-idp-ready":
      // Composite claim over capabilities that are themselves partly
      // review-verified; renewal stays on the human path.
      return false;
    case "free-ldap-support":
      return false; // review-verified by policy, at issuance AND renewal
    default:
      return false;
  }
}

function allClaimsProbeCovered(badge: Badge): boolean {
  const types = badge.badge_types ?? [];
  return types.length > 0 && types.every((t) => probeCovers(t, badge));
}

export function renewCandidates(
  registryDir: string,
  state: ProbeState,
  opts: RenewCandidateOptions = {},
): RenewCandidate[] {
  const windowDays = opts.windowDays ?? DEFAULT_RENEW_WINDOW_DAYS;
  const graceDays = opts.graceDays ?? DEFAULT_RENEW_GRACE_DAYS;
  const now = opts.now ?? Date.now();
  const out: RenewCandidate[] = [];

  for (const { badge, file } of walkRegistry(registryDir)) {
    // Only badges the Initiative currently asserts; revoked/pending/denied
    // never auto-renew, and an unsigned badge has nothing to extend.
    if (badge.status !== "certified" || !badge.digital_signature) continue;
    if (!allClaimsProbeCovered(badge)) continue;
    if (!badge.expires_at) continue;
    const expires = Date.parse(badge.expires_at);
    if (Number.isNaN(expires)) continue;
    if (now < expires - windowDays * DAY_MS) continue; // too early
    if (now > expires + graceDays * DAY_MS) continue; // grace window closed

    const slug = `${badge.vendor}/${badge.application}/${badge.version}`;
    const entry = state[slug];
    // Only a clean, passing, FRESH probe record vouches for an unattended
    // renewal — stale evidence (probe not actually watching) never does.
    if (!entry || entry.lastResult !== "pass" || entry.consecutiveFailures !== 0) {
      continue;
    }
    const checked = Date.parse(entry.lastChecked);
    if (Number.isNaN(checked) || now - checked > MAX_EVIDENCE_AGE_MS) continue;

    out.push({
      slug,
      file,
      expires_at: badge.expires_at,
      reason: now <= expires ? "expiring" : "grace",
    });
  }

  return out;
}
