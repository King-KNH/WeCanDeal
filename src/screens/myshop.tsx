import { Trash2 } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useGo } from '../hooks'
import { useNow, useStore } from '../store/store'
import { Empty, Money, Section } from '../components/ui'
import { DAY, SHOP_ANNUAL, SHOP_MONTHLY, fcfa } from '../domain/rules'

export default function MyShop() {
  const { state, me, dispatch, t } = useStore()
  const go = useGo()
  const now = useNow(5000)
  const [name, setName] = useState('')
  const [desc, setDesc] = useState('')
  const [sel, setSel] = useState<string[]>([])
  const shop = me?.shopId ? state.shops.find((s) => s.id === me.shopId) : undefined
  const mine = useMemo(() => state.listings.filter((l) => l.sellerId === me?.id), [state.listings, me])
  const sold = useMemo(() => state.orders.filter((o) => o.sellerId === me?.id && (o.status === 'released' || o.status === 'closed')), [state.orders, me])

  if (!me) return <div className="screen"><Empty text={t('Connecte-toi pour gérer ta boutique.', 'Log in to manage your shop.')} /><button className="btn primary" onClick={() => go('/login')}>{t('Se connecter', 'Log in')}</button></div>

  if (!shop) {
    return (
      <div className="screen">
        <h1>{t('Ouvrir ma boutique', 'Open my shop')}</h1>
        <div className="info-card">
          <div><span className="muted">{t('Commission', 'Commission')}</span><b>5 % ({t('au lieu de 10 %', 'instead of 10 %')})</b></div>
          <div><span className="muted">{t('Inclus', 'Included')}</span><b>{t('Badge, vitrine, statistiques, visibilité boostée', 'Badge, storefront, stats, boosted visibility')}</b></div>
          <div><span className="muted">{t('Premier mois', 'First month')}</span><b>{t('Gratuit (une seule fois par identité vérifiée)', 'Free (once per verified identity)')}</b></div>
          <div><span className="muted">{t('Ensuite', 'Then')}</span><b>{fcfa(SHOP_MONTHLY)} / {t('mois', 'month')} · {fcfa(SHOP_ANNUAL)} / {t('an', 'year')}</b></div>
        </div>
        {!me.verified.identity && <div className="banner warn">{t('Une pièce d\u2019identité vérifiée est exigée.', 'A verified ID is required.')} <button className="link-btn" onClick={() => dispatch({ type: 'verify', kind: 'identity' })}>{t('Vérifier mon identité (simulation)', 'Verify my ID (simulation)')}</button></div>}
        <label className="field">{t('Nom de la boutique', 'Shop name')}<input value={name} onChange={(e) => setName(e.target.value)} /></label>
        <label className="field">{t('Description', 'Description')}<textarea value={desc} onChange={(e) => setDesc(e.target.value)} /></label>
        <button className="btn primary big" disabled={!name.trim()} onClick={() => dispatch({ type: 'createShop', name, description: desc })}>{t('Créer ma boutique', 'Create my shop')}</button>
      </div>
    )
  }

  const active = !!shop.endsAt && shop.endsAt > now
  const daysLeft = shop.endsAt ? Math.max(0, Math.ceil((shop.endsAt - now) / DAY)) : 0
  const revenue = sold.reduce((x, o) => x + o.amount, 0)
  const net = sold.reduce((x, o) => x + (o.amount - Math.round(o.amount * (o.shop ? 0.05 : 0.1))), 0)
  const views = mine.reduce((x, l) => x + l.views, 0)

  return (
    <div className="screen">
      <h1>{shop.name}</h1>
      <div className="kpis">
        <div><b>{sold.length}</b><span>{t('ventes', 'sales')}</span></div>
        <div><b><Money n={revenue} /></b><span>{t('volume', 'volume')}</span></div>
        <div><b><Money n={net} /></b><span>{t('reçu net', 'net received')}</span></div>
        <div><b>{views}</b><span>{t('vues', 'views')}</span></div>
      </div>
      <Section title={t('Abonnement', 'Subscription')}>
        <div className={active ? 'info-card' : 'info-card warn'}>
          <div><span className="muted">{t('Formule', 'Plan')}</span><b>{shop.plan === 'free_month' ? t('Mois gratuit', 'Free month') : shop.plan === 'annual' ? t('Annuel', 'Annual') : shop.plan === 'monthly' ? t('Mensuel', 'Monthly') : t('Aucune', 'None')}</b></div>
          <div><span className="muted">{t('Jours restants', 'Days left')}</span><b>{active ? daysLeft : t('Expiré', 'Expired')}</b></div>
        </div>
        <div className="row gap wrap">
          <button className="btn primary" onClick={() => go('/pay?type=sub&id=monthly')}>{t('Mensuel', 'Monthly')} · {fcfa(SHOP_MONTHLY)}</button>
          <button className="btn ghost" onClick={() => go('/pay?type=sub&id=annual')}>{t('Annuel', 'Annual')} · {fcfa(SHOP_ANNUAL)}</button>
        </div>
        {!active && <p className="muted small">{t('Sans abonnement actif, tes ventes repassent à la commission de 10 %.', 'Without an active plan, your sales go back to the 10 % commission.')}</p>}
      </Section>
      <Section title={t('Mes annonces', 'My listings')} action={<button className="link-btn" onClick={() => go('/sell')}>{t('Nouvelle annonce', 'New listing')}</button>}>
        {mine.length === 0 && <Empty text={t('Aucune annonce.', 'No listings.')} />}
        {mine.map((l) => (
          <label key={l.id} className="list-row">
            <input type="checkbox" checked={sel.includes(l.id)} onChange={(e) => setSel(e.target.checked ? [...sel, l.id] : sel.filter((x) => x !== l.id))} />
            <span className="grow"><b>{l.title}</b><br /><span className="muted small">{l.status} · {l.views} {t('vues', 'views')}</span></span>
            <Money n={l.price} />
          </label>
        ))}
        {sel.length > 0 && <button className="btn ghost" onClick={() => { sel.forEach((id) => dispatch({ type: 'withdraw', listingId: id })); setSel([]) }}><Trash2 size={14} /> {t('Retirer la sélection', 'Withdraw selected')} ({sel.length})</button>}
      </Section>
      <Section title={t('Vitrine', 'Storefront')}>
        <ShopEditor key={shop.id} name={shop.name} description={shop.description} />
        <button className="link-btn" onClick={() => go(`/shop/${shop.slug}`)}>{t('Voir ma page boutique', 'See my shop page')}</button>
      </Section>
    </div>
  )
}

function ShopEditor({ name, description }: { name: string; description: string }) {
  const { dispatch, t } = useStore()
  const [n, setN] = useState(name)
  const [d, setD] = useState(description)
  return (
    <div className="stack">
      <label className="field">{t('Nom', 'Name')}<input value={n} onChange={(e) => setN(e.target.value)} /></label>
      <label className="field">{t('Description', 'Description')}<textarea value={d} onChange={(e) => setD(e.target.value)} /></label>
      <button className="btn ghost" onClick={() => dispatch({ type: 'updateShop', name: n, description: d })}>{t('Enregistrer', 'Save')}</button>
    </div>
  )
}
