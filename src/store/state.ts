import type { LedgerEntry, Listing, Notice, Order, Settings, Shop, User } from '../domain/types'

export interface Toast { id: number; key: string; kind: 'ok' | 'err' | 'info'; arg?: string }

export interface AuditLine { id: string; at: number; who: string; what: string }

export interface State {
  users: User[]
  shops: Shop[]
  listings: Listing[]
  orders: Order[]
  ledger: LedgerEntry[]
  notices: Notice[]
  reports: { id: string; listingId: string; byUserId: string; reason: string; at: number; handled: boolean }[]
  blocked: { id: string; orderId: string; userId: string; text: string; reasons: string[]; at: number }[]
  favorites: Record<string, string[]>
  searches: Record<string, string[]>
  meId: string | null
  clock: number // décalage de temps de démonstration, en millisecondes
  settings: Settings
  toast: Toast | null
  seq: number
  seenSplash: boolean
  audit: AuditLine[]
}
