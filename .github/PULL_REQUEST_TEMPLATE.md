<!-- Keep the section that applies, delete the other. -->

## Code change

- What does this change, and why?
- Tests run locally: `pnpm -r build && pnpm -r test` →

## Certification application

See the full guide: https://openauthcert.org/apply

- [ ] This PR **only adds** files under `registry/` (applications may never
      modify existing badges — edits are refused at signing).
- [ ] The badge JSON has `"spec_version": "2"`, `"status": "pending"`, an
      empty `"digital_signature"`, and **no** `issued_at`/`expires_at`
      (the Initiative stamps dates at signing).
- [ ] My vendor has an entry in `registry/vendor-registry/vendors.json`
      (added in this PR if new).
- [ ] Vendor-submitted: the challenge file is live at
      `https://<your-domain>/.well-known/openauthcert-challenge.txt`
      (`vendor=` and `github=` lines) — **or** this is a community
      submission (`"submission": "community"`, no challenge needed).
- [ ] I understand the `registry-gate` check stays red on application PRs —
      maintainers sign after review, and the certification PR is what merges;
      do not ask for a direct merge.
- [ ] I understand everything in this PR becomes part of the public
      registry, published under CC BY 4.0.
