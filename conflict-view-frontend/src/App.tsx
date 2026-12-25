import { Guide, useGuide } from './Guide'
import { useState } from 'react'
import {
  Activity,
  BarChart3,
  Bookmark,
  ChevronDown,
  ChevronRight,
  CircleAlert,
  Globe2,
  Layers,
  Map as MapIcon,
  Newspaper,
  Radio,
  RefreshCw,
  Search,
  SlidersHorizontal,
} from 'lucide-react'
import { date, filterCases, initialFilters, label, levels, reportsFor } from './model'
import { Analytics, Reports } from './Reporting'
import { WorldMap } from './WorldMap'
import { useMonitor } from './useMonitor'

const pages = [
  { name: 'Overview', icon: MapIcon },
  { name: 'Briefing', icon: Newspaper },
  { name: 'Analytics', icon: BarChart3 },
] as const

const savedKey = 'conflictview:saved'
function readSaved(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(savedKey) || '[]')
    return Array.isArray(value) ? value.filter((v) => typeof v === 'string') : []
  } catch {
    return []
  }
}

export default function App() {
  const { catalog, reports, data, failed, busy, refresh } = useMonitor()
  const [page, setPage] = useState<(typeof pages)[number]['name']>('Overview')
  const [filters, setFilters] = useState(initialFilters)
  const [saved, setSaved] = useState(readSaved)
  const { selected, select } = useGuide(catalog.cases)
  const caseReports = selected ? reportsFor(reports, [selected]) : []
  const [focus, setFocus] = useState<string>()
  const [source, setSource] = useState('')
  const regions = [...new Set(catalog.cases.map((c) => c.region))].sort()
  const cases = filterCases(catalog.cases, filters, saved)
  const related = reportsFor(reports, cases)
  const sources = [...new Set(reports.map((r) => r.source))].sort()
  const filtered = Object.values(filters).some(Boolean)
  const healthy = !failed && data && data.feedsOnline > 0 && data.feedsOnline === data.feedsTotal
  const status = failed
    ? 'Offline'
    : data?.feedsTotal === 0
      ? 'Reference mode'
      : !data?.checkedAt
        ? 'Connecting'
        : data.feedsOnline === 0
          ? 'Feeds unavailable'
          : data.feedsOnline + '/' + data.feedsTotal + ' feeds online'

  function toggle(id: string) {
    const next = saved.includes(id) ? saved.filter((v) => v !== id) : [...saved, id]
    setSaved(next)
    try {
      localStorage.setItem(savedKey, JSON.stringify(next))
    } catch {
      /* Keep session bookmarks. */
    }
  }
  const metrics = [
    { title: 'Tracked conflicts', value: cases.length, icon: Globe2, color: 'teal' },
    {
      title: 'Critical severity',
      value: cases.filter((c) => c.severity === 'CRITICAL').length,
      icon: CircleAlert,
      color: 'red',
    },
    {
      title: 'Regions covered',
      value: new Set(cases.map((c) => c.region)).size,
      icon: Layers,
      color: 'blue',
    },
    { title: 'Recent reports', value: related.length, icon: Newspaper, color: 'gold' },
  ]
  return (
    <>
      <header>
        <div className="wrap head">
          <a className="brand" href="./">
            <img width="35" height="35" src="/mark.svg" alt="" />
            Conflict<span>View</span>
          </a>
          <nav aria-label="Dashboard">
            {pages.map(({ name, icon: Icon }) => (
              <button
                key={name}
                onClick={() => setPage(name)}
                aria-current={name === page ? 'page' : undefined}
              >
                <Icon size={17} />
                {name}
              </button>
            ))}
          </nav>
          <div className="sync">
            <span role="status" className={healthy ? 'good' : ''}>
              <Radio size={16} />
              {status}
            </span>
            <button
              className="icon"
              disabled={busy}
              onClick={refresh}
              aria-label="Reload snapshot"
              title="Reload snapshot"
            >
              <RefreshCw className={busy ? 'spin' : ''} size={17} />
            </button>
          </div>
        </div>
      </header>
      <main className="wrap">
        <div className="row title">
          <div>
            <h1>
              {page === 'Overview'
                ? 'Global overview'
                : page === 'Briefing'
                  ? 'News briefing'
                  : 'Conflict analytics'}
            </h1>
            <p className="subtitle">
              {data?.lastSuccess
                ? 'News last synced · ' + date(data.lastSuccess, true)
                : 'Reference catalog · ' + date(catalog.asOf)}
            </p>
          </div>
          <div className="filters">
            {filtered && (
              <button className="clear" onClick={() => setFilters(initialFilters)}>
                Reset
              </button>
            )}
            <label className="control">
              <Globe2 size={15} />
              <select
                value={filters.region}
                aria-label="Region"
                onChange={(e) => setFilters({ ...filters, region: e.target.value })}
              >
                <option value="">All regions</option>
                {regions.map((r) => (
                  <option key={r}>{r}</option>
                ))}
              </select>
              <ChevronDown size={15} />
            </label>
            <label className="control">
              <SlidersHorizontal size={15} />
              <select
                value={filters.level}
                aria-label="Severity"
                onChange={(e) => setFilters({ ...filters, level: e.target.value })}
              >
                <option value="">All severities</option>
                {levels.map((l) => (
                  <option key={l} value={l}>
                    {label(l)}
                  </option>
                ))}
              </select>
              <ChevronDown size={15} />
            </label>
            <button
              className="control"
              aria-label="Show saved only"
              title="Show saved only"
              aria-pressed={filters.savedOnly}
              onClick={() => setFilters({ ...filters, savedOnly: !filters.savedOnly })}
            >
              <Bookmark size={16} fill={filters.savedOnly ? 'currentColor' : 'none'} />
              {saved.length || ''}
            </button>
          </div>
        </div>
        {(failed || (data?.checkedAt && !healthy)) && (
          <p className="warning">
            News refresh unavailable. Showing{' '}
            {data?.lastSuccess ? 'the last successful snapshot' : 'reference data only'}. Retrying
            automatically.
          </p>
        )}
        {page !== 'Overview' && (
          <label className="search">
            <Search size={16} />
            <input
              type="search"
              placeholder="Search places, parties or years"
              value={filters.query}
              onChange={(e) => setFilters({ ...filters, query: e.target.value })}
            />
          </label>
        )}
        <section aria-label="Selection statistics" className="metrics">
          {metrics.map(({ title, value, icon: Icon, color }) => (
            <div key={title} className={color}>
              <span className="badge">
                <Icon size={22} />
              </span>
              <div>
                <span>{title}</span>
                <strong>{value}</strong>
              </div>
            </div>
          ))}
        </section>
        {page === 'Overview' && (
          <section className="workspace">
            <div className="panel map-panel">
              <div className="row panel-heading">
                <h2>
                  <MapIcon />
                  Conflict map
                </h2>
                <span className="caption">Reference · {date(catalog.asOf)}</span>
              </div>
              <WorldMap cases={cases} focus={focus} onFocus={setFocus} onSelect={select} />
            </div>
            <div className="panel index">
              <div className="row panel-heading">
                <h2>
                  Conflict guides <span>{cases.length}</span>
                </h2>
                <span className="caption">By severity</span>
              </div>
              <label className="search">
                <Search size={16} />
                <input
                  aria-label="Search conflicts"
                  type="search"
                  placeholder="Search places, parties or years"
                  value={filters.query}
                  onChange={(e) => setFilters({ ...filters, query: e.target.value })}
                />
              </label>
              <div className="entries">
                {cases.map((c) => (
                  <button
                    key={c.id}
                    className={focus === c.id ? 'entry active' : 'entry'}
                    onMouseEnter={() => setFocus(c.id)}
                    onMouseLeave={() => setFocus(undefined)}
                    onFocus={() => setFocus(c.id)}
                    onBlur={() => setFocus(undefined)}
                    onClick={() => select(c)}
                  >
                    <i className={c.severity} />
                    <span>
                      <strong>{c.name}</strong>
                      <small>
                        {c.region} · {label(c.severity)}
                      </small>
                    </span>
                    {saved.includes(c.id) && <Bookmark size={14} className="good" fill="currentColor" />}
                    <ChevronRight size={16} />
                  </button>
                ))}
                {!cases.length && (
                  <p className="empty">
                    {filters.savedOnly ? 'No saved conflicts match.' : 'No conflicts match.'}
                    <button className="more" onClick={() => setFilters(initialFilters)}>
                      Clear filters
                    </button>
                  </p>
                )}
              </div>
            </div>
          </section>
        )}
        {page === 'Analytics' ? (
          <Analytics reports={related} cases={cases} />
        ) : (
          <section className="panel feed">
            <div className="row panel-heading">
              <h2>
                <Activity />
                {page === 'Overview' ? 'Latest reporting' : 'Report timeline'}
              </h2>
              {page === 'Overview' ? (
                <button className="clear" onClick={() => setPage('Briefing')}>
                  View briefing <ChevronRight size={16} />
                </button>
              ) : (
                <label className="control">
                  <select
                    value={source}
                    aria-label="Publisher"
                    onChange={(e) => setSource(e.target.value)}
                  >
                    <option value="">All publishers</option>
                    {sources.map((s) => (
                      <option key={s}>{s}</option>
                    ))}
                  </select>
                  <ChevronDown size={14} />
                </label>
              )}
            </div>
            <Reports
              key={page + source}
              reports={
                page === 'Briefing' && source ? related.filter((r) => r.source === source) : related
              }
              limit={page === 'Overview' ? 5 : 15}
            />
          </section>
        )}
        <footer>
          <details>
            <summary>Data sources & methodology</summary>
            <p>
              Map positions and severity ratings come from the ConflictView catalog dated{' '}
              {date(catalog.asOf)}. Guides are edited separately. Boundaries are illustrative. Map data
              from Natural Earth via World Atlas.
            </p>
            <p>
              Every 15 minutes the service checks public RSS feeds from BBC News, Al Jazeera, UN News and
              France 24. Reports are matched by headline keywords, deduplicated by URL and kept for up to
              seven days. Relevance is approximate. A match does not verify an event. Open the original
              story for context.
            </p>
            <p>
              Guides show annual refugee and internal displacement figures from UNHCR and IDMC via the
              World Bank. The service checks these once a day. Counts include all causes and cannot be
              attributed to a specific conflict.
            </p>
            <p>
              Analytics compares annual UCDP estimates by location with real GDP growth and consumer
              price inflation. The selected year applies to all three measures. These country indicators
              do not change the reference tiers on the map.
            </p>
          </details>
          <span>
            {data?.checkedAt && !failed
              ? data.feedsOnline + ' of ' + data.feedsTotal + ' feeds reachable'
              : 'Reference mode'}
          </span>
        </footer>
      </main>
      {selected && (
        <Guide
          key={selected.id}
          item={selected}
          asOf={catalog.asOf}
          count={caseReports.length}
          saved={saved.includes(selected.id)}
          toggle={() => toggle(selected.id)}
          close={() => select(undefined)}
        >
          <Reports reports={caseReports} />
        </Guide>
      )}
    </>
  )
}
