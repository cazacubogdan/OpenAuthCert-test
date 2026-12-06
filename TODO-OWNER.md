# Owner launch checklist (fresh repository)

Things only the repository owner can do, in order. Tick them off and delete
this file when done — nothing in code depends on it.

## 0. Recreate the repository (clean history)

- [ ] Settings → General → Danger Zone → **Delete this repository** (type the
      name to confirm). Everything goes: old pull requests, issues, branches,
      events, watchers.
- [ ] Create a NEW public repository `openauthcert/openauthcert` — completely
      empty (no README, no license file at creation; everything arrives in
      the first push).
- [ ] Re-grant repository access to whatever GitHub App/installation is used
      to push (installations scoped to "selected repositories" lose the repo
      when it is deleted — re-add the new one).
- [ ] The clean history gets pushed to `main` (a single "Initial release"
      commit). Only after it is up, continue below.

## 1. Secrets & key custody

- [ ] Create the **`OpenAuthCert-signing` Environment** (Settings →
      Environments → New, name exactly `OpenAuthCert-signing`): add
      *required reviewers* (yourself), set deployment branches to **`main`
      only**, and store the seed as the `OAC_PRIVATE_KEY_B64` **environment
      secret**:
      `gh secret set OAC_PRIVATE_KEY_B64 --env OpenAuthCert-signing --body "<seed>"`.
      Never store it as a repository-level secret (the signing jobs read the
      environment secret; a repo-level copy would be shadowed — a later key
      rotation would silently re-sign with the OLD key). Delete every other
      copy of the seed.
- [ ] Create the fine-scoped PAT (Contents + Pull requests, read-write, this
      repository only) and store it as the `OAC_BOT_TOKEN` **repository**
      secret — without it, bot PRs get no CI and cannot merge; the probe
      cannot push evidence past the branch ruleset.
- [ ] Keep **one offline, encrypted escrow copy** of the seed, with a second
      custodian who knows where it is. Add the custodian's name to
      `website/docs/docs/governance.md` (Who runs this).

## 2. Repository settings (Settings → General)

- [ ] **Allow auto-merge** ON (certify/renew/rotate PRs use it; revocation
      PRs never do, by policy).
- [ ] Merge methods: **squash ON** (default message: PR title and
      description), merge commits OFF, rebase OFF.
- [ ] **Automatically delete head branches** ON; "Always suggest updating
      pull request branches" ON.
- [ ] Features: Issues ON, Discussions ON, Wikis OFF, Projects OFF.
- [ ] "Limit how many branches and tags can be updated in a single push":
      ON, 5.

## 3. Rulesets — import BEFORE the first probe run

- [ ] Settings → Rules → Rulesets → New → *Import a ruleset* →
      `.github/rulesets/main.json`, then `.github/rulesets/evidence-data.json`.
- [ ] Open the imported evidence-data ruleset and add **Repository admin** to
      its Bypass list (mode Always): the probe pushes evidence with your PAT,
      which counts as you; everyone else stays read-only on that branch.
- [ ] Both rulesets: Enforcement status = **Active**.

## 4. Pages & domain

- [ ] Settings → Pages → Build and deployment → **Source: GitHub Actions**
      (NOT "Deploy from a branch" — that mode tries to commit a CNAME file
      and the main ruleset rightly refuses it).
- [ ] Same page → Custom domain: `openauthcert.org` → Save; once the
      certificate is issued, tick **Enforce HTTPS**.
- [ ] DNS at the registrar (can be done any time): apex `A` records
      185.199.108.153 / 185.199.109.153 / 185.199.110.153 / 185.199.111.153
      (optional `CNAME www` → `openauthcert.github.io`).

## 5. Security & community

- [ ] Settings → Advanced Security: Private vulnerability reporting ON,
      Secret Protection + Push protection ON, Dependabot alerts/updates ON
      (all were ON before the recreate — re-tick them).
- [ ] Create the issue labels the forms expect (GitHub only auto-applies
      labels that already exist): `compliance-report`, `application`,
      `question`, `dispute`.

## 6. First runs

- [ ] Actions tab: confirm the scheduled workflows are listed and enabled
      (schedules activate only once the files are on the default branch, and
      GitHub pauses them after 60 days of repo inactivity — a healthy nightly
      probe keeps things alive).
- [ ] Run `deploy-website` once (workflow_dispatch) — the first run enables
      the Pages deployment and un-freezes the site.
- [ ] Run `probe-compliance` once — it bootstraps the `evidence-data` branch
      (the ruleset from step 3 starts protecting it immediately).

## 7. Money & identity (no rush)

- [ ] Enroll the `openauthcert` organization in **GitHub Sponsors**, then
      restore the sponsor button on `/donate` and `.github/FUNDING.yml`.
- [ ] Privacy page "Who we are": if the Initiative ever gets a legal form,
      update the controller identity there.
