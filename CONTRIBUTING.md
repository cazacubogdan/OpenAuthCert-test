# Contributing

## Code

```bash
pnpm install          # Node >= 22, pnpm 10
pnpm -r build && pnpm -r test
```

Open an ordinary fork + pull request. Two required checks must pass
(`build-test`, `validate`); the PR template has a short checklist. Inbound =
outbound: code contributions are accepted under Apache-2.0, registry data
under CC BY 4.0.

## Certification applications

Applications are **not** ordinary PRs — follow the guide at
[openauthcert.org/apply](https://openauthcert.org/apply). The one rule worth
repeating: an application PR may add new badge JSON files under `registry/badge-registry/` and append matching new vendor entries to `registry/vendor-registry/vendors.json` in the same PR. Existing vendor entries must remain unchanged; existing badge files must not be modified or removed through the application path. Unrelated changes are refused at signing. Both vendor and community submissions register new vendors; only vendor submissions require the domain challenge (subject to documented maintainer exceptions).

The required `registry-gate` check stays **red on every application PR — by
design**: unsigned badges never merge directly. Maintainers sign after review,
and the resulting certification PR is what merges; your application PR is then
closed automatically. Don't ask for a direct merge.

## Questions, reports, disputes

Everything runs through the structured
[issue forms](https://github.com/openauthcert/openauthcert/issues/new/choose)
and [Discussions](https://github.com/openauthcert/openauthcert/discussions).
No email, no CLA, no DCO — your GitHub account is the contact channel.

Security problems: see [SECURITY.md](SECURITY.md) — privately, first.
