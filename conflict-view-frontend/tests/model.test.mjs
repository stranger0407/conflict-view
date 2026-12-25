import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { catalogSchema, snapshotSchema, filterCases, initialFilters, reportsFor } from '../src/model.ts'

const catalog = catalogSchema.parse(
  JSON.parse(
    readFileSync(
      new URL('../../conflict-view-backend/src/main/resources/catalog.json', import.meta.url),
      'utf8',
    ),
  ),
)
const example = {
  title: 'Regional coverage',
  publishedAt: '2026-06-09T09:00:00Z',
  source: 'Publisher',
  url: 'https://example.org/report',
  caseIds: ['ukraine', 'sudan'],
}

test('catalog is valid and case IDs are unique', () => {
  assert.equal(new Set(catalog.cases.map((c) => c.id)).size, 24)
})
test('all filters compose, including saved entries and multi-word searches', () => {
  const filters = { query: ' UKRAINE Europe ', savedOnly: true, level: 'CRITICAL', region: 'Europe' }
  assert.deepEqual(
    filterCases(catalog.cases, filters, ['ukraine']).map((c) => c.id),
    ['ukraine'],
  )
  assert.deepEqual(filterCases(catalog.cases, filters, []), [])
  assert.deepEqual(filterCases(catalog.cases, { ...filters, region: 'Africa' }, ['ukraine']), [])
})
test('severity sorting leaves source order unchanged', () => {
  const cases = [...catalog.cases].reverse()
  const first = cases[0]
  assert.equal(filterCases(cases, initialFilters, [])[0].severity, 'CRITICAL')
  assert.equal(first, cases[0])
})
test('multi-case reports only count once', () => {
  assert.equal(reportsFor([example], catalog.cases).length, 1)
  assert.equal(reportsFor([example], []).length, 0)
})
test('runtime validation rejects unsafe report links', () => {
  const snapshot = {
    catalog,
    checkedAt: null,
    lastSuccess: null,
    feedsOnline: 0,
    feedsTotal: 8,
    reports: [example],
  }
  assert.ok(snapshotSchema.safeParse(snapshot).success)
  assert.ok(
    !snapshotSchema.safeParse({ ...snapshot, reports: [{ ...example, url: 'javascript:foo()' }] })
      .success,
  )
})
