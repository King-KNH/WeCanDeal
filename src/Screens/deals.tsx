import { useMemo } from 'react'
import { useSearchParams } from 'react-router'
import { useGo } from '../hooks'
import { useNow, useStore } from '../store/store'
import { Countdown, Empty, Frise, Money, StatusPill } from '../components/ui'
import { ProductArt } from '../components/art'
import { highestBid } from '../domain/rules'
import type { Order } from '../domain/types'

export function OrderCard({ o }: { o: Order }) {
  const { state, me, t } = useStore()
  const go = useGo()
  const l = state.listings.find((x) => x.id === o.listingId)
  const other = state.users.find((u) => u.id === (me?.id === o.buyerId ? o.sellerId : o.buyerId))
  if (!l) return null
  const mine = me?.id === o.buyerId
  return (
    <article className="deal-card" onClick={() => go(`/deal/${o.id}`)} role="link" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter') go(`/deal/${o.id}`) }}>
      <div className="deal-top">
        <div className="thumb"><ProductArt seed={l.id} category={l.categoryId} photo={l.photos[0]} label={l.title} /></div>
        <div className="grow"><b>{l.title}</b><div className="muted small">{mine ? t('Vendeur', 'Seller') : t('Acheteur', 'Buyer')} : {other?.name}</div><Money n={o.amount} /></div>
        <StatusPill order={o} />
      </div>
      <Frise order={o} />
      <div className="deal-actions">
        {(o.status === 'chat_open' || o.status === 'meeting_set') && mine && <button className="btn primary small" onClick={(e) => { e.stopPropagation(); go(`/deal/${o.id}?tab=handover`) }}>{t('Voir mon code', 'See my code')}</button>}
        {(o.status === 'chat_open' || o.status === 'meeting_set') && !mine && <button className="btn primary small" onClick={(e) => { e.stopPropagation(); go(`/deal/${o.id}?tab=handover`) }}>{t('Valider la remise', 'Validate handover')}</button>}
        {o.status !== 'closed' && o.status !== 'refunded' && o.status !== 'cancelled' && <button className="btn ghost small" onClick={(e) => { e.stopPropagation(); go(`/deal/${o.id}?tab=chat`) }}>{t('Messagerie', 'Chat')}</button>}
        {o.status === 'released' && mine && <button className="btn primary small" onClick={(e) => { e.stopPropagation(); go(`/deal/${o.id}`) }}>{t('Noter le vendeur', 'Rate the seller')}</button>}
        {o.status === 'disputed' && <span className="muted small">{t('Décision sous 48 h', 'Decision within 48 h')}</span>}
      </div>
    </article>
  )
}

export default function Deals() {
  const { state, me, t } = useStore()
  const go = useGo()
  const now = useNow()
  const [params, setParams] = useSearchParams()
  const tab = params.get('t') ?? 'buy'
  const mine = useMemo(() => state.orders.filter((o) => o.buyerId === me?.id), [state.orders, me])
  const sales = useMemo(() => state.orders.filter((o) => o.sellerId === me?.id), [state.orders, me])
  const auctions = useMemo(() => state.listings.filter((l) => l.auction && me && (me.id in l.auction.deposits || l.auction.bids.some((b) => b.userId === me.id))), [state.listings, me])
  if (!me) return <div className="screen"><Empty text={t('Connecte-toi pour suivre tes deals.', 'Log in to follow your deals.')} /><button className="btn primary" onClick={() => go('/login')}>{t('Se connecter', 'Log in')}</button></div>
  const tabs: [string, string][] = [['buy', t('Achats', 'Purchases')], ['sell', t('Ventes', 'Sales')], ['auction', t('Enchères', 'Auctions')]]
  return (
    <div className="screen">
      <h1>{t('Mes deals', 'My deals')}</h1>
      <div className="tabs" role="tablist">{tabs.map(([k, label]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setParams({ t: k }, { replace: true })}>{label}</button>)}</div>
      {tab === 'buy' && (mine.length ? mine.map((o) => <OrderCard key={o.id} o={o} />) : <Empty text={t('Aucun deal pour l\u2019instant', 'No deals yet')} />)}
      {tab === 'sell' && (sales.length ? sales.map((o) => <OrderCard key={o.id} o={o} />) : <Empty text={t('Aucune vente pour l\u2019instant', 'No sales yet')} />)}
      {tab === 'auction' && (auctions.length ? auctions.map((l) => {
        const a = l.auction!
        const top = highestBid(a.bids)
        const iWin = a.winnerId === me.id
        const leading = top?.userId === me.id
        const penalized = a.penalties.some((p) => p.userId === me.id)
        let status = t('Perdue', 'Lost')
        if (a.status === 'open') status = leading ? t('Tu es en tête', 'You lead') : t('Surenchéri', 'Outbid')
        else if (a.status === 'awaiting_balance') status = iWin ? t('À payer', 'To pay') : t('En attente du gagnant', 'Awaiting winner')
        else if (a.status === 'sold') status = iWin ? t('Gagnée', 'Won') : t('Terminée', 'Ended')
        if (penalized) status = t('Pénalité appliquée', 'Penalty applied')
        return (
          <article key={l.id} className="deal-card" onClick={() => go(`/l/${l.id}`)} role="link" tabIndex={0}>
            <div className="deal-top">
              <div className="thumb"><ProductArt seed={l.id} category={l.categoryId} photo={l.photos[0]} label={l.title} /></div>
              <div className="grow"><b>{l.title}</b>{top && <div><Money n={top.amount} /></div>}
                {a.status === 'open' && <div className="muted small">{t('Fin dans', 'Ends in')} <Countdown to={a.endsAt} /></div>}
                {a.status === 'awaiting_balance' && iWin && <div className="muted small">{t('Solde sous', 'Balance within')} <Countdown to={a.balanceDueAt ?? now} /></div>}
              </div>
              <span className={iWin || leading ? 'pill pill-ok' : 'pill pill-muted'}>{status}</span>
            </div>
          </article>
        )
      }) : <Empty text={t('Aucune enchère suivie', 'No auctions followed')} />)}
    </div>
  )
}
