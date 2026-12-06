// Domain-control challenge for certification applications.
//
// For every badge file ADDED by an application PR, this script:
//   1. resolves the vendor's `website` from registry/vendor-registry/vendors.json
//      as it stands ON MAIN (BASE_VENDORS_FILE). Entries from the PR head
//      (HEAD_VENDORS_FILE) are consulted only for vendor ids main does not
//      know yet — and a head entry's `example` flag is ignored, so an
//      applicant can neither re-point an existing vendor's domain nor
//      self-exempt from the challenge inside their own PR;
//   2. fetches https://<that host>/.well-known/openauthcert-challenge.txt —
//      redirects are refused: the file must be served by the vendor's own
//      host, not something an open redirect can bounce elsewhere;
//   3. requires it to contain the lines `vendor=<vendor id>` and
//      `github=<PR author login>`.
//
// This binds the GitHub account applying to the vendor's own domain, so nobody
// can obtain an Initiative-signed badge in the name of a product they don't
// represent. Runs with no secrets, read-only; the workflow always executes the
// copy of this script from the BASE branch, never code from the PR.
//
// Community submissions: a badge whose JSON declares "submission":
// "community" claims nothing on the vendor's behalf, so no domain challenge
// runs for it — the registry labels such entries community-submitted
// instead. The challenge only gates the (default) vendor-submitted label.
//
// Env: ADDED_FILES (newline-separated badge paths), PR_AUTHOR (GitHub login),
//      BASE_VENDORS_FILE (vendors.json from main), HEAD_VENDORS_FILE
//      (vendors.json from the PR head; may be absent), BADGE_ROOT (directory
//      the ADDED_FILES paths resolve against; default the working tree).
// Exit 0 = every vendor verified; exit 1 = at least one failed (the check goes
// red and reviewers see exactly why — maintainers may still override for
// documented edge cases, e.g. a vendor with no website).
import { existsSync, readFileSync } from "node:fs";

const files = (process.env.ADDED_FILES ?? "")
  .split("\n")
  .map((f) => f.trim())
  .filter(Boolean);
const author = (process.env.PR_AUTHOR ?? "").trim();

if (files.length === 0) {
  console.log("no added badge files; nothing to verify");
  process.exit(0);
}
if (!/^[A-Za-z0-9-]+$/.test(author)) {
  console.error(`::error::PR author login looks invalid: ${JSON.stringify(author)}`);
  process.exit(1);
}

function loadVendors(path) {
  if (!path || !existsSync(path)) return new Map();
  const parsed = JSON.parse(readFileSync(path, "utf8"));
  return new Map((parsed.vendors ?? []).map((v) => [v.id, v]));
}
const baseVendors = loadVendors(process.env.BASE_VENDORS_FILE ?? "registry/vendor-registry/vendors.json");
const headVendors = loadVendors(process.env.HEAD_VENDORS_FILE);

const PATH_RE =
  /^registry\/badge-registry\/([a-z0-9][a-z0-9._-]*)\/[a-z0-9][a-z0-9._-]*\/[A-Za-z0-9][A-Za-z0-9._-]*\.json$/;

const badgeRoot = process.env.BADGE_ROOT || ".";
/** vendor id -> true while EVERY added badge for it is community-submitted. */
const communityOnly = new Map();
const vendorIds = new Set();
for (const f of files) {
  const m = f.match(PATH_RE);
  if (!m) {
    console.error(`::error::non-canonical badge path in PR: ${f}`);
    process.exit(1);
  }
  const id = m[1];
  vendorIds.add(id);
  let isCommunity = false;
  try {
    const badge = JSON.parse(readFileSync(`${badgeRoot}/${f}`, "utf8"));
    isCommunity = badge?.submission === "community";
  } catch {
    // unreadable badge: validate-badges reports it; treat as vendor-submitted
  }
  communityOnly.set(id, (communityOnly.get(id) ?? true) && isCommunity);
}

let failed = false;
for (const id of vendorIds) {
  if (communityOnly.get(id) === true) {
    console.log(
      `SKIP ${id}: community submission — no domain challenge; the registry labels these entries community-submitted (the vendor has not confirmed them)`,
    );
    continue;
  }
  let meta = baseVendors.get(id);
  if (meta?.example === true) {
    // Only MAIN can declare a vendor a documentation example.
    console.log(`SKIP ${id}: documentation example vendor (per main)`);
    continue;
  }
  if (!meta) {
    meta = headVendors.get(id);
    if (meta?.example === true) {
      console.log(
        `::notice::vendor "${id}" marks itself example:true in this PR — ignored; the challenge still runs`,
      );
    }
  } else if (headVendors.has(id)) {
    const headMeta = headVendors.get(id);
    if (headMeta?.website !== meta.website) {
      console.log(
        `::notice::PR changes the website of existing vendor "${id}" — ignored; main's entry is authoritative for this check`,
      );
    }
  }
  if (!meta?.website) {
    console.error(
      `::error::vendor "${id}" has no website in registry/vendor-registry/vendors.json — add your entry (with your https:// website) in this PR so the domain challenge can run`,
    );
    failed = true;
    continue;
  }
  let host;
  try {
    const u = new URL(meta.website);
    if (u.protocol !== "https:") throw new Error("website must be https://");
    host = u.hostname;
  } catch (err) {
    console.error(`::error::vendor "${id}" website is not a valid https URL: ${String(err)}`);
    failed = true;
    continue;
  }
  const challengeUrl = `https://${host}/.well-known/openauthcert-challenge.txt`;
  let text = "";
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15_000);
    // redirect:"error" — the challenge must come from the vendor host itself.
    const res = await fetch(challengeUrl, { signal: controller.signal, redirect: "error" });
    clearTimeout(timer);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    text = (await res.text()).slice(0, 10_000);
  } catch (err) {
    console.error(
      `::error::could not fetch ${challengeUrl} (${String(err)}). Serve a text file at exactly that URL (no redirects) containing the two lines:\n  vendor=${id}\n  github=${author}`,
    );
    failed = true;
    continue;
  }
  const lines = new Set(text.split("\n").map((l) => l.trim().toLowerCase()));
  const needVendor = `vendor=${id}`.toLowerCase();
  const needAuthor = `github=${author}`.toLowerCase();
  if (!lines.has(needVendor) || !lines.has(needAuthor)) {
    console.error(
      `::error::${challengeUrl} exists but does not contain both required lines:\n  ${needVendor}\n  ${needAuthor}`,
    );
    failed = true;
    continue;
  }
  console.log(`OK ${id}: domain ${host} vouches for @${author}`);
}

process.exit(failed ? 1 : 0);
