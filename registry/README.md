# The OpenAuthCert registry

This tree is the registry itself — every file here is public, reviewable
data.

## Layout

- `badge-registry/<vendor>/<application>/<version>.json` — one signed badge
  per certified release. The signed payload is the whole document minus
  `digital_signature`, canonicalized per the
  [badge specification](https://openauthcert.org/docs/spec).
- `vendor-registry/vendors.json` — the vendor directory. Entry fields:
  `id` (matches the registry path segment), `name`, `website` (https),
  and `example: true` only for documentation examples.
- `review-ledger.jsonl` — one JSON line per certification decision, human
  and automated. Fields: `ts`, `action` (`certified` · `renewed` ·
  `revoked`), `slugs`, `reviewed_by` (the GitHub account that dispatched
  the signing run, or the automation id with its run URL in `note`),
  `pr`, `head_sha`, optional `note`.
- `evidence/` — empty on `main`; the nightly probe's dated evidence lives on
  the append-only `evidence-data` branch. Evidence lives ONLY there: a PR
  from the `evidence-data` branch must never be merged into `main` (the
  `registry-gate` check flags registry changes that did not come through the
  signing workflows).

## License

Registry data is licensed
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) — credit
"OpenAuthCert — openauthcert.org" — to the extent the Initiative holds
rights in it (probe evidence may quote vendors' own material; rights in that
material remain with its owners). The code elsewhere in this repository is
Apache-2.0. Details: [terms](https://openauthcert.org/terms).
