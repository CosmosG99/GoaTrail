import { Link } from 'react-router-dom'

export default function BrandLink() {
  return (
    <Link to="/" aria-label="GoaTrail home" className="inline-flex shrink-0 items-center gap-2 font-semibold tracking-tight">
      <img src="/trail-goa.png" alt="" width={32} height={32} className="rounded-md object-contain grayscale dark:invert" />
      <span className="sr-only min-[480px]:not-sr-only">GoaTrail</span>
    </Link>
  )
}
