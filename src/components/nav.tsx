import { Bell, Heart, Search } from 'lucide-react'
import { Handshake, Home, LayoutGrid, Plus, Store, User as UserIcon, ReceiptText } from 'lucide-react'
import { useEffect, useRef, useState, type PointerEvent as RPointerEvent } from 'react'
import { useLocation } from 'react-router'
import { useGo } from '../hooks'
import { useStore } from '../store/store'

export function Wordmark({ small = false }: { small?: boolean }) {
  return (
    <span className={small ? 'wordmark wm-small' : 'wordmark'} aria-label="WeCanDeal">
      <span className="wm-we">We</span><span className="wm-can">Can</span><span className="wm-deal">Deal</span>
    </span>
  )
}

export function TopBar() {
  const { state, me, t } = useStore()
  const go = useGo()
  const [hidden, setHidden] = useState(false)
  const last = useRef(0)
  useEffect(() => {
    const onScroll = () => {
      const y = window.scrollY
      setHidden(y > last.current && y > 80)
      last.current = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])
  const unread = me ? state.notices.filter((n) => n.userId === me.id && !n.read).length : 0
  return (
    <header className={hidden ? 'topbar hide' : 'topbar'}>
      <button className="plain" onClick={() => go('/')} aria-label={t('Accueil', 'Home')}><Wordmark /></button>
      <div className="top-actions">
        <button className="icon-btn" onClick={() => go('/search')} aria-label={t('Rechercher', 'Search')}><Search size={20} /></button>
        <button className="icon-btn" onClick={() => go('/favorites')} aria-label={t('Favoris', 'Favorites')}><Heart size={20} /></button>
        <button className="icon-btn" onClick={() => go('/notifications')} aria-label={t('Notifications', 'Notifications')}>
          <Bell size={20} />{unread > 0 && <span className="dot-badge">{unread > 9 ? '9+' : unread}</span>}
        </button>
      </div>
    </header>
  )
}

interface Item { path: string; match: (p: string) => boolean; label: string; icon: typeof Home; primary?: boolean }

export function useNavItems(): Item[] {
  const { me, t } = useStore()
  const shop = me?.role === 'shop'
  const items: Item[] = [
    { path: '/', match: (p) => p === '/', label: t('Accueil', 'Home'), icon: Home },
    shop
      ? { path: '/myshop', match: (p) => p.startsWith('/myshop'), label: t('Ma boutique', 'My shop'), icon: Store }
      : { path: '/search?cats=1', match: (p) => p.startsWith('/search'), label: t('Catégories', 'Categories'), icon: LayoutGrid },
    { path: '/sell', match: (p) => p.startsWith('/sell'), label: t('Vendre', 'Sell'), icon: Plus, primary: true },
    { path: '/deals', match: (p) => p.startsWith('/deal'), label: t('Mes deals', 'My deals'), icon: ReceiptText },
    { path: '/me', match: (p) => p.startsWith('/me') || p.startsWith('/login'), label: t('Profil', 'Profile'), icon: UserIcon },
  ]
  return items
}

const POS_KEY = 'wecandeal-nav-pos'
const R = 148

export function RadialNav() {
  const items = useNavItems()
  const { state, me, t } = useStore()
  const go = useGo()
  const loc = useLocation()
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState<{ side: 'left' | 'right'; y: number }>(() => {
    try { const raw = localStorage.getItem(POS_KEY); if (raw) return JSON.parse(raw) } catch { /* position par défaut */ }
    return { side: 'right', y: Math.max(160, (typeof window !== 'undefined' ? window.innerHeight : 700) - 130) }
  })
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null)
  const start = useRef<{ x: number; y: number; moved: boolean } | null>(null)
  const pending = me ? state.orders.filter((o) => (o.buyerId === me.id || o.sellerId === me.id) && ['chat_open', 'meeting_set', 'disputed'].includes(o.status)).length : 0
  const unread = me ? state.notices.filter((n) => n.userId === me.id && !n.read).length : 0

  useEffect(() => { setOpen(false) }, [loc.pathname, loc.search])
  useEffect(() => { try { localStorage.setItem(POS_KEY, JSON.stringify(pos)) } catch { /* ignoré */ } }, [pos])

  const onDown = (e: RPointerEvent<HTMLButtonElement>) => {
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId)
    start.current = { x: e.clientX, y: e.clientY, moved: false }
  }
  const onMove = (e: RPointerEvent<HTMLButtonElement>) => {
    const s = start.current; if (!s) return
    if (Math.abs(e.clientX - s.x) + Math.abs(e.clientY - s.y) > 8) s.moved = true
    if (s.moved) setDrag({ x: e.clientX, y: e.clientY })
  }
  const onUp = (e: RPointerEvent<HTMLButtonElement>) => {
    const s = start.current; start.current = null
    if (s?.moved) {
      const w = window.innerWidth; const h = window.innerHeight
      setPos({ side: e.clientX < w / 2 ? 'left' : 'right', y: Math.min(h - 80, Math.max(90, e.clientY)) })
      setDrag(null)
    } else {
      setDrag(null); setOpen((o) => !o)
    }
  }

  const dx = pos.side === 'right' ? -1 : 1
  const dy = pos.y < 240 ? 1 : -1
  const style = drag
    ? { left: drag.x - 28, top: drag.y - 28, right: 'auto' as const }
    : pos.side === 'right' ? { right: 14, top: pos.y - 28 } : { left: 14, top: pos.y - 28 }

  return (
    <>
      {open && <div className="radial-scrim" onClick={() => setOpen(false)} aria-hidden="true" />}
      <div className={`radial side-${pos.side} ${open ? 'open' : ''}`} style={style}>
        {items.map((it, i) => {
          const th = (Math.PI / 2) * (i / (items.length - 1))
          const x = dx * R * Math.cos(th); const y = dy * R * Math.sin(th)
          const active = it.match(loc.pathname)
          const Icon = it.icon
          return (
            <button key={it.path} className={`radial-item ${active ? 'active' : ''} ${it.primary ? 'primary' : ''}`}
              style={{
                transform: open ? `translate(${x}px, ${y}px)` : 'translate(0,0) scale(0.4)', transitionDelay: open ? `${i * 28}ms` : '0ms',
                ['--lx' as string]: `${dx * Math.cos(th) * 64}px`, ['--ly' as string]: `${dy * Math.sin(th) * 36}px`,
              }}
              onClick={() => { setOpen(false); go(it.path) }} tabIndex={open ? 0 : -1} aria-hidden={!open} aria-label={it.label}>
              <Icon size={20} /><span>{it.label}</span>
              {it.path === '/deals' && pending > 0 && <i className="mini-badge">{pending}</i>}
            </button>
          )
        })}
        <button className="radial-main" onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen((o) => !o) } if (e.key === 'Escape') setOpen(false) }}
          aria-label={t('Menu de navigation', 'Navigation menu')} aria-expanded={open}>
          <Handshake size={26} />
          {unread + pending > 0 && !open && <i className="mini-badge">{unread + pending}</i>}
        </button>
      </div>
    </>
  )
}

export function ClassicNav() {
  const items = useNavItems()
  const go = useGo()
  const loc = useLocation()
  return (
    <nav className="classic-nav" aria-label="Navigation">
      {items.map((it) => {
        const Icon = it.icon
        return (
          <button key={it.path} className={`${it.match(loc.pathname) ? 'active' : ''} ${it.primary ? 'primary' : ''}`} onClick={() => go(it.path)}>
            <Icon size={it.primary ? 24 : 20} /><span>{it.label}</span>
          </button>
        )
      })}
    </nav>
  )
}
