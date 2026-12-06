---
title: Badge usage policy
description: The terms under which vendors may display the OpenAuthCert name and badge — live images only, current certifications only, no modified or frozen copies.
---

# Badge usage policy

The OpenAuthCert name and the badge design are marks of the OpenAuthCert
Initiative. Displaying them is welcome — that's the point — under these terms:

1. **Current certifications only.** These terms are about **vendors (and
   resellers) representing a product as certified**: a vendor may present a
   product that way only for a `vendor/application/version` the
   [registry](/registry) actually certifies. A vendor displaying the badge for
   a pending, denied, expired or revoked application is misuse. (Third parties
   quoting or screenshotting a badge in articles, reviews or discussions are
   not the target of this policy.)
2. **Live images only.** Load the status SVG from
   `openauthcert.org/badges/…`, or use the official
   [embed widget](/apply#show-your-badge). On approval, **your exact image
   URLs and ready-made snippets are posted on your application PR** and shown
   on your registry entry — no hunting required. Static copies used in place
   of the live image, recolored or otherwise modified versions, and cropped
   marks are not permitted: the live image is what lets expiry and revocation
   reach your page.
3. **Link it to the registry.** The badge must link to your entry in the
   registry — the snippets delivered on approval already do this for you — so
   anyone can check the claim at the source.
4. **It means what it says — nothing more.** A badge attests exactly the
   capabilities in its `badge_types`, in the free tier of the certified
   version. It is not an endorsement of the product, a security audit, or a
   quality mark, and must not be presented as one. In particular, do not
   state or imply that OpenAuthCert certified any capability, edition or
   version not named in your badge — an OIDC-only badge is not "certified
   SSO support".
5. **Frozen marketing claims.** Do not use "certified" screenshots or static
   badge images in marketing materials, slide decks or listings where the live
   status cannot follow. State the certification in words instead ("OpenAuthCert
   certified as of DATE — current status at openauthcert.org/registry").
6. **Revocation and expiry.** When a certification expires or is revoked, the
   live image changes on its own; you don't have to do anything. Continuing to
   present the product as certified by other means after that point is misuse.
7. **Enforcement.** The Initiative may publicly note misuse on the vendor's
   registry entry and may demand removal of misused marks. Misuse is also a
   [revocation trigger](/docs/governance#revocation-triggers) for the underlying
   certification.

These terms apply to the badge **mark**. The project's code is licensed under
[Apache-2.0](https://github.com/openauthcert/openauthcert/blob/main/LICENSE);
see the [terms of use](/terms) for the site and registry data.
