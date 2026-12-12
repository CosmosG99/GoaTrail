import { useState } from 'react'
import { useUIStore } from '@/store/ui'
import type { TemporalMatrix } from '@/types'

const SHIFT_BREAKS = [6, 12, 18]
const LIGHT_COLORS = ['#dbeafe', '#afccf4', '#77a5e8', '#447ccb', '#214e9f']
const DARK_COLORS = ['#314665', '#426593', '#5d86ce', '#8ab3f6', '#b6dcff']

function cellColor(value: number, max: number, colors: string[]): string {
  if (!value || !max) return 'rgb(var(--text-primary) / 0.06)'
  const bin = Math.min(colors.length - 1, Math.floor(Math.sqrt(value / max) * colors.length))
  return colors[bin]
}

/** Weekday x hour grid in local time, with police-shift boundaries marked, so peak patrol windows read at a glance. */
export default function TemporalHeatGrid({ data }: { data: TemporalMatrix }) {
  const [hover, setHover] = useState<{ d: number; h: number } | null>(null)
  const colors = useUIStore((state) => state.isDark) ? DARK_COLORS : LIGHT_COLORS
  const value = hover ? data.matrix[hover.d][hover.h] : null

  return (
    <div className="space-y-2">
      <div className="overflow-x-auto px-0.5 pb-2 pt-0.5">
      <div className="grid min-w-[28rem] gap-[3px]" style={{ gridTemplateColumns: '32px repeat(24, minmax(0, 1fr))' }}>
        <span />
        {Array.from({ length: 24 }, (_, h) => (
          <span key={h} className="text-center text-2xs tabular-nums text-text-muted">
            {h % 3 === 0 ? String(h).padStart(2, '0') : ''}
          </span>
        ))}
        {data.matrix.map((row, d) => (
          <div key={d} className="contents">
            <span className="self-center text-2xs text-text-secondary">{data.days[d]}</span>
            {row.map((n, h) => {
              const isPeak = d === data.peak.day && h === data.peak.hour
              return (
                <button
                  key={h}
                  type="button"
                  aria-label={`${data.days[d]} ${String(h).padStart(2, '0')}:00, ${n} incidents`}
                  onMouseEnter={() => setHover({ d, h })}
                  onMouseLeave={() => setHover(null)}
                  onFocus={() => setHover({ d, h })}
                  onBlur={() => setHover(null)}
                  className="aspect-square rounded-[3px] outline-none hover:z-10 focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-text-primary motion-safe:transition-transform motion-safe:hover:scale-110"
                  style={{
                    background: cellColor(n, data.max, colors),
                    boxShadow: isPeak ? '0 0 0 1px rgb(var(--bg-secondary)), 0 0 0 2px rgb(var(--text-primary))' : undefined,
                    marginLeft: SHIFT_BREAKS.includes(h) ? 3 : undefined,
                  }}
                />
              )
            })}
          </div>
        ))}
      </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2 text-2xs text-text-secondary">
        <span className="tabular-nums">
          {hover && value !== null
            ? `${data.days[hover.d]} ${String(hover.h).padStart(2, '0')}:00–${String((hover.h + 1) % 24).padStart(2, '0')}:00 · ${value} incidents`
            : `Peak: ${data.days[data.peak.day]} ${String(data.peak.hour).padStart(2, '0')}:00 (${data.peak.count})`}
        </span>
        <span className="flex items-center gap-1.5">
          Fewer
          {colors.map((color) => (
            <span key={color} aria-hidden="true" className="h-2.5 w-2.5 rounded-[2px]" style={{ background: color }} />
          ))}
          More · {data.timezone}
        </span>
      </div>
    </div>
  )
}
