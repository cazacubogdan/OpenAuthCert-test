// Create a commit on a branch through the GitHub GraphQL API
// (createCommitOnBranch), so the commit is signed by GitHub and shows as
// Verified — used by the signing/renewal/revocation workflows for every
// commit that targets main's history.
//
// Env:
//   GH_TOKEN      token with contents:write
//   REPO          owner/name
//   BRANCH        existing branch name to commit on
//   EXPECTED_OID  the branch's current head commit id (optimistic lock)
//   MESSAGE       commit headline (body optional after a blank line)
//   FILES         newline-separated worktree paths to include (read from CWD)
//   DELETES       optional newline-separated paths to delete
//
// Exits non-zero on any failure — callers fall back to plain git push (the
// commit then lands unverified but the pipeline never stalls on cosmetics).
import { readFileSync } from "node:fs";

const env = (k, optional = false) => {
  const v = process.env[k];
  if (!v && !optional) {
    console.error(`commit-via-api: missing env ${k}`);
    process.exit(1);
  }
  return v ?? "";
};

const token = env("GH_TOKEN");
const [owner, name] = env("REPO").split("/");
const branch = env("BRANCH");
const expected = env("EXPECTED_OID");
const message = env("MESSAGE");
const files = env("FILES")
  .split("\n")
  .map((f) => f.trim())
  .filter(Boolean);
const deletes = env("DELETES", true)
  .split("\n")
  .map((f) => f.trim())
  .filter(Boolean);

if (files.length === 0 && deletes.length === 0) {
  console.error("commit-via-api: nothing to commit");
  process.exit(1);
}

const additions = files.map((path) => ({
  path,
  contents: readFileSync(path).toString("base64"),
}));

const [headline, ...bodyLines] = message.split("\n");
const input = {
  branch: {
    repositoryNameWithOwner: `${owner}/${name}`,
    branchName: branch,
  },
  expectedHeadOid: expected,
  message: {
    headline,
    body: bodyLines.join("\n").trim() || undefined,
  },
  fileChanges: {
    additions,
    deletions: deletes.map((path) => ({ path })),
  },
};

const res = await fetch("https://api.github.com/graphql", {
  method: "POST",
  headers: {
    authorization: `bearer ${token}`,
    "content-type": "application/json",
  },
  body: JSON.stringify({
    query: `mutation ($input: CreateCommitOnBranchInput!) {
      createCommitOnBranch(input: $input) { commit { oid } }
    }`,
    variables: { input },
  }),
});

const out = await res.json().catch(() => ({}));
const oid = out?.data?.createCommitOnBranch?.commit?.oid;
if (!res.ok || !oid) {
  console.error(
    `commit-via-api: API refused the commit (${res.status}): ${JSON.stringify(out?.errors ?? out).slice(0, 500)}`,
  );
  process.exit(1);
}
console.log(oid);
