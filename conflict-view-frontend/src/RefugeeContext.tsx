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
      refugees: z.number().int().nonnegative(),
    }),
  ),
})

const names = new Intl.DisplayNames(['en'], { type: 'region' })
const counts = new Intl.NumberFormat('en-US')

export function RefugeeContext({ countries }: { countries: string[] }) {
  const [data, setData] = useState<z.infer<typeof schema> | null>()
  useEffect(() => {
    const controller = new AbortController()
    const timeout = window.setTimeout(() => controller.abort(), 12000)
    let active = true
    async function load() {
      try {
        const response = await fetch('/api/v1/refugees', { signal: controller.signal })
        if (!response.ok) throw Error('Annual data unavailable')
        const snapshot = schema.parse(await response.json())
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
  }, [])

  return (
    <section className="refugees" aria-label="Refugees by origin">
      <h3>Refugees by origin</h3>
      {data?.lastSuccess ? (
        <>
          <p className="note">
            Annual totals under UNHCR’s mandate, across all causes. These figures cover the entire
            country or territory.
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
                      {counts.format(latest.refugees)} <small>in {latest.year}</small>
                    </strong>
                    {prior && (
                      <small>
                        {counts.format(prior.refugees)} in {prior.year}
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
          href="https://data.worldbank.org/indicator/SM.POP.RHCR.EO"
          target="_blank"
          rel="noopener noreferrer"
        >
          UNHCR via World Bank
        </a>
        <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer">
          CC BY 4.0
        </a>
      </div>
    </section>
  )
}
