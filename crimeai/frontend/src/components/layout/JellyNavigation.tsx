import { useEffect, useRef } from 'react'
import type { LucideIcon } from 'lucide-react'
import JellyRadio from '@/components/glass/JellyRadio'
import { cn } from '@/utils'

interface JellyNavigationProps {
  links: { to: string; label: string; icon: LucideIcon }[]
  current: string
  className?: string
}

export default function JellyNavigation({ links, current, className }: JellyNavigationProps) {
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const area = scrollRef.current
    const active = area?.querySelector<HTMLElement>('[aria-current="page"]')
    if (!area || !active) return
    const bounds = area.getBoundingClientRect()
    const chip = active.getBoundingClientRect()
    if (chip.left < bounds.left || chip.right > bounds.right) {
      area.scrollLeft += chip.left - bounds.left - (bounds.width - chip.width) / 2
    }
  }, [current])

  return (
    <div ref={scrollRef} className={cn('min-w-0 overflow-x-auto', className)}>
      <JellyRadio value={current} className="jelly-nav" size="md" gap={7} radius={24}
        swell={0.13} barge={4} shrink={0.035} jelly={1} bounce={0.25}
        chipColor="var(--glass-nav-chip)" activeColor="var(--glass-cta)"
        textColor="rgb(var(--text-primary))" activeTextColor="var(--glass-cta-ink)"
        items={links.map(({ to, icon: Icon, label }) => ({
          to, value: to, label, icon: <Icon size={16} aria-hidden="true" />,
        }))} />
    </div>
  )
}
