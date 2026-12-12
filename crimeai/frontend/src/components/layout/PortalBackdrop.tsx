import LineWaves from '@/components/glass/LineWaves'
import { useUIStore } from '@/store/ui'

export default function PortalBackdrop() {
  const isDark = useUIStore((s) => s.isDark)

  return (
    <div aria-hidden="true" className="portal-backdrop pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <LineWaves
        color1="#ffffff"
        color2="#d4d4d4"
        color3="#8a8a8a"
        speed={0.28}
        lineCount={72}
        lineWidth={1.25}
        glow={0.45}
        highlight={1}
        warpIntensity={1}
        rotation={-33}
        enableMouseInteraction={true}
        lightMode={!isDark}
        opacity={isDark ? 0.55 : 0.4}
      />
    </div>
  )
}
