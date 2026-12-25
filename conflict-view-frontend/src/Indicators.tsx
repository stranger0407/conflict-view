import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown } from 'lucide-react'
import { z } from 'zod'
import { date } from './model'

const metrics = ['MORTALITY', 'GDP', 'INFLATION'] as const
type Metric = (typeof metrics)[number]
const titles = { MORTALITY: 'Deaths / 100k', GDP: 'Real GDP growth', INFLATION: 'CPI inflation' }
const series = z.object({
  checkedAt: z.iso.datetime().nullable(),
  lastSuccess: z.iso.datetime().nullable(),
  observations: z.array(
    z.object({
      country: z.string().regex(/^[A-Z]{2}$/),
      year: z.number().int().min(1900).max(2099),
      metric: z.enum(metrics),
      value: z.number().finite(),
    }),
  ),
})
const schema = z.object({ mortality: series, economy: series })
type Data = z.infer<typeof schema>
const names = new Intl.DisplayNames(['en'], { type: 'region' })

function useIndicators() {
  const [data, setData] = useState<Data | null>()
  useEffect(() => {
    const controller = new AbortController()
    let timer: number | undefined
    async function load(attempt: number) {
      try {
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(12000)])
        const res = await fetch('/api/v1/indicators', { signal })
        if (!res.ok) throw Error('Unavailable')
        const next = schema.parse(await res.json())
        if (controller.signal.aborted) return
        setData(next)
        if (attempt < 3 && (!next.mortality.checkedAt || !next.economy.checkedAt)) {
          timer = window.setTimeout(() => void load(attempt + 1), 5000)
        }
      } catch {
        if (!controller.signal.aborted) setData((previous) => previous ?? null)
      }
    }
    void load(0)
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [])
  return data
}

function format(metric: Metric, value: number | undefined) {
  if (value === undefined) return '—'
  const abs = Math.abs(value)
  const shown =
    abs > 0 && abs < 0.01
      ? value > 0
        ? '<0.01'
        : '>−0.01'
      : value.toLocaleString('en-US', { maximumFractionDigits: abs < 1 ? 2 : 1 })
  return metric === 'MORTALITY' ? shown : shown + '%'
}

function sourceNote(label: string, source: Data['mortality']) {
  if (!source.lastSuccess) return label + ' unavailable.'
  if (source.checkedAt !== source.lastSuccess)
    return label + ' refresh failed. Using data from ' + date(source.lastSuccess) + '.'
  return ''
}

export function Indicators({ countries }: { countries: string[] }) {
  const data = useIndicators()
  const [selected, setSelected] = useState<number>()
  const [sort, setSort] = useState<{ key: Metric; desc: boolean }>({ key: 'MORTALITY', desc: true })
  const [expanded, setExpanded] = useState(false)
  if (!countries.length) return null
  const points = [...(data?.mortality.observations ?? []), ...(data?.economy.observations ?? [])]
  const years = Array.from(new Set(points.map((p) => p.year)))
    .sort((a, b) => b - a)
    .slice(0, 5)
  const year = selected && years.includes(selected) ? selected : years[0]
  const values = new Map<string, Partial<Record<Metric, number>>>()
  for (const p of points) {
    if (p.year === year) values.set(p.country, { ...values.get(p.country), [p.metric]: p.value })
  }
  const rows = Array.from(new Set(countries), (code) => ({
    code,
    name: names.of(code) ?? code,
    stats: values.get(code) ?? ({} as Partial<Record<Metric, number>>),
  }))
  rows.sort((a, b) => {
    const x = a.stats[sort.key],
      y = b.stats[sort.key]
    if (x === y) return a.name.localeCompare(b.name)
    if (x === undefined) return 1
    if (y === undefined) return -1
    return sort.desc ? y - x : x - y
  })
  const max = Math.max(...rows.map((row) => row.stats.MORTALITY ?? 0))
  const note = data
    ? [sourceNote('UCDP', data.mortality), sourceNote('World Bank', data.economy)]
        .filter(Boolean)
        .join(' ')
    : ''
  const title = 'Conflict & economy'
  return (
    <section className="panel indicators" aria-label={title}>
      <div className="row study-head">
        <h3>{title}</h3>
        {years.length > 0 && (
          <label className="control">
            <select
              aria-label="Indicator year"
              value={year}
              onChange={(e) => setSelected(Number(e.target.value))}
            >
              {years.map((y) => (
                <option key={y}>{y}</option>
              ))}
            </select>
            <ChevronDown size={14} />
          </label>
        )}
      </div>
      {!years.length ? (
        <p className="note" role="status">
          {data === undefined ? 'Loading country data…' : 'Country indicators unavailable.'}
        </p>
      ) : (
        <>
          <p className="note">
            Estimated conflict deaths per 100,000 residents, real GDP growth and consumer price
            inflation. Figures cover each country or territory across all conflicts.
          </p>
          {note && (
            <p className="note" role="status">
              {note}
            </p>
          )}
          <table aria-label={'Country indicators for ' + year}>
            <thead>
              <tr>
                <th scope="col">Location</th>
                {metrics.map((key) => {
                  const active = sort.key === key
                  const Icon = active ? (sort.desc ? ArrowDown : ArrowUp) : ArrowUpDown
                  return (
                    <th
                      key={key}
                      scope="col"
                      aria-sort={active ? (sort.desc ? 'descending' : 'ascending') : 'none'}
                    >
                      <button onClick={() => setSort({ key, desc: active ? !sort.desc : true })}>
                        {titles[key]} <Icon size={13} />
                      </button>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, expanded ? rows.length : 6).map((row) => (
                <tr key={row.code}>
                  <th scope="row">{row.name}</th>
                  {metrics.map((m) => (
                    <td key={m} data-label={titles[m]}>
                      {m === 'MORTALITY' && max > 0 && row.stats.MORTALITY !== undefined && (
                        <span className="meter" aria-hidden="true">
                          <i style={{ width: (100 * row.stats.MORTALITY) / max + '%' }} />
                        </span>
                      )}
                      <span>{format(m, row.stats[m])}</span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {rows.length > 6 && (
            <button className="more" onClick={() => setExpanded(!expanded)}>
              {expanded ? 'Show fewer' : 'Show all ' + rows.length + ' locations'}{' '}
              <ChevronDown size={14} />
            </button>
          )}
          <p className="note">— means no observation for {year}. Economic changes have many causes.</p>
        </>
      )}
      <div className="credit">
        <a
          href="https://ourworldindata.org/grapher/death-rate-in-armed-conflicts"
          target="_blank"
          rel="noopener noreferrer"
        >
          UCDP via Our World in Data
        </a>
        <a
          href="https://data.worldbank.org/indicator/NY.GDP.MKTP.KD.ZG"
          target="_blank"
          rel="noopener noreferrer"
        >
          World Bank GDP
        </a>
        <a
          href="https://data.worldbank.org/indicator/FP.CPI.TOTL.ZG"
          target="_blank"
          rel="noopener noreferrer"
        >
          IMF via World Bank
        </a>
      </div>
    </section>
  )
}
