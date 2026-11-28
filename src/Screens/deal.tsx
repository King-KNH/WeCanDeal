import { Handshake, MapPin, QrCode, ScanLine, ShieldAlert } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useEffect, useRef, useState } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { useGo } from '../hooks'
import { useNow, useStore } from '../store/store'
import { AUTO_RELEASE_AFTER, SELLER_NO_SHOW_AFTER, commission, fcfa, platformNet } from '../domain/rules'
import { isChatOpen } from '../domain/orders'
import { Avatar, Countdown, Frise, Money, StatusPill } from '../components/ui'
import { ProductArt } from '../components/art'
import type { Order } from '../domain/types'

const PLACES = ['Devant la pharmacie', 'Station-service', 'Marché du quartier', 'Devant la mairie annexe', 'Entrée du supermarché']

function mapsUrl(place: string) { return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${place}, Douala`)}` }

function SuccessBurst() {
  const { t } = useStore()
  return <div className="deal-done"><Handshake size={72} /><h2>{t('Deal conclu', 'Deal done')}</h2><p className="muted">{t('On a fait un deal !', 'We made a deal!')}</p></div>
}

function Follow({ o }: { o: Order }) {
  const { state, me, dispatch, t } = useStore()
  const go = useGo()
  const l = state.listings.find((x) => x.id === o.listingId)
  const buyer = me?.id === o.buyerId
  const [stars, setStars] = useState(5)
  const [comment, setComment] = useState('')
  const [reason, setReason] = useState('')
  if (!l) return null
  const active = o.status === 'chat_open' || o.status === 'meeting_set'
  const dueAt = o.sellerClaimedAt !== undefined ? o.sellerClaimedAt + AUTO_RELEASE_AFTER : Math.max(o.paidAt, o.meeting?.at ?? o.paidAt) + SELLER_NO_SHOW_AFTER
  const comm = commission(o.amount, o.shop)
  return (
    <div>
      <div className="deal-top"><div className="thumb big"><ProductArt seed={l.id} category={l.categoryId} photo={l.photos[0]} label={l.title} /></div>
        <div className="grow"><b>{l.title}</b><div><Money n={o.amount} /></div><StatusPill order={o} /></div></div>
      <Frise order={o} />
      {!buyer && (
        <div className="info-card">
          <div><span className="muted">{t('Commission', 'Commission')} ({o.shop ? '5' : '10'} %)</span><b>{fcfa(comm)}</b></div>
          <div><span className="muted">{t('Tu recevras', 'You will receive')}</span><b>{fcfa(o.amount - comm)}</b></div>
          <div><span className="muted">{t('Net WeCanDeal (après frais d\u2019agrégateur)', 'WeCanDeal net (after aggregator fees)')}</span><b>{fcfa(platformNet(o.amount, o.shop))}</b></div>
        </div>
      )}
      {active && (
        <div className="timer-card">
          {o.sellerClaimedAt !== undefined
            ? <>{t('Libération automatique dans', 'Automatic release in')} <Countdown to={dueAt} urgentUnderMs={3 * 3600_000} /></>
            : <>{t('Remboursement automatique si le vendeur est absent dans', 'Automatic refund if the seller is absent in')} <Countdown to={dueAt} urgentUnderMs={3 * 3600_000} /></>}
        </div>
      )}
      {active && buyer && <button className="btn primary big" onClick={() => go(`/deal/${o.id}?tab=handover`)}><QrCode size={18} /> {t('Voir mon code de remise', 'See my handover code')}</button>}
      {active && !buyer && (
        <div className="stack">
          <button className="btn primary big" onClick={() => go(`/deal/${o.id}?tab=handover`)}><ScanLine size={18} /> {t('Valider la remise (code ou QR)', 'Validate handover (code or QR)')}</button>
          {o.sellerClaimedAt === undefined && <button className="btn ghost" onClick={() => dispatch({ type: 'claim', orderId: o.id })}>{t('J\u2019ai livré (sans code)', 'I delivered (no code)')}</button>}
        </div>
      )}
      {active && (
        <details className="report">
          <summary><ShieldAlert size={14} /> {t('Signaler un problème', 'Report a problem')}</summary>
          <select value={reason} onChange={(e) => setReason(e.target.value)}>
            <option value="">{t('Choisis un motif', 'Choose a reason')}</option>
            <option value="Objet non conforme">{t('Objet non conforme à l\u2019annonce', 'Item not as described')}</option>
            <option value="Vendeur injoignable">{t('Vendeur ou acheteur injoignable', 'Other party unreachable')}</option>
            <option value="Objet non restitué">{t('Objet gardé sans validation', 'Item kept without validation')}</option>
          </select>
          <button className="btn ghost small" disabled={!reason} onClick={() => dispatch({ type: 'dispute', orderId: o.id, reason })}>{t('Ouvrir un litige', 'Open a dispute')}</button>
        </details>
      )}
      {o.status === 'disputed' && o.dispute && (
        <div className="banner warn"><b>{t('Litige ouvert', 'Dispute open')}</b> : {o.dispute.reason}<br />{t('Statut', 'Status')} : {{ open: t('Ouvert', 'Open'), evidence: t('Preuves demandées', 'Evidence requested'), review: t('En examen', 'Under review'), decided: t('Tranché', 'Decided') }[o.dispute.status]}. {t('Fonds gelés, décision sous 48 h maximum.', 'Funds frozen, decision within 48 h max.')}</div>
      )}
      {o.dispute?.status === 'decided' && <div className="banner">{t('Décision', 'Decision')} : {{ refund: t('remboursement de l\u2019acheteur', 'buyer refunded'), pay_seller: t('paiement du vendeur', 'seller paid'), split: t('partage', 'split') }[o.dispute.decision ?? 'split']}. {o.dispute.note}</div>}
      {o.status === 'refunded' && o.dispute === undefined && <div className="banner">{t('Remboursement automatique effectué : le vendeur ne s\u2019est pas présenté.', 'Automatic refund done: the seller did not show up.')}</div>}
      {o.status === 'released' && <SuccessBurst />}
      {o.status === 'released' && buyer && (
        <div className="rate">
          <h3>{t('Note le vendeur', 'Rate the seller')}</h3>
          <div className="stars-input" role="radiogroup">{[1, 2, 3, 4, 5].map((n) => <button key={n} onClick={() => setStars(n)} className={n <= stars ? 'on' : ''} aria-label={`${n}`} role="radio" aria-checked={n === stars}>★</button>)}</div>
          <textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder={t('Commentaire (facultatif)', 'Comment (optional)')} />
          <div className="row gap"><button className="btn primary" onClick={() => dispatch({ type: 'close', orderId: o.id, stars, comment })}>{t('Clôturer le deal', 'Close the deal')}</button>
            <button className="btn ghost" onClick={() => dispatch({ type: 'close', orderId: o.id, stars: 0, comment: '' })}>{t('Passer', 'Skip')}</button></div>
          <p className="muted small">{t('La messagerie se referme à la clôture.', 'The chat closes when the deal is closed.')}</p>
        </div>
      )}
      {o.status === 'closed' && o.review && <div className="banner">{t('Avis laissé', 'Review left')} : {'★'.repeat(o.review.stars)} {o.review.comment}</div>}
    </div>
  )
}

function Handover({ o }: { o: Order }) {
  const { state, me, dispatch, t } = useStore()
  const l = state.listings.find((x) => x.id === o.listingId)
  const buyer = me?.id === o.buyerId
  const [code, setCode] = useState('')
  const [place, setPlace] = useState(PLACES[0])
  const [when, setWhen] = useState('')
  const active = o.status === 'chat_open' || o.status === 'meeting_set'
  const spaced = `${o.code.slice(0, 4)} ${o.code.slice(4)}`
  const seller = state.users.find((u) => u.id === o.sellerId)
  const district = l?.district ?? 'Douala'
  return (
    <div>
      <div className="meet-card">
        <h3><MapPin size={16} /> {t('Point de rendez-vous', 'Meeting point')}</h3>
        {o.meeting
          ? <><p><b>{o.meeting.place}</b>, {district} · {new Date(o.meeting.at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</p>
              <svg viewBox="0 0 300 110" className="mini-map" role="img" aria-label={t('Carte du rendez-vous', 'Meeting map')}>
                <rect width="300" height="110" rx="10" fill="#16263d" />
                <path d="M0 70 L300 40 M80 0 L130 110 M200 0 L170 110" stroke="#2a3f5e" strokeWidth="7" fill="none" />
                <circle cx="150" cy="55" r="9" fill="#e6b422" /><circle cx="150" cy="55" r="3.5" fill="#0e1a2b" />
              </svg>
              <a className="link-btn" href={mapsUrl(`${o.meeting.place} ${district}`)} target="_blank" rel="noreferrer">{t('Ouvrir dans Google Maps', 'Open in Google Maps')}</a></>
          : <p className="muted small">{t('Aucun rendez-vous fixé.', 'No meeting set.')}</p>}
        {active && (
          <div className="stack">
            <label className="field">{t('Lieu public', 'Public place')}
              <select value={place} onChange={(e) => setPlace(e.target.value)}>{PLACES.map((p) => <option key={p}>{p}</option>)}</select></label>
            <label className="field">{t('Date et heure', 'Date and time')}<input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} /></label>
            <button className="btn ghost" disabled={!when} onClick={() => dispatch({ type: 'setMeeting', orderId: o.id, place, at: new Date(when).getTime() })}>{t('Proposer ce lieu', 'Propose this place')}</button>
          </div>
        )}
      </div>

      {active && buyer && (
        <div className="code-card">
          <h3>{t('Ton code de remise', 'Your handover code')}</h3>
          <div className="qr"><QRCodeSVG value={`wecandeal:${o.id}:${o.code}`} size={150} bgColor="#ffffff" fgColor="#0e1a2b" /></div>
          <div className="code" aria-label={t('Code de remise', 'Handover code')}>{spaced}</div>
          <div className="warn-strong"><ShieldAlert size={18} /> {t('Ne donne ce code qu\u2019après avoir vérifié l\u2019objet.', 'Only give this code after you have checked the item.')}</div>
          <p className="muted small">{t('Si tu refuses l\u2019objet, ne donne pas le code et signale un problème.', 'If you refuse the item, do not give the code and report a problem.')}</p>
        </div>
      )}

      {active && !buyer && (
        <div className="code-card">
          <h3>{t('Valider la remise', 'Validate handover')}</h3>
          <p className="muted small">{t('Demande le code à l\u2019acheteur une fois l\u2019objet vérifié, puis saisis-le ou scanne son QR.', 'Ask the buyer for the code once the item is checked, then type it or scan their QR.')}</p>
          <input className="code-input" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={9} placeholder="XXXX XXXX" aria-label={t('Code de remise', 'Handover code')} />
          <button className="btn primary big" disabled={code.replace(/\W/g, '').length < 8} onClick={() => dispatch({ type: 'confirm', orderId: o.id, code })}>{t('Valider et libérer les fonds', 'Validate and release funds')}</button>
          <button className="btn ghost" onClick={() => dispatch({ type: 'confirm', orderId: o.id, code: o.code })}><ScanLine size={16} /> {t('Démo : simuler le scan du QR', 'Demo: simulate QR scan')}</button>
        </div>
      )}

      {(o.status === 'released' || o.status === 'closed') && (
        <>
          <SuccessBurst />
          <div className="proof">
            <h3>{t('Preuve de remise', 'Handover proof')}</h3>
            {o.proof ? <p className="pill pill-ok">{t('Photo de preuve enregistrée', 'Proof photo saved')}</p>
              : <button className="btn ghost" onClick={() => dispatch({ type: 'proof', orderId: o.id })}>{t('Ajouter la photo de preuve (simulation)', 'Add proof photo (simulation)')}</button>}
            <p className="muted small">{t('En cas de restitution : photo de retour obligatoire, comparée aux photos de l\u2019annonce.', 'For returns: a return photo is mandatory, compared with the listing photos.')} ({seller?.name})</p>
          </div>
        </>
      )}
    </div>
  )
}

function Chat({ o }: { o: Order }) {
  const { state, me, dispatch, t } = useStore()
  const go = useGo()
  const [text, setText] = useState('')
  const end = useRef<HTMLDivElement>(null)
  const open = isChatOpen(o)
  useEffect(() => { end.current?.scrollIntoView?.({ block: 'end' }) }, [o.messages.length])
  const name = (id: string) => state.users.find((u) => u.id === id)?.name ?? ''
  return (
    <div className="chat">
      <div className="chat-banner"><ShieldAlert size={14} /> {t('Reste dans l\u2019application, ton argent est protégé.', 'Stay in the app, your money is protected.')}</div>
      <div className="msgs">
        {o.messages.length === 0 && <p className="muted small center">{t('Convenez d\u2019un lieu de rencontre public.', 'Agree on a public meeting place.')}</p>}
        {o.messages.map((m) => (
          <div key={m.id} className={m.fromId === me?.id ? 'msg me' : 'msg'}>
            {m.fromId !== me?.id && <Avatar name={name(m.fromId)} size={26} />}
            <p>{m.text}<time>{new Date(m.at).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}</time></p>
          </div>
        ))}
        <div ref={end} />
      </div>
      {open ? (
        <form className="chat-form" onSubmit={(e) => { e.preventDefault(); dispatch({ type: 'message', orderId: o.id, text }); setText('') }}>
          <button type="button" className="btn ghost small" onClick={() => go(`/deal/${o.id}?tab=handover`)}><MapPin size={14} /> {t('Proposer un lieu', 'Propose a place')}</button>
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder={t('Écris ton message…', 'Write your message…')} aria-label="Message" />
          <button className="btn primary" disabled={!text.trim()}>{t('Envoyer', 'Send')}</button>
        </form>
      ) : <div className="banner">{t('La messagerie est refermée : le deal est clôturé. Les messages restent archivés.', 'The chat is closed: the deal is over. Messages stay archived.')}</div>}
    </div>
  )
}

export default function Deal() {
  const { id } = useParams()
  const { state, me, t } = useStore()
  const go = useGo()
  const [params, setParams] = useSearchParams()
  useNow()
  const o = state.orders.find((x) => x.id === id)
  if (!o) return <div className="screen"><p className="empty">{t('Deal introuvable.', 'Deal not found.')}</p></div>
  const staff = !!me && (me.role === 'admin' || me.role === 'moderator' || me.role === 'support')
  if (!me || (me.id !== o.buyerId && me.id !== o.sellerId && !staff)) {
    return <div className="screen"><p className="empty">{t('Ce deal ne t\u2019appartient pas. Connecte-toi avec le bon compte.', 'This deal is not yours. Log in with the right account.')}</p><button className="btn primary" onClick={() => go('/login')}>{t('Changer de compte', 'Switch account')}</button></div>
  }
  const tab = params.get('tab') ?? 'follow'
  const tabs: [string, string][] = [['follow', t('Suivi', 'Follow-up')], ['handover', t('Remise', 'Handover')], ['chat', t('Messagerie', 'Chat')]]
  return (
    <div className="screen">
      <h1>{t('Deal', 'Deal')} #{o.id.slice(-6)}</h1>
      <div className="tabs" role="tablist">{tabs.map(([k, label]) => <button key={k} role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setParams({ tab: k }, { replace: true })}>{label}</button>)}</div>
      {tab === 'follow' && <Follow o={o} />}
      {tab === 'handover' && <Handover o={o} />}
      {tab === 'chat' && <Chat o={o} />}
    </div>
  )
}
