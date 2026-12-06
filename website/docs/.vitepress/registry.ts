/**
 * Build-time registry data for the website. Loads every badge JSON (and the
 * vendor directory) with import.meta.glob, normalizes it, and exposes search.
 * All filtering runs client-side on the preloaded data — no backend.
 */
import type { Badge as CoreBadge, EffectiveStatus } from '@openauthcert/core/browser'
import { effectiveStatus } from '@openauthcert/core/browser'
import vendorsFile from '../../../registry/vendor-registry/vendors.json'
import ledgerRaw from '../../../registry/review-ledger.jsonl?raw'

export interface Vendor {
  id: string
  name: string
  website?: string
  example?: boolean
}

export interface ReviewRecord {
  /** GitHub account that dispatched the signing run, or the automation id. */
  by: string
  action: string
  ts: string
  /** Application PR number, when the decision came from one. */
  pr: number | null
}

export type Badge = CoreBadge & {
  /** vendor/application/version */
  slug: string
  /** repo-relative path of the JSON file */
  path: string
  /** display name from vendors.json, when known */
  vendorName?: string
  /** marked as a documentation example in vendors.json */
  example?: boolean
  effective: EffectiveStatus
  /** Latest review-ledger entry covering this badge (who approved what). */
  review?: ReviewRecord
}

export interface SearchParams {
  q?: string
  vendor?: string
  app?: string
  type?: string
  status?: string
  sort?: 'newest' | 'vendor' | 'app' | 'version'
}

const files = import.meta.glob('../../../registry/badge-registry/**/*.json', {
  eager: true,
  query: '?raw',
  import: 'default',
})

export const VENDORS: Vendor[] = (vendorsFile as { vendors: Vendor[] }).vendors ?? []
const vendorById = new Map(VENDORS.map((v) => [v.id, v]))

/**
 * slug -> latest ledger decision. The ledger is the traceability record
 * (governance): the registry card surfaces WHO approved each badge.
 */
function ledgerBySlug(): Map<string, ReviewRecord> {
  const map = new Map<string, ReviewRecord>()
  for (const line of ledgerRaw.split('\n')) {
    const t = line.trim()
    if (!t) continue
    try {
      const e = JSON.parse(t) as {
        ts?: string
        action?: string
        slugs?: string[]
        reviewed_by?: string
        pr?: number | null
      }
      for (const slug of e.slugs ?? []) {
        map.set(slug, {
          by: e.reviewed_by ?? 'unknown',
          action: e.action ?? 'certified',
          ts: e.ts ?? '',
          pr: e.pr ?? null,
        })
      }
    } catch {
      // a malformed ledger line never breaks the site build
    }
  }
  return map
}
const REVIEWS = ledgerBySlug()

function normalize(): Badge[] {
  const items: Badge[] = []
  for (const key of Object.keys(files)) {
    const raw = (files as Record<string, string>)[key]!
    const data = JSON.parse(raw) as CoreBadge
    const segs = key.split('/').slice(-3) // vendor/app/version.json
    const [vendor, application, vfile] = segs as [string, string, string]
    const version = vfile.replace(/\.json$/, '')
    // The SIGNED fields are authoritative; CI's validate enforces that they
    // match the path before anything lands, so no path fallback is needed.
    const meta = vendorById.get(data.vendor)
    const slug = `${vendor}/${application}/${version}`
    items.push({
      ...data,
      slug,
      path: `registry/badge-registry/${vendor}/${application}/${vfile}`,
      vendorName: meta?.name,
      example: meta?.example === true,
      effective: effectiveStatus(data),
      review: REVIEWS.get(slug),
    })
  }
  return items
}

const ALL: Badge[] = normalize()

export function getAllBadges(): Badge[] {
  return ALL.slice()
}

export function facets() {
  const vendors = new Set<string>()
  const apps = new Set<string>()
  const types = new Set<string>()
  const statuses = new Set<string>()
  for (const b of ALL) {
    vendors.add(b.vendor)
    apps.add(b.application)
    for (const t of b.badge_types ?? []) types.add(t)
    statuses.add(b.effective)
  }
  return {
    vendors: [...vendors].sort(),
    apps: [...apps].sort(),
    types: [...types].sort(),
    statuses: [...statuses].sort(),
  }
}

export function searchBadges(p: SearchParams = {}): Badge[] {
  let items = getAllBadges()
  const q = (p.q || '').toLowerCase()
  if (q) {
    // Searches vendor, display name, application, version, type, status AND notes.
    items = items.filter((b) =>
      [b.vendor, b.vendorName, b.application, b.version, ...(b.badge_types ?? []), b.effective, b.notes]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q),
    )
  }
  if (p.vendor) items = items.filter((b) => b.vendor === p.vendor)
  if (p.app) items = items.filter((b) => b.application === p.app)
  if (p.type) items = items.filter((b) => (b.badge_types ?? []).includes(p.type as never))
  if (p.status) items = items.filter((b) => b.effective === p.status)

  switch (p.sort) {
    case 'vendor':
      items.sort((a, b) => a.vendor.localeCompare(b.vendor))
      break
    case 'app':
      items.sort((a, b) => a.application.localeCompare(b.application))
      break
    case 'version':
      items.sort((a, b) => cmpVersionDesc(a.version, b.version))
      break
    default:
      items.sort(
        (a, b) =>
          new Date(b.issued_at ?? 0).getTime() - new Date(a.issued_at ?? 0).getTime(),
      )
  }
  return items
}

function cmpVersionDesc(a: string, b: string): number {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0)
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0)
  for (let i = 0; i < Math.max(pa.length, pb.length); i += 1) {
    const d = (pb[i] || 0) - (pa[i] || 0)
    if (d) return d
  }
  return 0
}
