import { Heart } from 'lucide-react'
import type { CSSProperties } from 'react'
import { useGo } from '../hooks'
import { useStore, useNow } from '../store/store'
import type { Listing } from '../domain/types'
import { CATEGORY_BY_ID } from '../data/categories'
import { Countdown, LevelBadge, Money, ShopBadge, Stars } from './ui'
import { ProductArt } from './art'
import { highestBid } from '../domain/rules'

export function ListingCard({ l, vt = true }: { l: Listing; vt?: boolean }) {
  const { state, me, dispatch, t } = useStore()
  const go = useGo()
  const now = useNow(5000)
  const seller = state.users.find((u) => u.id === l.sellerId)
  const fav = !!me && (state.favorites[me.id] ?? []).includes(l.id)
  const boosted = !!l.boostUntil && l.boostUntil > now
  const top = l.auction ? highestBid(l.auction.bids) : undefined
  const price = l.auction ? (top ? top.amount : l.price) : l.price
  const shop = seller?.role === 'shop'
  const cat = CATEGORY_BY_ID[l.categoryId]
  return (
    <article className="card" onClick={() => go(`/l/${l.id}`)} role="link" tabIndex={0}
      onKeyDown={(e) => { if (e.key === 'Enter') go(`/l/${l.id}`) }} aria-label={l.title}>
      <div className="card-img" style={(vt ? { viewTransitionName: `hero-${l.id}` } : {}) as CSSProperties}>
        <ProductArt seed={l.id} category={l.categoryId} photo={l.photos[0]} label={l.title} />
        <button className={fav ? 'fav on' : 'fav'} aria-label={t('Favori', 'Favorite')}
          onClick={(e) => { e.stopPropagation(); if (!me) go('/login'); else dispatch({ type: 'toggleFav', listingId: l.id }) }}>
          <Heart size={16} fill={fav ? 'currentColor' : 'none'} />
        </button>
        <span className={l.mode === 'auction' ? 'mode mode-auction' : 'mode mode-fixed'}>
          {l.mode === 'auction' && l.auction?.status === 'open' ? <Countdown to={l.auction.endsAt} /> : l.mode === 'auction' ? t('Enchère', 'Auction') : t('Prix ferme', 'Fixed price')}
        </span>
        {boosted && <span className="boost">{t('Sponsorisé', 'Sponsored')}</span>}
        {l.status !== 'published' && <span className="status-ribbon">{l.status === 'reserved' ? t('Réservé', 'Reserved') : l.status === 'sold' ? t('Vendu', 'Sold') : l.status}</span>}
      </div>
      <div className="card-body">
        <h3>{l.title}</h3>
        <Money n={price} />
        <div className="card-meta">
          <span className="muted small">{l.district} · {cat?.[t('fr', 'en') as 'fr' | 'en']?.split(',')[0]}</span>
        </div>
        <div className="card-seller">
          {seller && <Stars value={seller.rating} count={seller.ratingCount} />}
          {shop ? <ShopBadge /> : seller && <LevelBadge user={seller} />}
        </div>
      </div>
    </article>
  )
}
