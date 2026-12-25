import { useEffect, useState } from 'react'
import { z } from 'zod'
import { date } from './model'

const schema = z.object({
  checkedAt: z.iso.datetime().nullable(),
  lastSuccess: z.iso.datetime().nullable(),
  observations: z.array(
    z.object({
      country: z.string().regex(/^[A-Z]{2}$/),
      year: z.number().int().min(1000).max(2999),
      refugees: z.number().int().nonnegative().optional(),
      count: z.number().int().nonnegative().optional(),
    }),
  ),
})

const names = new Intl.DisplayNames(['en'], { type: 'region' })
const counts = new Intl.NumberFormat('en-US')

export function RefugeeContext({
  countries,
  internal = false,
}: {
  countries: string[]
  internal?: boolean
}) {
  const title = internal ? 'Internally displaced people' : 'Refugees by origin'
  const field = internal ? 'count' : 'refugees'
  const [data, setData] = useState<z.infer<typeof schema> | null>()
  useEffect(() => {
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 12000)
    let active = true
    async function load() {
      try {
        const response = await fetch(internal ? '/api/v1/displacement' : '/api/v1/refugees', {
          signal: controller.signal,
        })
        if (!response.ok) throw Error('Annual data unavailable')
        const snapshot = schema.parse(await response.json())
        if (snapshot.observations.some((row) => row[field] === undefined)) throw Error('Missing count')
        if (active) setData(snapshot)
      } catch {
        if (active) setData(null)
      } finally {
        window.clearTimeout(timeout)
      }
    }
    void load()
    return () => {
      active = false
      window.clearTimeout(timeout)
      controller.abort()
    }
  }, [internal, field])

  return (
    <section className="refugees" aria-label={title}>
      <h3>{title}</h3>
      {data?.lastSuccess ? (
        <>
          <p className="note">
            {internal
              ? 'People forced from home who remain inside their country or territory.'
              : 'People outside their country or territory of origin under UNHCR’s refugee mandate. Separate mandates, including UNRWA, are excluded.'}
          </p>
          {countries.map((code) => {
            const [latest, prior] = data.observations
              .filter((row) => row.country === code)
              .sort((a, b) => b.year - a.year)
            return (
              <div key={code} className="origin">
                <strong>{names.of(code)}</strong>
                {latest ? (
                  <div>
                    <strong>
                      {counts.format(latest[field]!)} <small>in {latest.year}</small>
                    </strong>
                    {prior && (
                      <small>
                        {counts.format(prior[field]!)} in {prior.year}
                      </small>
                    )}
                  </div>
                ) : (
                  <small>No data available</small>
                )}
              </div>
            )
          })}
          {data.lastSuccess !== data.checkedAt && (
            <p className="note">Refresh failed. Showing data retrieved {date(data.lastSuccess)}.</p>
          )}
        </>
      ) : (
        <p role="status" className="note">
          {data === undefined ? 'Checking annual figures…' : 'Annual figures unavailable.'}
        </p>
      )}
      <div className="credit">
        <a
          href={'https://data.worldbank.org/indicator/' + (internal ? 'SM.POP.IDPC' : 'SM.POP.RHCR.EO')}
          target="_blank"
          rel="noopener noreferrer"
        >
          {internal ? 'UNHCR & IDMC' : 'UNHCR'} via World Bank
        </a>
        <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">
          CC BY 4.0
        </a>
      </div>
    </section>
  )
}
