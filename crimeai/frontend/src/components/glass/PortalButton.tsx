import { SpecularButton, type SpecularButtonProps } from './SpecularButton'
import { useUIStore } from '@/store/ui'

type PortalButtonProps = Pick<SpecularButtonProps, 'children' | 'className' | 'size'> & (
  | { to: string }
  | Pick<SpecularButtonProps, 'type' | 'disabled' | 'onClick' | 'aria-expanded' | 'aria-controls'>
)

export default function PortalButton({ solid = false, ...props }: PortalButtonProps & { solid?: boolean }) {
  const dark = useUIStore((state) => state.isDark)
  const blackSurface = solid ? !dark : dark

  return (
    <SpecularButton
      size="md"
      radius={9}
      tint={solid ? (dark ? '#f5f5f5' : '#141414') : (dark ? '#fff' : '#000')}
      tintOpacity={solid ? 1 : 0.07}
      lineColor={blackSurface ? '#fff' : '#1a1a1a'}
      baseColor={blackSurface ? '#777' : '#a3a3a3'}
      textColor={blackSurface ? '#f5f5f5' : '#171717'}
      idleIntensity={0.48}
      proximity={90}
      {...props}
    />
  )
}
