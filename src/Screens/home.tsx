import { Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useGo } from '../hooks'
import { useNow, useStore } from '../store/store'
import { CATEGORIES, DISTRICTS } from '../data/categories'
import { ListingCard } from '../components/listing-card'
import { CategoryIcon } from '../components/art'
import { Empty, Section } from '../components/ui'
import type { Listing } from '../domain/types'

export function visibleListings(ls: Listing[]): Listing[] {
  return ls.filter((l) => l.status === 'published' || l.status === 'reserved' || l.status === 'sold')
}

/** Les annonces boostées passent en tête, avec une rotation pour éviter l'encombrement. */
export function rankListings(ls: Listing[], now: number): Listing[] {
  const boosted = ls.filter((l) => l.boostUntil && l.boostUntil > now)
  const rest = ls.filter((l) => !(l.boostUntil && l.boostUntil > now)).sort((a, b) => b.createdAt - a.createdAt)
  const shift = boosted.length ? Math.floor(now / 60000) % boosted.length : 0
  return [...boosted.slice(shift), ...boosted.slice(0, shift), ...rest]
}

export default function Home() {
  const { state, lang, t } = useStore()
  const go = useGo()
  const now = useNow(30000)
  const [q, setQ] = useState('')
  const [district, setDistrict] = useState('')
  const live = useMemo(() => visibleListings(state.listings), [state.listings])
  const ending = useMemo(
    () => live.filter((l) => l.auction?.status === 'open').sort((a, b) => a.auction!.endsAt - b.auction!.endsAt).slice(0, 3),
    [live],
  )
  const grid = useMemo(() => rankListings(live.filter((l) => !district || l.district === district), now), [live, district, now])

  return (
    <div className="screen">
      <form className="searchbar" onSubmit={(e) => { e.preventDefault(); go(`/search?q=${encodeURIComponent(q)}${district ? `&d=${district}` : ''}`) }}>
        <Search size={18} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Rechercher un objet, une marque…', 'Search an item, a brand…')} aria-label={t('Recherche', 'Search')} />
      </form>
      <div className="row-between">
        <label className="select-wrap">
          <span className="muted small">{t('Ville et quartier', 'City and district')}</span>
          <select value={district} onChange={(e) => setDistrict(e.target.value)}>
            <option value="">Douala · {t('tous les quartiers', 'all districts')}</option>
            {DISTRICTS.map((d) => <option key={d} value={d}>Douala · {d}</option>)}
          </select>
        </label>
      </div>
      <div className="chips" role="list">
        {CATEGORIES.map((c) => (
          <button key={c.id} className="chip" role="listitem" onClick={() => go(`/search?c=${c.id}`)}>
            <CategoryIcon id={c.id} size={16} /> {c[lang].split(',')[0].split(' et ')[0]}
          </button>
        ))}
      </div>

      {ending.length > 0 && (
        <Section title={t('Enchères qui se terminent bientôt', 'Auctions ending soon')}>
          <div className="hscroll">{ending.map((l) => <div className="hitem" key={l.id}><ListingCard l={l} vt={false} /></div>)}</div>
        </Section>
      )}

      <Section title={t('Annonces récentes', 'Recent listings')}>
        {grid.length === 0 ? <Empty text={t('Aucun deal pour l\u2019instant', 'No deals yet')} /> : <div className="grid">{grid.map((l) => <ListingCard key={l.id} l={l} />)}</div>}
      </Section>
      <p className="scam-note small">{t('Reste toujours dans l\u2019application : ton argent n\u2019est protégé que si tout passe par WeCanDeal.', 'Always stay in the app: your money is only protected if everything goes through WeCanDeal.')}</p>
    </div>
  )
}
