import { Check, ShieldCheck, Star } from 'lucide-react'
import type { ReactNode } from 'react'
import { useStore, useNow } from '../store/store'
import { LEVEL_NAMES, LEVEL_NAMES_EN, computeLevel, fcfa } from '../domain/rules'
import type { Order, User } from '../domain/types'
import { friseStep } from '../domain/orders'

export function Money({ n }: { n: number }) { return <span className="money">{fcfa(n)}</span> }

export function Stars({ value, count }: { value: number; count?: number }) {
  if (!count) return <span className="muted small">Nouveau</span>
  return <span className="stars" aria-label={`${value} sur 5`}><Star size={13} fill="currentColor" /> {value.toFixed(1)} <span className="muted">({count})</span></span>
}

export function LevelBadge({ user }: { user: User }) {
  const { lang } = useStore()
  const lvl = computeLevel(user)
  const names = lang === 'en' ? LEVEL_NAMES_EN : LEVEL_NAMES
  return <span className={`level level-${lvl}`} title={`Niveau ${lvl}`}>N{lvl} {names[lvl - 1]}</span>
}

export function ShopBadge() {
  const { t } = useStore()
  return <span className="badge badge-shop"><ShieldCheck size={12} /> {t('Boutiquier', 'Shop')}</span>
}

export function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const initials = name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase()
  const hue = [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 360, 0)
  return <span className="avatar" style={{ width: size, height: size, background: `hsl(${hue} 45% 32%)`, fontSize: size * 0.38 }}>{initials}</span>
}

export function formatDuration(ms: number): string {
  if (ms <= 0) return '0 s'
  const s = Math.floor(ms / 1000)
  const d = Math.floor(s / 86400); const h = Math.floor((s % 86400) / 3600); const m = Math.floor((s % 3600) / 60); const sec = s % 60
  if (d > 0) return `${d} j ${h} h`
  if (h > 0) return `${h} h ${String(m).padStart(2, '0')} min`
  return `${m} min ${String(sec).padStart(2, '0')} s`
}

export function Countdown({ to, urgentUnderMs = 3600_000 }: { to: number; urgentUnderMs?: number }) {
  const now = useNow()
  const left = to - now
  return <span className={left < urgentUnderMs ? 'countdown urgent' : 'countdown'}>{formatDuration(left)}</span>
}

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="section">
      <div className="section-head"><h2>{title}</h2>{action}</div>
      {children}
    </section>
  )
}

export function Empty({ text }: { text: string }) { return <p className="empty">{text}</p> }

export function Frise({ order }: { order: Order }) {
  const { t } = useStore()
  const step = friseStep(order)
  const labels = [t('Payée', 'Paid'), t('Rendez-vous', 'Meeting'), t('Remise', 'Handover'), t('Fonds libérés', 'Funds released')]
  const bad = order.status === 'refunded' || order.status === 'cancelled' || order.status === 'disputed'
  return (
    <ol className={`frise ${bad ? 'frise-bad' : ''}`} aria-label={t('Étapes du deal', 'Deal steps')}>
      {labels.map((l, i) => (
        <li key={l} className={i <= step ? 'done' : ''}>
          <span className="dot">{i <= step ? <Check size={12} strokeWidth={3} /> : null}</span>
          <span className="lbl">{l}</span>
        </li>
      ))}
    </ol>
  )
}

export function StatusPill({ order }: { order: Order }) {
  const { t } = useStore()
  const map: Record<Order['status'], [string, string, string]> = {
    paid: ['Payée', 'Paid', 'ok'], chat_open: ['Messagerie ouverte', 'Chat open', 'ok'], meeting_set: ['Rendez-vous fixé', 'Meeting set', 'ok'],
    handover_confirmed: ['Remise confirmée', 'Handover confirmed', 'ok'], released: ['Fonds libérés', 'Funds released', 'ok'],
    closed: ['Clôturée', 'Closed', 'muted'], cancelled: ['Annulée', 'Cancelled', 'bad'], refunded: ['Remboursée', 'Refunded', 'bad'], disputed: ['En litige', 'Disputed', 'bad'],
  }
  const [fr, en, kind] = map[order.status]
  return <span className={`pill pill-${kind}`}>{t(fr, en)}</span>
}
