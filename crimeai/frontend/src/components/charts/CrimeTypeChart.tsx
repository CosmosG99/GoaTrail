import { useReducedMotion } from 'motion/react'
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts'
import { crimeMapCategory } from '@/lib/palette'
import { useThemeColors } from '@/lib/theme'
import { formatNumber } from '@/utils'

interface CrimeTypeChartProps {
  data: Record<string, number>
}

export default function CrimeTypeChart({ data }: CrimeTypeChartProps) {
  const theme = useThemeColors()
  const reduceMotion = useReducedMotion()
  const categories = new Map<string, { name: string; value: number; color: string }>()

  for (const [type, count] of Object.entries(data)) {
    if (count <= 0) continue
    const { label, color } = crimeMapCategory(type)
    const value = (categories.get(label)?.value ?? 0) + count
    categories.set(label, { name: label, value, color })
  }

  const chartData = [...categories.values()].sort((a, b) => b.value - a.value).slice(0, 8)
  if (!chartData.length) {
    return <p className="grid h-44 place-items-center text-xs text-text-muted">No crime-type data</p>
  }

  return (
    <>
      <div className="mx-auto h-52 w-full max-w-72">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie data={chartData} innerRadius="55%" outerRadius="94%" paddingAngle={2}
              dataKey="value" stroke={theme.surface} strokeWidth={1.5}
              isAnimationActive={!reduceMotion} animationDuration={650}>
              {chartData.map(({ name, color }) => <Cell key={name} fill={color} />)}
            </Pie>
            <Tooltip contentStyle={theme.tooltip} itemStyle={{ color: theme.text }} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul aria-label="Crime type categories"
        className="mt-4 grid grid-cols-[repeat(auto-fit,minmax(min(100%,11.5rem),1fr))] gap-x-4 gap-y-2 border-t border-border-subtle pt-4">
        {chartData.map(({ name, color, value }) => (
          <li key={name} className="grid grid-cols-[0.625rem_minmax(0,1fr)_auto] items-start gap-2 text-xs">
            <span aria-hidden="true" className="mt-0.5 h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
            <span className="text-text-primary">{name}</span>
            <span className="tabular-nums text-text-secondary">{formatNumber(value)}</span>
          </li>
        ))}
      </ul>
    </>
  )
}
