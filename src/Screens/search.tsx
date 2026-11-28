import { BellPlus, SlidersHorizontal } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { useGo } from '../hooks'
import { useNow, useStore } from '../store/store'
import { CATEGORIES, DISTRICTS } from '../data/categories'
import { ListingCard } from '../components/listing-card'
import { CategoryIcon } from '../components/art'
import { Empty } from '../components/ui'
import { computeLevel } from '../domain/rules'
import { rankListings, visibleListings } from './home'

export default function Search() {
  const { state, me, dispatch, lang, t } = useStore()
  const go = useGo()
  const now = useNow(30000)
  const [params, setParams] = useSearchParams()
  const [open, setOpen] = useState(false)
  const q = params.get('q') ?? ''
  const c = params.get('c') ?? ''
  const d = params.get('d') ?? ''
  const mode = params.get('m') ?? ''
  const min = Number(params.get('min') ?? 0)
  const max = Number(params.get('max') ?? 0)
  const lvl = Number(params.get('lvl') ?? 0)
  const showCats = params.get('cats') === '1' && !c && !q

  const set = (k: string, v: string) => {
    const next = new URLSearchParams(params)
    if (v) next.set(k, v); else next.delete(k)
    next.delete('cats')
    setParams(next, { replace: true })
  }

  const results = useMemo(() => {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean)
    const list = visibleListings(state.listings).filter((l) => {
      if (c && l.categoryId !== c) return false
      if (d && l.district !== d) return false
      if (mode && l.mode !== mode) return false
      if (min && l.price < min) return false
      if (max && l.price > max) return false
      if (lvl) {
        const s = state.users.find((u) => u.id === l.sellerId)
        if (!s || computeLevel(s) < lvl) return false
      }
      if (words.length) {
        const hay = `${l.title} ${l.description} ${Object.values(l.attributes).join(' ')}`.toLowerCase()
        if (!words.every((w) => hay.includes(w))) return false
      }
      return true
    })
    return rankListings(list, now)
  }, [state.listings, state.users, q, c, d, mode, min, max, lvl, now])

  if (showCats) {
    return (
      <div className="screen">
        <h1>{t('Catégories', 'Categories')}</h1>
        <div className="cat-grid">
          {CATEGORIES.map((cat) => (
            <button key={cat.id} className="cat-tile" onClick={() => go(`/search?c=${cat.id}`)}>
              <CategoryIcon id={cat.id} size={26} /><span>{cat[lang]}</span>
            </button>
          ))}
        </div>
      </div>
    )
  }

  const saved = me ? (state.searches[me.id] ?? []) : []
  return (
    <div className="screen">
      <div className="searchbar">
        <input value={q} onChange={(e) => set('q', e.target.value)} placeholder={t('Rechercher…', 'Search…')} aria-label={t('Recherche', 'Search')} />
        <button className="icon-btn" onClick={() => setOpen((o) => !o)} aria-label={t('Filtres', 'Filters')}><SlidersHorizontal size={18} /></button>
      </div>
      {open && (
        <div className="filters">
          <label>{t('Catégorie', 'Category')}
            <select value={c} onChange={(e) => set('c', e.target.value)}>
              <option value="">{t('Toutes', 'All')}</option>
              {CATEGORIES.map((x) => <option key={x.id} value={x.id}>{x[lang]}</option>)}
            </select>
          </label>
          <label>{t('Quartier', 'District')}
            <select value={d} onChange={(e) => set('d', e.target.value)}>
              <option value="">{t('Tous', 'All')}</option>
              {DISTRICTS.map((x) => <option key={x} value={x}>{x}</option>)}
            </select>
          </label>
          <label>{t('Mode de vente', 'Sale mode')}
            <select value={mode} onChange={(e) => set('m', e.target.value)}>
              <option value="">{t('Tous', 'All')}</option>
              <option value="fixed">{t('Prix ferme', 'Fixed price')}</option>
              <option value="auction">{t('Enchère', 'Auction')}</option>
            </select>
          </label>
          <div className="two">
            <label>{t('Prix min', 'Min price')}<input inputMode="numeric" value={min || ''} onChange={(e) => set('min', e.target.value.replace(/\D/g, ''))} /></label>
            <label>{t('Prix max', 'Max price')}<input inputMode="numeric" value={max || ''} onChange={(e) => set('max', e.target.value.replace(/\D/g, ''))} /></label>
          </div>
          <label>{t('Niveau minimum du vendeur', 'Minimum seller level')}
            <select value={lvl || ''} onChange={(e) => set('lvl', e.target.value)}>
              <option value="">{t('Tous', 'All')}</option>
              {[2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>N{n}+</option>)}
            </select>
          </label>
        </div>
      )}
      <div className="row-between">
        <p className="muted small">{results.length} {t('résultat(s)', 'result(s)')}</p>
        <button className="link-btn" onClick={() => { if (!me) go('/login'); else dispatch({ type: 'saveSearch', q: q || (c ? (CATEGORIES.find((x) => x.id === c)?.[lang] ?? c) : '') }) }}>
          <BellPlus size={14} /> {t('M\u2019alerter', 'Alert me')}
        </button>
      </div>
      {saved.length > 0 && <div className="chips">{saved.map((s) => <span key={s} className="chip static">{s}<button className="x" onClick={() => dispatch({ type: 'deleteSearch', q: s })} aria-label="Supprimer">×</button></span>)}</div>}
      {results.length === 0 ? <Empty text={t('Aucun deal pour l\u2019instant', 'No deals yet')} /> : <div className="grid">{results.map((l) => <ListingCard key={l.id} l={l} />)}</div>}
    </div>
  )
}
