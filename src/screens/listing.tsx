import { Flag, Play, ShieldAlert, Store, Camera, FileText } from 'lucide-react'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { useParams } from 'react-router'
import { useGo } from '../hooks'
import { useNow, useStore } from '../store/store'
import { ANGLES_EN, ANGLES_FR, CATEGORY_BY_ID } from '../data/categories'
import { ProductArt } from '../components/art'
import { Avatar, Countdown, LevelBadge, Money, ShopBadge, Stars } from '../components/ui'
import { BOOSTS, depositFor, fcfa, highestBid, minNextBid } from '../domain/rules'
import type { Listing } from '../domain/types'

function mask(v: string, keepStart = 4, keepEnd = 2): string {
  if (v.length <= keepStart + keepEnd) return '•'.repeat(v.length)
  return v.slice(0, keepStart) + '•'.repeat(v.length - keepStart - keepEnd) + v.slice(-keepEnd)
}

function Docs({ l, unlocked }: { l: Listing; unlocked: boolean }) {
  const { t } = useStore()
  const cat = CATEGORY_BY_ID[l.categoryId]
  if (!l.hasInvoice && !l.hasPapers) return null
  return (
    <div className="docs">
      <h3><FileText size={16} /> {l.hasPapers ? t('Papiers du véhicule', 'Vehicle papers') : t('Facture', 'Invoice')}</h3>
      <div className="doc-sheet">
        <div><span className="muted">{t('Document', 'Document')}</span><b>{l.hasPapers ? t('Carte grise', 'Registration') : t('Facture d\u2019achat', 'Purchase invoice')}</b></div>
        <div><span className="muted">{t('Objet', 'Item')}</span><b>{l.attributes.brand ?? ''} {l.attributes.model ?? l.title}</b></div>
        <div><span className="muted">{t('Nom du propriétaire', 'Owner name')}</span><b className={unlocked ? '' : 'redacted'}>{unlocked ? 'Titulaire du document' : '██████ ████████'}</b></div>
        <div><span className="muted">{t('Adresse', 'Address')}</span><b className={unlocked ? '' : 'redacted'}>{unlocked ? 'Douala, Cameroun' : '█████████ ████'}</b></div>
        {cat.needsImei && l.imei && <div><span className="muted">IMEI</span><b>{unlocked ? l.imei : mask(l.imei)}</b></div>}
        {l.hasPapers && <div><span className="muted">{t('N° de châssis', 'Chassis no.')}</span><b>{unlocked ? 'VF3XXXXXXXXXXXXX' : mask('VF3XXXXXXXXXXXXX', 3, 0)}</b></div>}
      </div>
      <p className="muted small">{unlocked ? t('Document complet visible : tu as payé ce deal.', 'Full document visible: you paid for this deal.') : t('Aperçu masqué automatiquement. Le document complet est visible par l\u2019acheteur après paiement.', 'Automatically masked preview. The full document is visible to the buyer after payment.')}</p>
    </div>
  )
}

function VideoBox() {
  const { t } = useStore()
  const [p, setP] = useState<number | null>(null)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearInterval(timer.current), [])
  const play = () => {
    setP(0)
    window.clearInterval(timer.current)
    timer.current = window.setInterval(() => setP((x) => { if (x === null || x >= 100) { window.clearInterval(timer.current); return null } return x + 5 }), 500)
  }
  return (
    <button className="video-box" onClick={play} aria-label={t('Lire la vidéo muette de 10 secondes', 'Play 10 s silent video')}>
      <Play size={22} /> <span>{p === null ? t('Vidéo muette (10 s) filmée dans l\u2019application', '10 s silent video filmed in the app') : t('Lecture…', 'Playing…')}</span>
      {p !== null && <i className="video-bar" style={{ width: `${p}%` }} />}
    </button>
  )
}

export default function ListingScreen() {
  const { id } = useParams()
  const { state, me, dispatch, lang, t } = useStore()
  const go = useGo()
  const now = useNow()
  const l = state.listings.find((x) => x.id === id)
  const [amount, setAmount] = useState(0)
  const [reason, setReason] = useState('')
  const a = l?.auction
  const min = a ? minNextBid(a) : 0
  useEffect(() => { if (a) setAmount(min) }, [a, min])
  if (!l) return <div className="screen"><p className="empty">{t('Annonce introuvable.', 'Listing not found.')}</p></div>

  const seller = state.users.find((u) => u.id === l.sellerId)!
  const shop = seller.shopId ? state.shops.find((s) => s.id === seller.shopId) : undefined
  const isShop = seller.role === 'shop' && !!shop
  const cat = CATEGORY_BY_ID[l.categoryId]
  const myOrder = me ? state.orders.find((o) => o.listingId === l.id && o.buyerId === me.id) : undefined
  const mine = me?.id === l.sellerId
  const top = a ? highestBid(a.bids) : undefined
  const angles = lang === 'en' ? ANGLES_EN : ANGLES_FR
  const needLogin = () => { if (!me) { go('/login'); return true } return false }

  return (
    <div className="screen listing">
      {l.status !== 'published' && <div className="banner warn">{l.status === 'review' ? t('En vérification : visible après validation.', 'Under review: visible after approval.') : l.status === 'rejected' ? t('Annonce refusée.', 'Listing rejected.') : l.status === 'reserved' ? t('Réservé : un deal est en cours.', 'Reserved: a deal is in progress.') : l.status === 'sold' ? t('Vendu.', 'Sold.') : l.status}</div>}
      <div className="gallery" style={{ viewTransitionName: `hero-${l.id}` } as CSSProperties}>
        {l.photos.slice(0, cat.photos).map((p, i) => (
          <div className="slide" key={i}>
            <ProductArt seed={l.id} category={l.categoryId} photo={p} angle={i} label={`${l.title} - ${angles[i] ?? ''}`} />
            <span className="angle">{angles[i] ?? ''} · {i + 1}/{Math.min(l.photos.length, cat.photos)}</span>
          </div>
        ))}
      </div>
      {l.hasVideo && <VideoBox />}

      <div className="title-row">
        <h1>{l.title}</h1>
        <span className={l.mode === 'auction' ? 'mode mode-auction inline' : 'mode mode-fixed inline'}>{l.mode === 'auction' ? t('Enchère', 'Auction') : t('Prix ferme', 'Fixed price')}</span>
      </div>
      <div className="price-row">
        {a ? <><Money n={top ? top.amount : l.price} /><span className="muted small">{top ? t('enchère actuelle', 'current bid') : t('prix de départ', 'starting price')}</span></> : <Money n={l.price} />}
      </div>

      <div className="info-card">
        <div><span className="muted">{t('État', 'Condition')}</span><b>{{ new: t('Neuf', 'New'), like_new: t('Comme neuf', 'Like new'), good: t('Bon état', 'Good'), fair: t('État correct', 'Fair') }[l.condition]}</b></div>
        <div><span className="muted">{t('Lieu', 'Place')}</span><b>{l.city}, {l.district}</b></div>
        {cat.fields.map((f) => l.attributes[f.key] ? <div key={f.key}><span className="muted">{f[lang]}</span><b>{l.attributes[f.key]}</b></div> : null)}
      </div>
      <p className="desc">{l.description}</p>

      <Docs l={l} unlocked={!!myOrder || mine} />

      {/* Bloc vendeur */}
      <div className="seller-card">
        <Avatar name={seller.name} />
        <div className="grow">
          <b>{isShop ? shop!.name : seller.name}</b>
          <div className="row gap"><Stars value={seller.rating} count={seller.ratingCount} />{isShop ? <ShopBadge /> : <LevelBadge user={seller} />}</div>
        </div>
        <button className="btn ghost" onClick={() => go(isShop ? `/shop/${shop!.slug}` : `/seller/${seller.id}`)}>
          <Store size={16} /> {isShop ? t('Accéder à la boutique', 'Visit the shop') : t('Voir ses annonces', 'See listings')}
        </button>
      </div>

      {/* Achat / enchère */}
      {l.status === 'published' && !mine && !a && (
        <div className="buy-panel">
          <p className="escrow-note">🔒 {t('L\u2019argent est bloqué jusqu\u2019à la remise.', 'Your money is held until handover.')}</p>
          <button className="btn primary big" onClick={() => { if (!needLogin()) go(`/pay?type=buy&id=${l.id}`) }}>{t('Faire un deal', 'Make a deal')}</button>
          <div className="quick">
            <button className="btn ghost small" onClick={() => { if (!needLogin()) dispatch({ type: 'ask', listingId: l.id, kind: 'photo' }) }}><Camera size={14} /> {t('Demander une photo en plus', 'Ask for another photo')}</button>
            <button className="btn ghost small" onClick={() => { if (!needLogin()) dispatch({ type: 'ask', listingId: l.id, kind: 'invoice' }) }}><FileText size={14} /> {t('Demander la facture', 'Ask for the invoice')}</button>
          </div>
          <p className="muted small">{t('Pas de contact libre avant paiement : pas de négociation hors application.', 'No free contact before payment: no off-app haggling.')}</p>
        </div>
      )}

      {a && (
        <div className="buy-panel">
          {a.status === 'open' && (
            <>
              <div className="row-between"><span>{t('Fin dans', 'Ends in')}</span><Countdown to={a.endsAt} /></div>
              <p className="muted small">{t('Acompte de 50 % du prix de départ', '50 % deposit of the starting price')} : <b>{fcfa(depositFor(a.startPrice))}</b> {a.deposits[me?.id ?? ''] ? t('(déjà bloqué)', '(already held)') : t('(bloqué à ta première enchère)', '(held at your first bid)')}</p>
              {!mine && (
                <div className="bid-row">
                  <input inputMode="numeric" value={amount || ''} onChange={(e) => setAmount(Number(e.target.value.replace(/\D/g, '')))} aria-label={t('Montant de l\u2019enchère', 'Bid amount')} />
                  <button className="btn primary" onClick={() => { if (!needLogin()) dispatch({ type: 'bid', listingId: l.id, amount }) }}>{t('Enchérir', 'Bid')}</button>
                </div>
              )}
              <p className="muted small">{t('Mise minimale', 'Minimum bid')} : {fcfa(min)} ({t('palier +10 %', '+10 % step')})</p>
              <p className="muted small">{t('Si le gagnant ne paie pas le solde sous 24 h : 10 % de l\u2019acompte sont retenus (5 % vendeur, 5 % WeCanDeal).', 'If the winner does not pay within 24 h: 10 % of the deposit is withheld (5 % seller, 5 % WeCanDeal).')}</p>
            </>
          )}
          {a.status === 'awaiting_balance' && (
            <>
              <p><b>{t('Enchère terminée.', 'Auction ended.')}</b></p>
              {me?.id === a.winnerId
                ? <><p className="muted small">{t('Tu es le gagnant. Solde à payer avant la fin du délai de 24 h :', 'You won. Pay the balance before the 24 h deadline:')} <Countdown to={a.balanceDueAt ?? now} /></p>
                    <button className="btn primary big" onClick={() => go(`/pay?type=balance&id=${l.id}`)}>{t('Payer le solde', 'Pay the balance')}</button></>
                : <p className="muted small">{t('Le gagnant dispose de 24 h pour payer le solde.', 'The winner has 24 h to pay the balance.')}</p>}
            </>
          )}
          {a.status === 'no_winner' && (
            <>
              <p><b>{t('Sans vainqueur.', 'No winner.')}</b></p>
              {mine && <button className="btn primary" onClick={() => dispatch({ type: 'relist', listingId: l.id })}>{t('Relancer l\u2019enchère', 'Relist auction')}</button>}
            </>
          )}
          {a.status === 'sold' && <p><b>{t('Enchère conclue.', 'Auction completed.')}</b></p>}
          {a.bids.length > 0 && (
            <ul className="bids">
              {[...a.bids].sort((x, y) => y.amount - x.amount).slice(0, 5).map((b, i) => (
                <li key={b.id}><span>{t('Enchérisseur', 'Bidder')} {String.fromCharCode(65 + (b.userId.charCodeAt(0) % 26))}{b.userId === me?.id ? ` (${t('toi', 'you')})` : ''}</span><b>{fcfa(b.amount)}</b>{i === 0 && a.status === 'open' && <em>{t('en tête', 'leading')}</em>}</li>
              ))}
            </ul>
          )}
        </div>
      )}

      {mine && (
        <div className="buy-panel">
          <h3>{t('Outils vendeur', 'Seller tools')}</h3>
          {seller.role === 'shop' ? <p className="muted small">{t('Visibilité boostée incluse dans ta boutique.', 'Boosted visibility is included in your shop.')}</p> : (
            <div className="boosts">
              {BOOSTS.map((b) => <button key={b.id} className="btn ghost small" onClick={() => dispatch({ type: 'boost', listingId: l.id, boostId: b.id })}>{t('Booster', 'Boost')} {b.id === '24h' ? '24 h' : b.id === '3d' ? t('3 jours', '3 days') : t('7 jours', '7 days')} · {fcfa(b.price)}</button>)}
            </div>
          )}
          <button className="btn ghost small" onClick={() => dispatch({ type: 'withdraw', listingId: l.id })}>{t('Retirer l\u2019annonce', 'Withdraw listing')}</button>
        </div>
      )}

      <div className="scam-banner"><ShieldAlert size={18} /><p>{t('Ne sors jamais de l\u2019application : paiement, échanges et remise se font ici, sinon ton argent n\u2019est plus protégé.', 'Never leave the app: payment, chat and handover happen here, otherwise your money is no longer protected.')}</p></div>

      {!mine && (
        <details className="report">
          <summary><Flag size={14} /> {t('Signaler cette annonce', 'Report this listing')}</summary>
          <select value={reason} onChange={(e) => setReason(e.target.value)}>
            <option value="">{t('Choisis un motif', 'Choose a reason')}</option>
            <option value="fake">{t('Photos ou objet douteux', 'Suspicious photos or item')}</option>
            <option value="contact">{t('Coordonnées cachées', 'Hidden contact details')}</option>
            <option value="prohibited">{t('Article interdit', 'Prohibited item')}</option>
            <option value="other">{t('Autre', 'Other')}</option>
          </select>
          <button className="btn ghost small" disabled={!reason} onClick={() => { if (!needLogin()) dispatch({ type: 'report', listingId: l.id, reason }) }}>{t('Envoyer', 'Send')}</button>
        </details>
      )}
    </div>
  )
}
