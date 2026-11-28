import { CheckCircle2, Loader2, XCircle } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useGo } from '../hooks'
import { useStore } from '../store/store'
import { BOOSTS, SHOP_ANNUAL, SHOP_MONTHLY, aggregatorFee, commission, depositFor, fcfa, highestBid } from '../domain/rules'
import { newOrderId } from '../store/reducer'

type Phase = 'idle' | 'waiting' | 'failed' | 'success'

export default function Pay() {
  const { state, me, dispatch, t } = useStore()
  const go = useGo()
  const [params] = useSearchParams()
  const type = params.get('type') ?? 'buy'
  const id = params.get('id') ?? ''
  const [op, setOp] = useState<'mtn' | 'orange'>('mtn')
  const [phone, setPhone] = useState('6')
  const [fail, setFail] = useState(false)
  const [phase, setPhase] = useState<Phase>('idle')
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach((x) => window.clearTimeout(x)), [])
  const orderId = useRef(newOrderId())

  if (!me) { return <div className="screen"><p className="empty">{t('Connecte-toi pour payer.', 'Log in to pay.')}</p><button className="btn primary" onClick={() => go('/login')}>{t('Se connecter', 'Log in')}</button></div> }

  const l = state.listings.find((x) => x.id === id)
  let title = ''
  let amount = 0
  let note = ''
  let blocked = false
  if (type === 'buy' && l) { title = l.title; amount = l.price; blocked = true; note = t('Argent bloqué jusqu\u2019à la remise.', 'Funds held until handover.') }
  else if (type === 'balance' && l?.auction) {
    const top = highestBid(l.auction.bids.filter((b) => b.userId === me.id))
    title = `${l.title} (${t('solde', 'balance')})`; amount = (top?.amount ?? 0) - depositFor(l.auction.startPrice); blocked = true
    note = t('Ton acompte de 50 % est déjà bloqué : tu paies le solde.', 'Your 50 % deposit is already held: you pay the balance.')
  } else if (type === 'sub') { amount = id === 'annual' ? SHOP_ANNUAL : SHOP_MONTHLY; title = `${t('Abonnement boutique', 'Shop subscription')} ${id === 'annual' ? t('annuel', 'annual') : t('mensuel', 'monthly')}` }
  else if (type === 'boost' && l) { const b = BOOSTS.find((x) => x.id === params.get('b')); amount = b?.price ?? 0; title = `${t('Boost', 'Boost')} ${b?.id ?? ''} · ${l.title}` }
  if (!title) return <div className="screen"><p className="empty">{t('Paiement introuvable.', 'Payment not found.')}</p></div>

  const afterSuccess = () => {
    if (type === 'buy' && l) { dispatch({ type: 'buy', listingId: l.id, orderId: orderId.current }); go(`/deal/${orderId.current}`) }
    else if (type === 'balance' && l) { dispatch({ type: 'payBalance', listingId: l.id, orderId: orderId.current }); go(`/deal/${orderId.current}`) }
    else if (type === 'sub') { dispatch({ type: 'subscribe', plan: id === 'annual' ? 'annual' : 'monthly' }); go('/myshop') }
    else if (type === 'boost' && l) { dispatch({ type: 'boost', listingId: l.id, boostId: (params.get('b') ?? '24h') as '24h' | '3d' | '7d' }); go(`/l/${l.id}`) }
  }

  const pay = () => {
    setPhase('waiting')
    timers.current.push(window.setTimeout(() => {
      if (fail) { setPhase('failed'); setFail(false); return }
      setPhase('success')
      timers.current.push(window.setTimeout(afterSuccess, 1100))
    }, 2200))
  }

  const comm = l && type === 'buy' ? commission(amount, state.users.find((u) => u.id === l.sellerId)?.role === 'shop') : 0
  return (
    <div className="screen pay">
      <h1>{t('Paiement', 'Payment')}</h1>
      <div className="recap">
        <div><span className="muted">{t('Article', 'Item')}</span><b>{title}</b></div>
        <div><span className="muted">{t('Montant', 'Amount')}</span><b className="money">{fcfa(amount)}</b></div>
        {blocked && <div className="lock">🔒 {note}</div>}
        {!blocked && <div className="muted small">{note}</div>}
        {type === 'buy' && <p className="muted small">{t('Les frais de paiement sont inclus : tu ne paies que le prix affiché.', 'Payment fees are included: you only pay the displayed price.')}</p>}
        {comm > 0 && <p className="muted small">{t('Commission incluse dans le prix pour le vendeur', 'Seller commission included in the price')} : {fcfa(comm)} ({t('dont frais d\u2019agrégateur', 'incl. aggregator fee')} ≈ {fcfa(aggregatorFee(amount))})</p>}
      </div>

      {phase === 'idle' && (
        <>
          <div className="ops" role="radiogroup" aria-label={t('Opérateur', 'Operator')}>
            <button className={op === 'mtn' ? 'op mtn on' : 'op mtn'} onClick={() => setOp('mtn')} role="radio" aria-checked={op === 'mtn'}>MTN MoMo</button>
            <button className={op === 'orange' ? 'op orange on' : 'op orange'} onClick={() => setOp('orange')} role="radio" aria-checked={op === 'orange'}>Orange Money</button>
          </div>
          <label className="field">{t('Numéro Mobile Money', 'Mobile Money number')}
            <input inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value.replace(/[^\d ]/g, ''))} placeholder="6XX XXX XXX" />
          </label>
          <label className="check"><input type="checkbox" checked={fail} onChange={(e) => setFail(e.target.checked)} /> {t('Démo : simuler un échec de paiement', 'Demo: simulate a payment failure')}</label>
          <button className="btn primary big" disabled={phone.replace(/\D/g, '').length < 9} onClick={pay}>{t('Payer', 'Pay')} {fcfa(amount)}</button>
          <p className="muted small">{t('Prototype : paiement simulé, aucun argent réel n\u2019est débité.', 'Prototype: simulated payment, no real money is charged.')}</p>
        </>
      )}
      {phase === 'waiting' && <div className="pay-state"><Loader2 className="spin" size={44} /><p>{t('Confirme le paiement avec ton code secret sur ton téléphone…', 'Confirm the payment with your PIN on your phone…')}</p><p className="muted small">{t('Cela peut prendre un moment. Ne ferme pas la page.', 'This may take a moment. Do not close the page.')}</p></div>}
      {phase === 'success' && <div className="pay-state ok"><CheckCircle2 size={64} /><p><b>{t('Paiement confirmé', 'Payment confirmed')}</b></p></div>}
      {phase === 'failed' && (
        <div className="pay-state bad"><XCircle size={56} /><p><b>{t('Le paiement n\u2019a pas abouti.', 'The payment did not go through.')}</b></p>
          <p className="muted small">{t('Tu n\u2019as pas été débité. Tu peux réessayer sans risque de double paiement.', 'You were not charged. You can retry without double-charge risk.')}</p>
          <button className="btn primary" onClick={() => setPhase('idle')}>{t('Réessayer', 'Retry')}</button></div>
      )}
    </div>
  )
}
