import { useEffect, useRef, useState, type ReactNode } from 'react'
import {
  ArrowUpRight,
  Bookmark,
  Check,
  Link2,
  X,
  Users,
  History,
  BookOpen,
  HeartPulse,
} from 'lucide-react'
import { date, label, type Conflict } from './model'
import { Indicators } from './Indicators'
import { RefugeeContext } from './RefugeeContext'
import { Locator } from './WorldMap'

const sections = ['Overview', 'Parties', 'Timeline', 'Data', 'News', 'Sources']
const regionNames = new Intl.DisplayNames(['en'], { type: 'region' })

export function useGuide(cases: Conflict[]) {
  const [hash, setHash] = useState(window.location.hash)
  useEffect(() => {
    const sync = () => setHash(window.location.hash)
    window.addEventListener('hashchange', sync)
    return () => window.removeEventListener('hashchange', sync)
  }, [])
  const selected = cases.find((c) => hash === '#/conflict/' + c.id)
  function select(item?: Conflict) {
    if (item) {
      const path = '#/conflict/' + item.id
      history.pushState({ fromIndex: true }, '', path)
      setHash(path)
    } else if (history.state?.fromIndex) {
      history.back()
    } else {
      history.replaceState(null, '', location.pathname + location.search)
      setHash('')
    }
  }
  return { selected, select }
}

interface Props {
  item: Conflict
  saved: boolean
  toggle: () => void
  close: () => void
  asOf: string
  count: number
  children: ReactNode
}

export function Guide({ item, saved, toggle, close, asOf, count, children }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [copy, setCopy] = useState<'idle' | 'done' | 'manual'>('idle')
  const [active, setActive] = useState('Overview')
  const { guide } = item
  useEffect(() => {
    const panel = dialog.current!
    const title = document.title
    document.title = item.name + ' · ConflictView'
    panel.showModal()
    panel.scrollTop = 0
    return () => {
      panel.close()
      document.title = title
    }
  }, [item.name])

  async function share() {
    try {
      await navigator.clipboard.writeText(location.href)
      setCopy('done')
    } catch {
      setCopy('manual')
    }
  }
  function jump(name: string) {
    const section = dialog.current?.querySelector<HTMLElement>('[data-part="' + name + '"]')
    section?.focus({ preventScroll: true })
    section?.scrollIntoView({ block: 'start' })
    setActive(name)
  }
  function track() {
    const panel = dialog.current!
    const top = panel.getBoundingClientRect().top + 110
    const current = Array.from(panel.querySelectorAll<HTMLElement>('[data-part]'))
      .filter((section) => section.getBoundingClientRect().top <= top)
      .at(-1)
    setActive(
      panel.scrollHeight - panel.scrollTop - panel.clientHeight < 2
        ? 'Sources'
        : (current?.dataset.part ?? 'Overview'),
    )
  }

  return (
    <dialog
      className="guide"
      ref={dialog}
      aria-labelledby="case-title"
      onScroll={track}
      onClose={(e) => {
        if (!e.currentTarget.open) close()
      }}
      onClick={(e) => {
        if (e.target === dialog.current) dialog.current.close()
      }}
    >
      <article className="detail">
        <div className="guide-tools">
          <div className="guide-links" role="navigation" aria-label="Guide sections">
            {sections.map((name) => (
              <button
                key={name}
                aria-current={active === name ? 'location' : undefined}
                onClick={() => jump(name)}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="guide-actions">
            <button
              className="icon"
              onClick={toggle}
              aria-pressed={saved}
              aria-label={saved ? 'Saved' : 'Save case'}
              title={saved ? 'Remove saved case' : 'Save case'}
            >
              <Bookmark size={16} fill={saved ? 'currentColor' : 'none'} />
            </button>
            <button className="icon" title="Copy link" aria-label="Copy guide link" onClick={share}>
              {copy === 'done' ? <Check size={17} /> : <Link2 size={17} />}
            </button>
            <button className="icon" aria-label="Close case" onClick={() => dialog.current?.close()}>
              <X size={19} />
            </button>
          </div>
        </div>
        {copy === 'manual' && (
          <input
            className="manual-url"
            readOnly
            aria-label="Guide URL"
            value={location.href}
            onFocus={(e) => e.target.select()}
          />
        )}
        <section data-part="Overview" tabIndex={-1} className="guide-intro">
          <Locator item={item} />
          <div className="guide-lead">
            <span className="kicker">
              {item.region} · {guide.timeline.length} turning points
            </span>
            <h2 id="case-title">{item.name}</h2>
            <p>{item.summary}</p>
            <div className="guide-meta">
              <span className="tier">
                <i className={item.severity} />
                {label(item.severity)} · catalog rating
              </span>
              <span>{date(asOf)}</span>
            </div>
          </div>
        </section>
        <div className="guide-content">
          <p className="guide-place">
            {item.countries.map((code) => regionNames.of(code)).join('  /  ')}
          </p>
          <div className="guide-columns">
            <div className="story">
              <h3>
                <BookOpen />
                How it started
              </h3>
              <p>{guide.origins}</p>
              <h3>
                <HeartPulse />
                What it means for people
              </h3>
              <p>{guide.impact}</p>
            </div>
            <section className="actors" data-part="Parties" tabIndex={-1}>
              <h3>
                <Users />
                Who’s involved
              </h3>
              {guide.parties.map((entry) => (
                <div key={entry.title}>
                  <strong>{entry.title}</strong>
                  <p>{entry.body}</p>
                </div>
              ))}
            </section>
          </div>
          <section data-part="Timeline" tabIndex={-1} className="milestones">
            <h3>
              <History />
              Key turning points
            </h3>
            <ol>
              {guide.timeline.map((entry) => (
                <li key={entry.title}>
                  <strong>{entry.title}</strong>
                  <p>{entry.body}</p>
                </li>
              ))}
            </ol>
            <p className="note">
              Selected historical events. See{' '}
              <button onClick={() => jump('Sources')}>research sources</button> for background and{' '}
              <button onClick={() => jump('News')}>news</button> for recent reporting.
            </p>
          </section>
          <section data-part="Data" tabIndex={-1} className="case-data">
            <h3>Country data</h3>
            <p className="note">
              Annual figures cover whole populations. They cannot isolate the impact of this case. Each
              source reports on its own schedule.
            </p>
            <Indicators countries={item.countries} />
            <div className="displacement-grid">
              <RefugeeContext countries={item.countries} />
              <RefugeeContext countries={item.countries} internal />
            </div>
          </section>
          <section data-part="News" tabIndex={-1} className="case-news">
            <h3>
              Related coverage <span>{count}</span>
            </h3>
            <p className="note">
              Headlines from the last seven days, matched by keyword. Check the original reporting for
              context.
            </p>
            {children}
          </section>
          <section data-part="Sources" tabIndex={-1} className="case-sources">
            <h3>Research &amp; further reading</h3>
            <p className="note">
              The background and timeline are editorial summaries. They update separately from live
              headlines and annual data. Each data panel links to its own provider.
            </p>
            {guide.sources.map((source) => (
              <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer">
                {source.label}
                <ArrowUpRight size={16} />
              </a>
            ))}
          </section>
        </div>
      </article>
    </dialog>
  )
}
