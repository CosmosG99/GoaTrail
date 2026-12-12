import { Moon, Sun } from 'lucide-react'
import { useUIStore } from '@/store/ui'

export default function ThemeButton() {
  const isDark = useUIStore((state) => state.isDark)
  const toggleTheme = useUIStore((state) => state.toggleTheme)
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode'
  return <button type="button" className="btn-secondary header-icon justify-center !p-0" onClick={toggleTheme} aria-label={label} title={label}>
    {isDark ? <Sun size={17} /> : <Moon size={17} />}
  </button>
}
