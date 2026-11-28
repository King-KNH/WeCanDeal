import {
  Baby, Car, Dumbbell, Hammer, Laptop, Music, Package, Refrigerator, Shirt, Smartphone, Sofa, Watch, Wrench,
  type LucideIcon,
} from 'lucide-react'
import type { CategoryId } from '../domain/types'

const ICONS: Record<CategoryId, LucideIcon> = {
  phones: Smartphone, electronics: Laptop, appliances: Refrigerator, furniture: Sofa, clothing: Shirt, accessories: Watch,
  vehicles: Car, parts: Wrench, kids: Baby, sport: Dumbbell, media: Music, tools: Hammer, other: Package,
}

export function CategoryIcon({ id, size = 20 }: { id: CategoryId; size?: number }) {
  const Icon = ICONS[id] ?? Package
  return <Icon size={size} aria-hidden="true" />
}

function hash(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h)
}

/** Illustration d'un objet « sans fond » (remplace une vraie photo dans le prototype). */
export function ProductArt({ seed, category, photo, label, angle = 0 }: { seed: string; category: CategoryId; photo?: string; label?: string; angle?: number }) {
  if (photo && (photo.startsWith('data:') || photo.startsWith('blob:'))) {
    return <img className="art-img" src={photo} alt={label ?? ''} />
  }
  const hue = hash(seed) % 360
  const Icon = ICONS[category] ?? Package
  const tilt = [0, -8, 8, -4, 5][angle % 5]
  return (
    <div className="art" style={{ ['--hue' as string]: String(hue) }} role="img" aria-label={label ?? category}>
      <div className="art-glow" />
      <div className="art-obj" style={{ transform: `rotate(${tilt}deg)` }}>
        <Icon size={54} strokeWidth={1.5} />
      </div>
      <div className="art-shadow" />
    </div>
  )
}
