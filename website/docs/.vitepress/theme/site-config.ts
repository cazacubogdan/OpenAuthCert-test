/** Site-wide constants (single place to edit). */

export const SITE_URL = 'https://openauthcert.org'
export const SITE_TITLE = 'OpenAuthCert'
export const SITE_DESCRIPTION =
  'Signed, verifiable certifications for free & open SSO — LDAP, OIDC, SAML. A vendor-neutral public registry.'

export const GITHUB_REPO_URL = 'https://github.com/openauthcert/openauthcert'
/** Where nightly probe evidence actually lives (a data branch, not the site). */
export const EVIDENCE_BRANCH_URL = `${GITHUB_REPO_URL}/tree/evidence-data/registry/evidence`
/** Raw badge JSON base (used by docs examples / JSON-LD contentUrl). */
export const RAW_REGISTRY_URL =
  'https://raw.githubusercontent.com/openauthcert/openauthcert/main/registry/badge-registry'

