import { useRef, useState, type PointerEvent } from 'react'
import { geoEquirectangular, geoGraticule10, geoPath } from 'd3-geo'
import { feature } from 'topojson-client'
import type { Topology } from 'topojson-specification'
import geography from 'world-atlas/countries-110m.json'
import { LocateFixed, Minus, Plus } from 'lucide-react'
import { label, levels, type Conflict } from './model'

const width = 1000
const height = 466
const project = geoEquirectangular()
  .translate([width / 2, height / 2])
  .center([0, 10])
  .scale(157)
const path = geoPath(project)
const topology = geography as unknown as Topology
const land = path(feature(topology, topology.objects.countries))
const grid = path(geoGraticule10())
export function Locator({ item }: { item: Conflict }) {
  const [x, y] = project([item.lng, item.lat])!
  return (
    <svg
      aria-hidden="true"
      className="locator"
      viewBox={[x - 105, y - 60, 210, 120].join(' ')}
      preserveAspectRatio="xMidYMid slice"
    >
      <path d={grid ?? ''} stroke="#355468" strokeWidth=".25" fill="none" />
      <path d={land ?? ''} stroke="#608292" strokeWidth=".28" fill="#234456" />
      <circle cx={x} cy={y} r="14" stroke="#64e6cd" strokeWidth=".5" fill="#42ebcc25" />
      <circle cx={x} cy={y} r="7" fill="#42ebcc45" />
      <circle cx={x} cy={y} r="3.3" fill="#69fbe2" stroke="#102a38" strokeWidth="1" />
    </svg>
  )
}

const regions = [
  ['NORTH AMERICA', -104, 48],
  ['SOUTH AMERICA', -57, -14],
  ['EUROPE', 8, 53],
  ['AFRICA', 16, -4],
  ['ASIA', 95, 51],
  ['OCEANIA', 136, -25],
] as const
const origin = { x: 0, y: 0, scale: 1 }
type View = typeof origin

function clamp(value: number, limit: number) {
  return Math.max(-limit, Math.min(limit, value))
}

function constrain({ x, y, scale }: View): View {
  return { scale, x: clamp(x, (width * (scale - 1)) / 2), y: clamp(y, (height * (scale - 1)) / 2) }
}

interface Props {
  cases: Conflict[]
  focus: string | undefined
  onFocus: (id?: string) => void
  onSelect: (item: Conflict) => void
}

export function WorldMap({ cases, focus, onFocus, onSelect }: Props) {
  const [view, setView] = useState(origin)
  const drag = useRef<{ x: number; y: number; view: View } | null>(null)
  const { scale, x, y } = view

  function zoom(factor: number) {
    const next = Math.min(16, Math.max(1, scale * factor))
    setView(constrain({ x: (x * next) / scale, y: (y * next) / scale, scale: next }))
  }

  function move(event: PointerEvent<SVGSVGElement>) {
    const start = drag.current
    const matrix = event.currentTarget.getScreenCTM()
    if (!start || !matrix) return
    setView(
      constrain({
        scale,
        x: start.view.x + (event.clientX - start.x) / matrix.a,
        y: start.view.y + (event.clientY - start.y) / matrix.d,
      }),
    )
  }

  const active = cases.find((c) => c.id === focus)
  const transform = `translate(${width / 2 + x},${height / 2 + y}) scale(${scale}) translate(${-width / 2},${-height / 2})`

  return (
    <div className="map">
      <div className="viewport">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          aria-label="World map of reference locations"
          className={scale > 1 ? 'zoomed' : ''}
          onPointerDown={(e) => {
            if (scale === 1 || e.button !== 0 || (e.target as Element).closest('[role="button"]')) return
            e.currentTarget.setPointerCapture(e.pointerId)
            drag.current = { x: e.clientX, y: e.clientY, view }
          }}
          onPointerMove={move}
          onLostPointerCapture={() => {
            drag.current = null
          }}
        >
          <defs>
            <linearGradient id="continent" x2=".2" y2="1">
              <stop stopColor="#304c60" />
              <stop offset="1" stopColor="#1c3347" />
            </linearGradient>
          </defs>
          <g transform={transform}>
            <path className="gridlines" d={grid ?? ''} />
            <path className="land" d={land ?? ''} />
            {scale < 3 &&
              regions.map(([text, lng, lat]) => {
                const [cx, cy] = project([lng, lat])!
                return (
                  <text className="continent" key={text} x={cx} y={cy} fontSize={12 / scale}>
                    {text}
                  </text>
                )
              })}
          </g>
          {cases
            .slice()
            .reverse()
            .map((c) => {
              const [cx, cy] = project([c.lng, c.lat])!
              const left = (cx - width / 2) * scale + width / 2 + x
              const top = (cy - height / 2) * scale + height / 2 + y
              if (left < 0 || left > width || top < 0 || top > height) return null
              return (
                <g
                  key={c.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`Open ${c.name}`}
                  className={`pin ${c.severity} ${focus === c.id ? 'focused' : ''}`}
                  transform={`translate(${left},${top})`}
                  onFocus={() => onFocus(c.id)}
                  onBlur={() => onFocus()}
                  onMouseEnter={() => onFocus(c.id)}
                  onMouseLeave={() => onFocus()}
                  onClick={() => onSelect(c)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      onSelect(c)
                    }
                  }}
                >
                  <circle r="15" opacity=".13" />
                  <circle r="10" opacity=".26" />
                  <circle r="5.5" className="core" />
                </g>
              )
            })}
        </svg>
      </div>
      <div className="zoom">
        <button title="Zoom in" disabled={scale === 16} onClick={() => zoom(2)}>
          <Plus />
        </button>
        <button title="Zoom out" disabled={scale === 1} onClick={() => zoom(0.5)}>
          <Minus />
        </button>
        <button title="Reset map" onClick={() => setView(origin)}>
          <LocateFixed />
        </button>
      </div>
      {active && (
        <span className="map-label">
          <i className={active.severity} />
          {active.name}
        </span>
      )}
      {!cases.length && <span className="map-label">No locations match</span>}
      <div className="legend">
        {levels.map((level) => (
          <span key={level}>
            <i className={level} />
            {label(level)}
          </span>
        ))}
      </div>
    </div>
  )
}
