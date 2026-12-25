import { z } from 'zod'

export const levels = ['CRITICAL', 'HIGH', 'MEDIUM'] as const
const entry = z.object({ title: z.string().min(1), body: z.string().min(1) })
const guideSchema = z.object({
  origins: z.string().min(1),
  impact: z.string().min(1),
  timeline: z.array(entry).min(2),
  parties: z.array(entry).min(2),
  sources: z.array(z.object({ label: z.string().min(1), url: z.url({ protocol: /^https$/ }) })).min(2),
})
const names = new Intl.DisplayNames(['en'], { type: 'region' })
export const catalogSchema = z.object({
  asOf: z.iso.date(),
  cases: z
    .array(
      z.object({
        id: z.string(),
        name: z.string(),
        region: z.string(),
        countries: z.array(z.string().regex(/^[A-Z]{2}$/)),
        guide: guideSchema,
        lat: z.number().min(-90).max(90),
        lng: z.number().min(-180).max(180),
        severity: z.enum(levels),
        kind: z.string(),
        status: z.string(),
        start: z.iso.date(),
        summary: z.string(),
      }),
    )
    .min(1),
})

const report = z.object({
  title: z.string(),
  url: z.url({ protocol: /^https$/ }),
  source: z.string(),
  publishedAt: z.iso.datetime(),
  caseIds: z.array(z.string()),
})

export const snapshotSchema = z.object({
  catalog: catalogSchema,
  reports: z.array(report),
  checkedAt: z.iso.datetime().nullable(),
  lastSuccess: z.iso.datetime().nullable(),
  feedsOnline: z.number().int().nonnegative(),
  feedsTotal: z.number().int().nonnegative(),
})

export type Snapshot = z.infer<typeof snapshotSchema>
export type Conflict = Snapshot['catalog']['cases'][number]
export type Report = Snapshot['reports'][number]

export type Filters = { query: string; region: string; level: string; savedOnly: boolean }
export const initialFilters: Filters = { query: '', region: '', level: '', savedOnly: false }

export function filterCases(items: Conflict[], filters: Filters, saved: string[]) {
  const words = filters.query.trim().toLowerCase().split(/\s+/)
  return items
    .filter((item) => {
      const text = [
        item.name,
        item.region,
        label(item.kind),
        ...item.countries,
        ...item.countries.map((c) => names.of(c)),
        ...item.guide.parties.map((p) => p.title),
        ...item.guide.timeline.map((t) => t.body),
        ...item.guide.timeline.map((t) => t.title),
      ]
        .join(' ')
        .toLowerCase()
      return (
        (!filters.savedOnly || saved.includes(item.id)) &&
        (!filters.region || item.region === filters.region) &&
        (!filters.level || item.severity === filters.level) &&
        words.every((w) => text.includes(w))
      )
    })
    .sort(
      (a, b) => levels.indexOf(a.severity) - levels.indexOf(b.severity) || a.name.localeCompare(b.name),
    )
}

export function reportsFor(reports: Report[], cases: Conflict[]) {
  const ids = new Set(cases.map((item) => item.id))
  return reports.filter((report) => report.caseIds.some((id) => ids.has(id)))
}

export function label(value: string) {
  return value.charAt(0) + value.slice(1).toLowerCase().replaceAll('_', ' ')
}

export function date(value: string, time = false) {
  return new Date(value).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
    ...(time ? { hour: '2-digit', minute: '2-digit', timeZoneName: 'short' } : { year: 'numeric' }),
  })
}
