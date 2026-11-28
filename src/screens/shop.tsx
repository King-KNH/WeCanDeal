import { Share2, ShieldCheck } from 'lucide-react'
import { useParams } from 'react-router'
import { useGo } from '../hooks'
import { useStore } from '../store/store'
import { ListingCard } from '../components/listing-card'
import { Avatar, Empty, LevelBadge, Section, ShopBadge, Stars } from '../components/ui'
import { CATEGORIES } from '../data/categories'
import { useState } from 'react'
import { visibleListings } from './home'

export default function ShopScreen() {
  const { slug, id } = useParams()
  const { state, lang, t } = useStore()
  const go = useGo()
  const [cat, setCat] = useState('')
  const shop = slug ? state.shops.find((s) => s.slug === slug) : undefined
  const owner = shop ? state.users.find((u) => u.id === shop.ownerId) : state.users.find((u) => u.id === id)
  if (!owner) return <div className="screen"><Empty text={t('Boutique introuvable.', 'Shop not found.')} /></div>
  const listings = visibleListings(state.listings).filter((l) => l.sellerId === owner.id && (!cat || l.categoryId === cat))
  const reviews = state.orders.filter((o) => o.sellerId === owner.id && o.review)
  const link = `${window.location.origin}${window.location.pathname}#/shop/${shop?.slug ?? ''}`
  const share = async () => {
    try { await navigator.clipboard.writeText(link) } catch { /* presse-papiers indisponible */ }
    window.alert(`${t('Lien de la boutique', 'Shop link')} :\n${link}`)
  }
  const cats = CATEGORIES.filter((c) => state.listings.some((l) => l.sellerId === owner.id && l.categoryId === c.id))
  return (
    <div className="screen">
      <div className="shop-banner">
        <div className="shop-banner-bg" />
        <Avatar name={shop?.name ?? owner.name} size={64} />
      </div>
      <div className="shop-head">
        <h1>{shop?.name ?? owner.name}</h1>
        <div className="row gap wrap">
          {shop ? <ShopBadge /> : null}<LevelBadge user={owner} /><Stars value={owner.rating} count={owner.ratingCount} />
          {owner.verified.identity && <span className="badge"><ShieldCheck size={12} /> {t('Identité vérifiée', 'ID verified')}</span>}
        </div>
        <p className="muted small">{owner.sales} {t('ventes conclues', 'completed sales')} · {owner.district}, Douala</p>
        {shop && <p>{shop.description}</p>}
        {shop && <button className="btn ghost small" onClick={share}><Share2 size={14} /> {t('Partager la boutique', 'Share the shop')}</button>}
      </div>
      {cats.length > 1 && <div className="chips"><button className={!cat ? 'chip on' : 'chip'} onClick={() => setCat('')}>{t('Tout', 'All')}</button>{cats.map((c) => <button key={c.id} className={cat === c.id ? 'chip on' : 'chip'} onClick={() => setCat(c.id)}>{c[lang].split(',')[0]}</button>)}</div>}
      <Section title={t('Catalogue', 'Catalog')}>{listings.length ? <div className="grid">{listings.map((l) => <ListingCard key={l.id} l={l} />)}</div> : <Empty text={t('Aucune annonce pour l\u2019instant', 'No listings yet')} />}</Section>
      <Section title={t('Avis', 'Reviews')}>
        {reviews.length ? reviews.map((o) => <div className="review" key={o.id}><b>{'★'.repeat(o.review!.stars)}</b> {o.review!.comment}</div>) : <p className="muted small">{t('Les avis viennent de deals réellement conclus.', 'Reviews come from deals actually completed.')}</p>}
      </Section>
      <button className="btn ghost" onClick={() => go(-1)}>{t('Retour', 'Back')}</button>
    </div>
  )
}
