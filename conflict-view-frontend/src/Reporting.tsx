import { Indicators } from './Indicators'
import { useState } from 'react'
import { ArrowUpRight, ChevronDown } from 'lucide-react'
import { date, label, levels, reportsFor, type Conflict, type Report } from './model'

export function Reports({ reports, limit = 8 }: { reports: Report[]; limit?: number }) {
  const [count, setCount] = useState(limit)
  if (!reports.length) return <p className="empty">No matching headlines in this snapshot.</p>
  return (
    <div className="reports">
      {reports.slice(0, count).map((report) => (
        <a key={report.url} href={report.url} target="_blank" rel="noopener noreferrer">
          <div>
            <small>
              {report.source}
              <time dateTime={report.publishedAt}>{date(report.publishedAt, true)}</time>
            </small>
            <strong>{report.title}</strong>
          </div>
          <ArrowUpRight size={17} />
        </a>
      ))}
      {reports.length > count && (
        <button className="more" onClick={() => setCount(count + limit)}>
          More reports ({reports.length - count}) <ChevronDown size={16} />
        </button>
      )}
    </div>
  )
}

function Bars({ title, rows }: { title: string; rows: [string, number][] }) {
  const max = Math.max(1, ...rows.map(([, n]) => n))
  return (
    <div className="panel bars">
      <h3>{title}</h3>
      {!rows.length && <p className="empty">No data for this selection.</p>}
      {rows.map(([key, n]) => (
        <div className="bar" key={key}>
          <div className="row">
            <span>{key}</span>
            <b>{n}</b>
          </div>
          <div className="track">
            <div style={{ width: (n / max) * 100 + '%' }} />
          </div>
        </div>
      ))}
    </div>
  )
}

function counts(values: string[]) {
  const totals = new Map<string, number>()
  for (const value of values) totals.set(value, (totals.get(value) ?? 0) + 1)
  return Array.from(totals).sort((a, b) => b[1] - a[1])
}

export function Analytics({ cases, reports }: { cases: Conflict[]; reports: Report[] }) {
  return (
    <section className="analytics">
      <Indicators countries={cases.flatMap((item) => item.countries)} />
      <Bars title="Cases by region" rows={counts(cases.map((c) => c.region))} />
      <Bars
        title="Reference severity"
        rows={levels.map((level) => [label(level), cases.filter((c) => c.severity === level).length])}
      />
      <Bars title="Reports by publisher" rows={counts(reports.map((r) => r.source))} />
      <Bars
        title="Most reported cases"
        rows={cases
          .map((c): [string, number] => [c.name, reportsFor(reports, [c]).length])
          .filter(([, n]) => n > 0)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6)}
      />
      <p className="note">
        A report can mention more than one case. Publication volume measures news coverage, not conflict
        severity.
      </p>
    </section>
  )
}
