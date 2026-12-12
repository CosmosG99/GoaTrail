import { SilkShaderCanvas } from '@/components/glass/SilkShaderCanvas'

export default function PortalBackdrop() {
  return (
    <div aria-hidden="true" className="portal-backdrop pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <SilkShaderCanvas variant="hero" paused />
    </div>
  )
}
