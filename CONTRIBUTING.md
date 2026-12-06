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
repeating: an application PR may **only add** files under `registry/`;
anything else is refused at signing.

## Questions, reports, disputes

Everything runs through the structured
[issue forms](https://github.com/openauthcert/openauthcert/issues/new/choose)
and [Discussions](https://github.com/openauthcert/openauthcert/discussions).
No email, no CLA, no DCO — your GitHub account is the contact channel.

Security problems: see [SECURITY.md](SECURITY.md) — privately, first.
