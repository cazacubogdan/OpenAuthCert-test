// Registry merge gate — the required check that keeps main's lifecycle
// invariant: every badge file that lands on main is "certified" or "revoked"
// WITH a signature that verifies against the Initiative's trust root.
//
// Why it exists: application PRs (status "pending", empty signature) are
// reviewed and then SIGNED by the sign-badge workflow, which opens the
// mergeable certification PR. Merging the application PR itself puts an
// unsigned pending badge on main (it happened: PR #5/#11). This check stays
// RED on application PRs on purpose, so a branch ruleset requiring it makes
// that premature merge impossible.
//
// What it checks, for every badge file ADDED or MODIFIED by the PR under
// registry/badge-registry/**/*.json (content read from git objects only —
// nothing from the PR head is ever executed):
//   - no duplicate JSON keys (core's findDuplicateJsonKey);
//   - status is "certified" or "revoked";
//   - digital_signature verifies against specs/badge-spec/public.pem taken
//     from the BASE ref — a PR must not bring its own trust root.
// Deleted badge files are allowed (cleanup PRs) but printed loudly.
//
// Key-rotation edge case: the rotate-key workflow's PR replaces public.pem
// AND re-signs every badge in the same PR. When the diff modifies
// specs/badge-spec/public.pem, badges are verified against the HEAD
// public.pem instead, and the PR must also APPEND to
// specs/badge-spec/key-history.json (base entries preserved, at least one
// new entry) — otherwise the gate fails: public key changes only through
// the documented rotation.
//
// A PR touching no registry/trust-root files passes ("no registry changes").
//
// Env:
//   BASE_SHA  full commit SHA of the PR base (trust root is read from here)
//   HEAD_SHA  full commit SHA of the PR head (badge content is read from here)
// Both commits must be present in the repository this script runs in (the
// workflow fetches the PR head as DATA via `git fetch origin pull/N/head`).
// Run from the repository root with @openauthcert/core built at
// packages/core/dist. Exit 0 = pass, exit 1 = fail.
//
// Local self-test example:
//   BASE_SHA=$(git rev-parse main) HEAD_SHA=$(git rev-parse my-branch) \
//     node scripts/registry-gate.mjs
import { execFileSync } from "node:child_process";
import {
  findDuplicateJsonKey,
  publicKeyFromPem,
  verifyBadge,
} from "../packages/core/dist/index.js";

const HEX_SHA = /^[0-9a-f]{40}([0-9a-f]{24})?$/; // full 40- or 64-char ids only
const baseSha = (process.env.BASE_SHA ?? "").trim();
const headSha = (process.env.HEAD_SHA ?? "").trim();
if (!HEX_SHA.test(baseSha) || !HEX_SHA.test(headSha)) {
  console.error("::error::BASE_SHA and HEAD_SHA must be full 40- or 64-char lowercase commit SHAs");
  process.exit(1);
}

/** Run git with argument-vector safety (no shell interpolation, ever). */
function git(...args) {
  return execFileSync("git", args, {
    encoding: "utf8",
    maxBuffer: 64 * 1024 * 1024,
  });
}

/** File content at `<sha>:<path>`, or null when the path is absent there. */
function show(sha, path) {
  try {
    return git("show", `${sha}:${path}`);
  } catch {
    return null;
  }
}

const BADGE_RE = /^registry\/badge-registry\/.+\.json$/;
const PUBKEY_PATH = "specs/badge-spec/public.pem";
const KEYHIST_PATH = "specs/badge-spec/key-history.json";

// NUL-separated name-status of the PR's own changes (merge-base three-dot
// diff); --no-renames so a rename reads as delete + add.
const raw = git(
  "diff", "--name-status", "-z", "--no-renames",
  `${baseSha}...${headSha}`, "--",
  "registry/badge-registry/", PUBKEY_PATH, KEYHIST_PATH,
);
const parts = raw.split("\0").filter((s) => s.length > 0);
const changes = []; // { status, path }
for (let i = 0; i + 1 < parts.length; i += 2) {
  changes.push({ status: parts[i], path: parts[i + 1] });
}

const badgeChanges = changes.filter((c) => BADGE_RE.test(c.path));
const pubkeyChange = changes.find((c) => c.path === PUBKEY_PATH);
const keyhistChange = changes.find((c) => c.path === KEYHIST_PATH);

if (badgeChanges.length === 0 && !pubkeyChange && !keyhistChange) {
  console.log("registry gate: no registry changes — pass");
  process.exit(0);
}

let failed = false;
const fail = (msg) => {
  console.error(`::error::${msg}`);
  failed = true;
};

// ---- trust root -----------------------------------------------------------
// Default: the BASE ref's public key. A PR never brings its own trust root —
// except the documented rotation, which must also append to key-history.json.
let pemSource = `${PUBKEY_PATH} @ base ${baseSha.slice(0, 12)}`;
let pem = show(baseSha, PUBKEY_PATH);
if (pubkeyChange) {
  if (pubkeyChange.status === "D") {
    fail(`PR deletes ${PUBKEY_PATH} — the trust root cannot be removed`);
  } else {
    console.log(`::warning::PR changes ${PUBKEY_PATH} — rotation rules apply`);
    const baseHistRaw = show(baseSha, KEYHIST_PATH);
    const headHistRaw = show(headSha, KEYHIST_PATH);
    let appended = false;
    try {
      const baseHist = baseHistRaw === null ? [] : JSON.parse(baseHistRaw);
      const headHist = JSON.parse(headHistRaw ?? "null");
      appended =
        Array.isArray(headHist) &&
        Array.isArray(baseHist) &&
        headHist.length > baseHist.length &&
        JSON.stringify(headHist.slice(0, baseHist.length)) === JSON.stringify(baseHist);
    } catch {
      appended = false;
    }
    if (!appended) {
      fail(
        `PR modifies ${PUBKEY_PATH} without appending to ${KEYHIST_PATH} — ` +
          "public key changes only through the documented rotation " +
          "(rotate-key re-signs the registry AND records the new key's fingerprint in the history)",
      );
    } else {
      pem = show(headSha, PUBKEY_PATH);
      pemSource = `${PUBKEY_PATH} @ head ${headSha.slice(0, 12)} (rotation PR)`;
      console.log(`key rotation detected: verifying badges against the HEAD public key; ${KEYHIST_PATH} appended — OK`);
    }
  }
} else if (keyhistChange) {
  // History edits without a key change are suspicious but not signature-
  // relevant; surface them for the reviewer.
  console.log(`::warning::PR changes ${KEYHIST_PATH} without changing ${PUBKEY_PATH} — review carefully`);
}

let pubKey = null;
if (pem === null) {
  fail(`${PUBKEY_PATH} not found at the base ref — cannot verify signatures`);
} else {
  try {
    pubKey = publicKeyFromPem(pem);
  } catch (err) {
    fail(`could not load ${pemSource}: ${String(err)}`);
  }
}

// ---- badge files ----------------------------------------------------------
const PENDING_EXPLAINER =
  "Application PRs are reviewed and signed, never merged directly — the signing " +
  "workflow produces the mergeable certification PR. This check stays red on " +
  "application PRs on purpose.";

for (const { status, path } of badgeChanges) {
  if (status === "D") {
    console.log(`::warning::DELETION of badge file ${path} — allowed (cleanup PR), but make sure this removal is intended and reviewed`);
    continue;
  }
  if (status !== "A" && status !== "M") {
    fail(`${path}: unexpected diff status "${status}" — refusing`);
    continue;
  }
  const rawBadge = show(headSha, path);
  if (rawBadge === null) {
    fail(`${path}: listed in the diff but unreadable at the head commit`);
    continue;
  }
  const dup = findDuplicateJsonKey(rawBadge);
  if (dup !== null) {
    fail(`${path}: duplicate JSON key ${JSON.stringify(dup)} — refused (duplicate keys can smuggle a second, differently-parsed value past review)`);
    continue;
  }
  let badge;
  try {
    badge = JSON.parse(rawBadge);
  } catch (err) {
    fail(`${path}: not valid JSON: ${String(err)}`);
    continue;
  }
  if (badge === null || typeof badge !== "object" || Array.isArray(badge)) {
    fail(`${path}: badge must be a JSON object`);
    continue;
  }
  const badgeStatus = badge.status;
  const hasSig = typeof badge.digital_signature === "string" && badge.digital_signature !== "";
  if (badgeStatus !== "certified" && badgeStatus !== "revoked") {
    if (badgeStatus === "pending" || !hasSig) {
      fail(`${path}: status is ${JSON.stringify(badgeStatus)} — only signed "certified" or "revoked" badges may land on main. ${PENDING_EXPLAINER}`);
    } else {
      fail(`${path}: status is ${JSON.stringify(badgeStatus)} — only "certified" or "revoked" badges may land on main`);
    }
    continue;
  }
  if (!hasSig) {
    fail(`${path}: status "${badgeStatus}" but digital_signature is empty. ${PENDING_EXPLAINER}`);
    continue;
  }
  if (pubKey === null) continue; // trust-root failure already reported
  if (!verifyBadge(badge, pubKey)) {
    fail(`${path}: digital_signature does not verify against ${pemSource} — only the signing workflows produce mergeable badge changes`);
    continue;
  }
  console.log(`OK ${path}: ${badgeStatus}, signature verifies against ${pemSource}`);
}

if (failed) {
  console.error("::error::registry gate FAILED — see the messages above");
  process.exit(1);
}
console.log("registry gate: pass");
