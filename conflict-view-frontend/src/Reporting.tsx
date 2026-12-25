import { Indicators } from './Indicators'
import { RefugeeContext } from './RefugeeContext'
import { useEffect, useRef, useState } from 'react'
import { ArrowUpRight, Bookmark, ChevronDown, X } from 'lucide-react'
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

export function Details({
  item,
  reports,
  saved,
  toggle,
  close,
  asOf,
}: {
  item: Conflict
  reports: Report[]
  saved: boolean
  toggle: () => void
  close: () => void
  asOf: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const panel = dialog.current!
    panel.showModal()
    return () => panel.close()
  }, [])
  return (
    <dialog
      ref={dialog}
      aria-labelledby="case-title"
      onClose={(e) => {
        if (!e.currentTarget.open) close()
      }}
      onClick={(e) => {
        if (e.target === dialog.current) dialog.current.close()
      }}
    >
      <div className="detail">
        <div className="row">
          <span className="kicker">
            {item.region} / {item.countries.join(' · ')}
          </span>
          <button className="icon" aria-label="Close case" onClick={() => dialog.current?.close()}>
            <X />
          </button>
        </div>
        <h2 id="case-title">{item.name}</h2>
        <div className="row">
          <span className="tier">
            <i className={item.severity} />
            {label(item.severity)} severity
          </span>
          <button className="control" onClick={toggle} aria-pressed={saved}>
            <Bookmark size={15} fill={saved ? 'currentColor' : 'none'} />
            {saved ? 'Saved' : 'Save case'}
          </button>
        </div>
        <dl>
          <div>
            <dt>Start date</dt>
            <dd>{date(item.start)}</dd>
          </div>
          <div>
            <dt>Classification</dt>
            <dd>{label(item.kind)}</dd>
          </div>
          <div>
            <dt>Reference status</dt>
            <dd>{label(item.status)}</dd>
          </div>
        </dl>
        <p>{item.summary}</p>
        <p className="note">
          Reference profile from {date(asOf)}. Locations are approximate. Status and severity are from
          the original catalog.
        </p>
        <Indicators countries={item.countries} />
        <RefugeeContext countries={item.countries} />
        <h3>
          Related coverage <span>{reports.length}</span>
        </h3>
        <Reports reports={reports} />
      </div>
    </dialog>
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
