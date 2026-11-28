import { Camera, Check, Video } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useGo } from '../hooks'
import { useStore } from '../store/store'
import { ANGLES_EN, ANGLES_FR, CATEGORIES, CATEGORY_BY_ID, DISTRICTS } from '../data/categories'
import { CategoryIcon, ProductArt } from '../components/art'
import { Empty, Money } from '../components/ui'
import { DAY, depositFor, fcfa } from '../domain/rules'
import type { CategoryId, Condition, Listing, SaleMode } from '../domain/types'

interface Draft {
  categoryId: CategoryId | ''
  photos: string[]
  video: boolean
  title: string
  description: string
  condition: Condition
  attributes: Record<string, string>
  imei: string
  invoice: boolean
  papers: boolean
  mode: SaleMode
  price: string
  days: number
  district: string
}

const KEY = 'wecandeal-draft-v1'
const EMPTY: Draft = { categoryId: '', photos: ['', '', '', '', ''], video: false, title: '', description: '', condition: 'good', attributes: {}, imei: '', invoice: false, papers: false, mode: 'fixed', price: '', days: 3, district: DISTRICTS[0] }

function loadDraft(): { step: number; draft: Draft } {
  try { const raw = localStorage.getItem(KEY); if (raw) return JSON.parse(raw) } catch { /* brouillon illisible */ }
  return { step: 1, draft: EMPTY }
}

/** Compresse la photo avant de la garder (économie de données). */
export function fileToDataUrl(file: File, max = 640): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader()
    reader.onerror = () => resolve('sample')
    reader.onload = () => {
      const src = String(reader.result)
      const img = new Image()
      img.onerror = () => resolve(src)
      img.onload = () => {
        try {
          const k = Math.min(1, max / Math.max(img.width, img.height))
          const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k)
          const ctx = c.getContext('2d'); if (!ctx) return resolve(src)
          ctx.drawImage(img, 0, 0, c.width, c.height)
          resolve(c.toDataURL('image/jpeg', 0.7))
        } catch { resolve(src) }
      }
      img.src = src
    }
    reader.readAsDataURL(file)
  })
}

export default function Sell() {
  const { state, me, dispatch, lang, t } = useStore()
  const go = useGo()
  const init = loadDraft()
  const [step, setStep] = useState(init.step)
  const [d, setD] = useState<Draft>(init.draft)
  const [published, setPublished] = useState<string | null>(null)
  useEffect(() => { if (!published) { try { localStorage.setItem(KEY, JSON.stringify({ step, draft: { ...d, photos: d.photos.map((p) => (p.length > 60000 ? 'sample' : p)) } })) } catch { /* quota */ } } }, [step, d, published])

  if (!me) return <div className="screen"><Empty text={t('Connecte-toi pour vendre.', 'Log in to sell.')} /><button className="btn primary" onClick={() => go('/login')}>{t('Se connecter', 'Log in')}</button></div>

  const cat = d.categoryId ? CATEGORY_BY_ID[d.categoryId] : undefined
  const angles = lang === 'en' ? ANGLES_EN : ANGLES_FR
  const set = (p: Partial<Draft>) => setD((x) => ({ ...x, ...p }))
  const price = Number(d.price.replace(/\D/g, '')) || 0

  const valid: Record<number, boolean> = {
    1: !!cat,
    2: d.photos.every(Boolean),
    3: d.video,
    4: d.title.trim().length >= 3 && d.description.trim().length >= 10 && (!cat?.needsImei || (d.imei.length >= 10 && d.invoice)) && (!cat?.needsPapers || d.papers),
    5: price >= 500,
    6: !!d.district,
    7: true,
  }
  const names = [t('Catégorie', 'Category'), t('Photos', 'Photos'), t('Vidéo', 'Video'), t('Détails', 'Details'), t('Mode de vente', 'Sale mode'), t('Lieu', 'Place'), t('Aperçu', 'Preview')]

  const onPhoto = async (i: number, f?: File | null) => {
    if (!f) return
    const url = await fileToDataUrl(f)
    setD((x) => ({ ...x, photos: x.photos.map((p, j) => (j === i ? url : p)) }))
  }

  const publish = () => {
    const id = `l-${Date.now().toString(36)}`
    const listing: Omit<Listing, 'status' | 'createdAt' | 'views' | 'reports'> = {
      id, sellerId: me.id, categoryId: d.categoryId as CategoryId, title: d.title.trim(), description: d.description.trim(), condition: d.condition,
      mode: d.mode, price, city: 'Douala', district: d.district, attributes: d.attributes,
      photos: d.photos.map((p, i) => (p.startsWith('data:') ? p : `sample-${i}`)), hasVideo: d.video, imei: d.imei || undefined, hasInvoice: d.invoice, hasPapers: d.papers,
      auction: d.mode === 'auction' ? { endsAt: Date.now() + state.clock + d.days * DAY, startPrice: price, status: 'open', deposits: {}, bids: [], penalties: [] } : undefined,
    }
    dispatch({ type: 'publish', listing })
    try { localStorage.removeItem(KEY) } catch { /* ignoré */ }
    setPublished(id)
  }

  if (published) {
    const l = state.listings.find((x) => x.id === published)
    return (
      <div className="screen">
        <div className="deal-done"><Check size={60} /><h2>{l?.status === 'rejected' ? t('Annonce refusée', 'Listing rejected') : t('Annonce envoyée', 'Listing sent')}</h2></div>
        <p className="center">{l?.status === 'rejected'
          ? t('Des coordonnées ont été détectées dans ton texte. Retire-les et republie.', 'Contact details were detected in your text. Remove them and republish.')
          : t('Elle est « En vérification » : elle sera visible après contrôle automatique et validation.', 'It is “Under review”: visible after automatic check and approval.')}</p>
        {l?.status === 'review' && (
          <button className="btn ghost" onClick={() => { const me0 = me.id; dispatch({ type: 'login', userId: 'modo' }); dispatch({ type: 'moderate', listingId: published, approve: true }); dispatch({ type: 'login', userId: me0 }) }}>
            {t('Démo : faire valider par la modération', 'Demo: get it approved by moderation')}
          </button>
        )}
        <div className="row gap wrap center"><button className="btn primary" onClick={() => go(`/l/${published}`)}>{t('Voir l\u2019annonce', 'View listing')}</button>
          <button className="btn ghost" onClick={() => { setD(EMPTY); setStep(1); setPublished(null) }}>{t('Nouvelle annonce', 'New listing')}</button></div>
      </div>
    )
  }

  return (
    <div className="screen sell">
      <h1>{t('Vendre', 'Sell')}</h1>
      <ol className="steps" aria-label={t('Étapes', 'Steps')}>{names.map((n, i) => <li key={n} className={i + 1 === step ? 'cur' : i + 1 < step ? 'done' : ''}><span>{i + 1}</span><em>{n}</em></li>)}</ol>
      <p className="muted small">{t('Brouillon enregistré à chaque étape.', 'Draft saved at every step.')}</p>

      {step === 1 && (
        <div className="cat-grid">
          {CATEGORIES.map((c) => <button key={c.id} className={d.categoryId === c.id ? 'cat-tile on' : 'cat-tile'} onClick={() => set({ categoryId: c.id, attributes: {} })}><CategoryIcon id={c.id} size={24} /><span>{c[lang]}</span></button>)}
        </div>
      )}

      {step === 2 && cat && (
        <div>
          <p>{t(`5 photos réelles, une par angle. Le fond est retiré automatiquement (simulation dans le prototype).`, '5 real photos, one per angle. The background is removed automatically (simulated in the prototype).')}</p>
          <div className="photo-grid">
            {d.photos.map((p, i) => (
              <label key={i} className={p ? 'photo-slot filled' : 'photo-slot'}>
                {p ? <ProductArt seed={`draft-${i}`} category={cat.id} photo={p.startsWith('data:') ? p : undefined} label={angles[i]} angle={i} /> : <Camera size={22} />}
                <span>{angles[i]}</span>
                <input type="file" accept="image/*" capture="environment" onChange={(e) => onPhoto(i, e.target.files?.[0])} />
              </label>
            ))}
          </div>
          <button className="btn ghost" onClick={() => set({ photos: ['sample-0', 'sample-1', 'sample-2', 'sample-3', 'sample-4'] })}>{t('Utiliser des photos d\u2019exemple (démo)', 'Use sample photos (demo)')}</button>
        </div>
      )}

      {step === 3 && (
        <div>
          <p>{t('Une vidéo muette de 10 secondes maximum, filmée dans l\u2019application (pas d\u2019import) pour prouver que l\u2019objet existe.', 'A silent video of 10 seconds max, filmed in the app (no import) to prove the item exists.')}</p>
          <label className={d.video ? 'video-slot filled' : 'video-slot'}><Video size={26} /><span>{d.video ? t('Vidéo enregistrée', 'Video recorded') : t('Filmer la vidéo', 'Record the video')}</span>
            <input type="file" accept="video/*" capture="environment" onChange={(e) => { if (e.target.files?.[0]) set({ video: true }) }} /></label>
          <button className="btn ghost" onClick={() => set({ video: true })}>{t('Utiliser une vidéo d\u2019exemple (démo)', 'Use a sample video (demo)')}</button>
          <p className="muted small">{t('Le son est coupé automatiquement. Dans le prototype, un navigateur d\u2019ordinateur ouvre un sélecteur de fichier au lieu de la caméra.', 'Sound is removed automatically. In the prototype, a desktop browser opens a file picker instead of the camera.')}</p>
        </div>
      )}

      {step === 4 && cat && (
        <div className="stack">
          <label className="field">{t('Titre', 'Title')}<input value={d.title} onChange={(e) => set({ title: e.target.value })} maxLength={80} /></label>
          <label className="field">{t('État', 'Condition')}
            <select value={d.condition} onChange={(e) => set({ condition: e.target.value as Condition })}>
              <option value="new">{t('Neuf', 'New')}</option><option value="like_new">{t('Comme neuf', 'Like new')}</option><option value="good">{t('Bon état', 'Good')}</option><option value="fair">{t('État correct', 'Fair')}</option>
            </select></label>
          {cat.fields.map((f) => <label className="field" key={f.key}>{f[lang]}<input value={d.attributes[f.key] ?? ''} onChange={(e) => set({ attributes: { ...d.attributes, [f.key]: e.target.value } })} /></label>)}
          <label className="field">{t('Description', 'Description')}<textarea value={d.description} onChange={(e) => set({ description: e.target.value })} /></label>
          <p className="muted small">{t('Ne mets aucun numéro ni coordonnée : l\u2019annonce serait refusée automatiquement.', 'Do not include any number or contact: the listing would be rejected automatically.')}</p>
          {cat.needsImei && (
            <>
              <label className="field">IMEI<input inputMode="numeric" value={d.imei} onChange={(e) => set({ imei: e.target.value.replace(/\D/g, '').slice(0, 15) })} placeholder="15 chiffres" /></label>
              <label className="check"><input type="checkbox" checked={d.invoice} onChange={(e) => set({ invoice: e.target.checked })} /> {t('J\u2019ai pris la facture en photo', 'I took a photo of the invoice')}</label>
            </>
          )}
          {cat.needsPapers && <label className="check"><input type="checkbox" checked={d.papers} onChange={(e) => set({ papers: e.target.checked })} /> {t('J\u2019ai pris les papiers du véhicule en photo', 'I took a photo of the vehicle papers')}</label>}
          {(cat.needsImei || cat.needsPapers) && <p className="muted small">{t('Les documents seront affichés avec masquage automatique du nom, de l\u2019adresse et d\u2019une partie des numéros.', 'Documents are shown with automatic masking of name, address and part of the numbers.')}</p>}
        </div>
      )}

      {step === 5 && (
        <div className="stack">
          <div className="tabs"><button className={d.mode === 'fixed' ? 'on' : ''} onClick={() => set({ mode: 'fixed' })}>{t('Prix ferme', 'Fixed price')}</button><button className={d.mode === 'auction' ? 'on' : ''} onClick={() => set({ mode: 'auction' })}>{t('Enchère', 'Auction')}</button></div>
          <label className="field">{d.mode === 'fixed' ? t('Prix (FCFA)', 'Price (FCFA)') : t('Prix de départ (FCFA)', 'Starting price (FCFA)')}<input inputMode="numeric" value={d.price} onChange={(e) => set({ price: e.target.value.replace(/\D/g, '') })} /></label>
          {d.mode === 'auction' && (
            <>
              <label className="field">{t('Durée (jours)', 'Duration (days)')}<select value={d.days} onChange={(e) => set({ days: Number(e.target.value) })}>{[1, 2, 3, 5, 7].map((n) => <option key={n} value={n}>{n}</option>)}</select></label>
              <p className="muted small">{t('Acompte demandé aux enchérisseurs', 'Deposit required from bidders')} : {fcfa(depositFor(price))} (50 %). {t('Paliers de +10 %.', '+10 % steps.')}</p>
            </>
          )}
          <p className="muted small">{t('Commission', 'Commission')} : {me.role === 'shop' ? '5 %' : '10 %'} {t('à la vente. Pas de marchandage hors enchère.', 'on sale. No haggling outside auctions.')}</p>
        </div>
      )}

      {step === 6 && (
        <div className="stack">
          <label className="field">{t('Ville', 'City')}<input value="Douala" disabled /></label>
          <label className="field">{t('Quartier', 'District')}<select value={d.district} onChange={(e) => set({ district: e.target.value })}>{DISTRICTS.map((x) => <option key={x}>{x}</option>)}</select></label>
        </div>
      )}

      {step === 7 && cat && (
        <div>
          <div className="info-card">
            <div><span className="muted">{t('Titre', 'Title')}</span><b>{d.title}</b></div>
            <div><span className="muted">{t('Catégorie', 'Category')}</span><b>{cat[lang]}</b></div>
            <div><span className="muted">{t('Vente', 'Sale')}</span><b>{d.mode === 'fixed' ? t('Prix ferme', 'Fixed price') : `${t('Enchère', 'Auction')} · ${d.days} ${t('j', 'd')}`}</b></div>
            <div><span className="muted">{t('Prix', 'Price')}</span><b><Money n={price} /></b></div>
            <div><span className="muted">{t('Lieu', 'Place')}</span><b>Douala, {d.district}</b></div>
            <div><span className="muted">{t('Médias', 'Media')}</span><b>5 {t('photos', 'photos')} + {t('vidéo', 'video')}</b></div>
          </div>
          <p className="muted small">{t('Après publication, l\u2019annonce passe « En vérification » (filtre des numéros cachés) avant d\u2019être visible.', 'After publishing, the listing goes “Under review” (hidden number filter) before being visible.')}</p>
          <button className="btn primary big" onClick={publish} disabled={!me.verified.momo}>{t('Publier', 'Publish')}</button>
          {!me.verified.momo && <p className="muted small">{t('Vérifie ton compte Mobile Money dans ton profil pour publier.', 'Verify your Mobile Money account in your profile to publish.')}</p>}
        </div>
      )}

      <div className="wizard-nav">
        <button className="btn ghost" disabled={step === 1} onClick={() => setStep(step - 1)}>{t('Précédent', 'Back')}</button>
        {step < 7 && <button className="btn primary" disabled={!valid[step]} onClick={() => setStep(step + 1)}>{t('Suivant', 'Next')}</button>}
      </div>
    </div>
  )
}
