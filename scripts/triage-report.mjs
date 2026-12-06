// Automated triage for compliance-report issues. Reads the UNTRUSTED issue
// body from the ISSUE_BODY environment variable (never from argv, never
// shell-interpolated), extracts a registry slug, re-probes the badge's
// declared checks, and writes a GitHub comment payload to COMMENT_PATH.
// Invoked only by .github/workflows/report-triage.yml.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { probeBadge } from "../packages/cli/dist/probe.js";
import { effectiveStatus } from "../packages/core/dist/index.js";

const body = process.env.ISSUE_BODY ?? "";
const out = [];

// Matches the schema's segment rules exactly: lowercase vendor/application,
// mixed-case version.
const SLUG_RE =
  /^\s*([a-z0-9][a-z0-9._-]*\/[a-z0-9][a-z0-9._-]*\/[A-Za-z0-9][A-Za-z0-9._-]*)\s*$/m;

const m = body.match(SLUG_RE);
if (!m) {
  out.push(
    "🤖 **Automated triage** — I could not find a `vendor/application/version` slug in this report.",
  );
  out.push("");
  out.push(
    "Please edit the report so the *Badge* field contains exactly the registry slug (e.g. `acme-cloud/cloud-sso/1.0.0`); a maintainer will take it from here either way.",
  );
} else {
  const slug = m[1];
  const path = `registry/badge-registry/${slug}.json`;
  if (!existsSync(path)) {
    out.push(`🤖 **Automated triage** — \`${slug}\` does not exist in the registry.`);
    out.push("");
    out.push(
      "Browse the registry at https://openauthcert.org/registry to find the exact slug; a maintainer will follow up here.",
    );
  } else {
    const badge = JSON.parse(readFileSync(path, "utf8"));
    const eff = effectiveStatus(badge);
    out.push(`🤖 **Automated triage for \`${slug}\`** (current status: **${eff}**)`);
    out.push("");
    if (eff !== "certified") {
      out.push(
        "This badge does not currently read as certified, so the registry may already reflect the problem. A maintainer will confirm.",
      );
    } else if (!badge.checks || Object.keys(badge.checks).length === 0) {
      out.push(
        "This badge declares **no live checks** (its claims are review-verified), so there is nothing I can probe automatically. A maintainer will verify the report manually with the vendor via their application PR.",
      );
    } else {
      const r = await probeBadge(badge);
      out.push("I just re-probed its declared checks:");
      out.push("");
      out.push("| check | result | detail |");
      out.push("|---|---|---|");
      for (const c of r.checks) {
        out.push(
          `| ${c.name} | ${c.ok ? "✅ pass" : "❌ **fail**"} | ${c.detail.replace(/\\/g, "\\\\").replace(/\|/g, "\\|")} |`,
        );
      }
      out.push("");
      if (r.result === "fail") {
        out.push(
          "At least one check **fails right now**. The nightly probe counts consecutive failures and revokes automatically after 7; maintainers may act sooner based on this report.",
        );
      } else {
        out.push(
          "All declared checks **pass right now**. That does not close this report — paywalls invisible to the probe (e.g. behind a login) are exactly what human review is for. A maintainer will follow up.",
        );
      }
    }
  }
}

writeFileSync(
  process.env.COMMENT_PATH ?? "comment.json",
  JSON.stringify({ body: out.join("\n") }),
);
console.log("triage comment written");
