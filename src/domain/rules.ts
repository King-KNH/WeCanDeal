import type { Account, Auction, AuctionPenalty, Bid, Condition, LedgerEntry, Listing, Order, User } from './types'

export const SECOND = 1000
export const MINUTE = 60 * SECOND
export const HOUR = 60 * MINUTE
export const DAY = 24 * HOUR

// --- Tarifs et taux validés dans le cahier des charges ---
export const COMMISSION_ORDINARY = 0.1
export const COMMISSION_SHOP = 0.05
export const AGGREGATOR_FEE = 0.02
export const BID_STEP_PERCENT = 10
export const DEPOSIT_RATE = 0.5
export const PENALTY_RATE = 0.1
export const BALANCE_WINDOW = 24 * HOUR
export const AUTO_RELEASE_AFTER = 24 * HOUR
export const SELLER_NO_SHOW_AFTER = 48 * HOUR
export const DISPUTE_MAX = 48 * HOUR
export const SHOP_MONTHLY = 5000
export const SHOP_ANNUAL = 50000
export const FREE_MONTH = 30 * DAY
export const BOOSTS = [
  { id: '24h', price: 500, duration: 24 * HOUR },
  { id: '3d', price: 1200, duration: 3 * DAY },
  { id: '7d', price: 2500, duration: 7 * DAY },
] as const

/** Format monétaire : 25 000 FCFA (espace insécable). */
export function fcfa(n: number): string {
  const s = Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '\u00a0')
  return `${s}\u00a0FCFA`
}

export function commissionRate(shop: boolean): number {
  return shop ? COMMISSION_SHOP : COMMISSION_ORDINARY
}

export function commission(amount: number, shop: boolean): number {
  return Math.round(amount * commissionRate(shop))
}

export function aggregatorFee(amount: number): number {
  return Math.round(amount * AGGREGATOR_FEE)
}

/** Net perçu par la plateforme après frais d'agrégateur. */
export function platformNet(amount: number, shop: boolean): number {
  return commission(amount, shop) - aggregatorFee(amount)
}

export function sellerPayout(amount: number, shop: boolean): number {
  return amount - commission(amount, shop)
}

// --- Enchères ---
export function depositFor(startPrice: number): number {
  return Math.ceil(startPrice * DEPOSIT_RATE)
}

export function highestBid(bids: Bid[]): Bid | undefined {
  return bids.reduce<Bid | undefined>((best, b) => (!best || b.amount > best.amount ? b : best), undefined)
}

/** Montant minimum de la prochaine enchère (palier de +10 %, arrondi à l'unité supérieure). */
export function minNextBid(auction: Pick<Auction, 'startPrice' | 'bids'>): number {
  const top = highestBid(auction.bids)
  if (!top) return auction.startPrice
  // calcul en entiers pour éviter les erreurs d'arrondi des nombres décimaux
  return Math.ceil((top.amount * (100 + BID_STEP_PERCENT)) / 100)
}

export interface PenaltySplit { total: number; seller: number; platform: number; refund: number }

/** Pénalité de 10 % de l'acompte : 5 % au vendeur, 5 % à la plateforme, le reste est rendu. */
export function penaltySplit(deposit: number): PenaltySplit {
  const total = Math.round(deposit * PENALTY_RATE)
  const seller = Math.floor(total / 2)
  const platform = total - seller
  return { total, seller, platform, refund: deposit - total }
}

export type BidResult = { ok: true; amount: number; firstBid: boolean } | { ok: false; error: BidError }
export type BidError = 'closed' | 'own_listing' | 'too_low' | 'sanctioned'

export function validateBid(listing: Listing, user: User, amount: number, now: number): BidResult {
  const a = listing.auction
  if (!a || a.status !== 'open' || now >= a.endsAt) return { ok: false, error: 'closed' }
  if (listing.sellerId === user.id) return { ok: false, error: 'own_listing' }
  if (user.sanctionUntil && user.sanctionUntil > now) return { ok: false, error: 'sanctioned' }
  if (amount < minNextBid(a)) return { ok: false, error: 'too_low' }
  return { ok: true, amount, firstBid: !(user.id in a.deposits) }
}

export interface AuctionEffect {
  auction: Auction
  entries: Omit<LedgerEntry, 'id'>[]
  events: string[]
}

/** Ferme l'enchère si le compte à rebours est terminé. */
export function closeAuctionIfDue(auction: Auction, now: number): AuctionEffect {
  if (auction.status !== 'open' || now < auction.endsAt) return { auction, entries: [], events: [] }
  const top = highestBid(auction.bids)
  if (!top) return { auction: { ...auction, status: 'no_winner' }, entries: [], events: ['no_winner'] }
  return {
    auction: { ...auction, status: 'awaiting_balance', winnerId: top.userId, balanceDueAt: auction.endsAt + BALANCE_WINDOW },
    entries: [],
    events: ['awaiting_balance'],
  }
}

/** Si le gagnant n'a pas payé le solde à temps : pénalité, restitution du reste, bascule vers le suivant. */
export function expireBalanceIfDue(auction: Auction, sellerId: string, now: number): AuctionEffect {
  if (auction.status !== 'awaiting_balance' || !auction.winnerId || !auction.balanceDueAt || now < auction.balanceDueAt) {
    return { auction, entries: [], events: [] }
  }
  const loser = auction.winnerId
  const deposit = auction.deposits[loser] ?? 0
  const split = penaltySplit(deposit)
  const entries: Omit<LedgerEntry, 'id'>[] = []
  const at = auction.balanceDueAt
  if (deposit > 0) {
    entries.push({ at, from: 'escrow', to: `seller:${sellerId}`, amount: split.seller, memo: 'Pénalité d\u2019enchère (5 %)' })
    entries.push({ at, from: 'escrow', to: 'platform', amount: split.platform, memo: 'Pénalité d\u2019enchère (5 %)' })
    entries.push({ at, from: 'escrow', to: `buyer:${loser}`, amount: split.refund, memo: 'Reste de l\u2019acompte rendu' })
  }
  const penalty: AuctionPenalty = {
    userId: loser, depositKept: split.total, sellerShare: split.seller, platformShare: split.platform, refund: split.refund, at,
  }
  const remaining = auction.bids.filter((b) => b.userId !== loser)
  const deposits = { ...auction.deposits }
  delete deposits[loser]
  const next = highestBid(remaining)
  const base = { ...auction, bids: remaining, deposits, penalties: [...auction.penalties, penalty] }
  if (!next) {
    return { auction: { ...base, status: 'no_winner', winnerId: undefined, balanceDueAt: undefined }, entries, events: ['penalty', 'no_winner'] }
  }
  return {
    auction: { ...base, status: 'awaiting_balance', winnerId: next.userId, balanceDueAt: now + BALANCE_WINDOW },
    entries,
    events: ['penalty', 'switch_to_second'],
  }
}

// --- Niveaux de confiance (6 niveaux) ---
export const LEVEL_NAMES = ['Nouveau', 'Actif', 'Confirmé', 'Pro', 'Expert', 'Élite'] as const
export const LEVEL_NAMES_EN = ['New', 'Active', 'Confirmed', 'Pro', 'Expert', 'Elite'] as const

export function computeLevel(u: Pick<User, 'sales' | 'rating' | 'disputes' | 'verified'>): number {
  if (!u.verified.momo) return 1
  const rate = u.sales > 0 ? u.disputes / u.sales : 0
  if (u.sales >= 1000 && rate <= 0.005) return 6
  if (u.sales >= 300 && u.rating >= 4.5 && rate <= 0.02) return 5
  if (u.sales >= 100 && rate <= 0.02) return 4
  if (u.sales >= 30 && u.rating >= 4) return 3
  if (u.sales >= 10) return 2
  return 1
}

// --- Filtre anti-contournement ---
const DIGIT_WORDS = ['zero', 'zéro', 'un', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf',
  'zero', 'one', 'two', 'three', 'four', 'five', 'seven', 'eight', 'nine']
const KEYWORDS = ['whatsapp', 'watsap', 'telegram', 'signal', 'facebook', 'insta', 'wa.me', 'appelle moi', 'appelez moi', 'mon numero', 'mon numéro', 'my number']

export interface FilterResult { blocked: boolean; reasons: string[] }

export function filterContact(text: string): FilterResult {
  const reasons: string[] = []
  const lower = text.toLowerCase()
  const stripped = lower.replace(/[\s.\-_/()+]/g, '')
  if (/\d{8,}/.test(stripped)) reasons.push('phone')
  if (/\d(?:[\s.\-_/()]*\d){7,}/.test(lower)) reasons.push('phone')
  if (/[a-z0-9._-]+\s*(@|\(at\)|arobase)\s*[a-z0-9-]+/.test(lower)) reasons.push('email')
  const words = lower.split(/[^a-zàâçéèêëîïôûùüÿœ]+/).filter(Boolean)
  let run = 0
  let bestRun = 0
  for (const w of words) {
    if (DIGIT_WORDS.includes(w)) { run++; bestRun = Math.max(bestRun, run) } else run = 0
  }
  if (bestRun >= 5) reasons.push('spelled_digits')
  if (KEYWORDS.some((k) => lower.includes(k))) reasons.push('keyword')
  return { blocked: reasons.length > 0, reasons: [...new Set(reasons)] }
}

// --- Code de remise ---
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
export function makeCode(rng: () => number = Math.random): string {
  let out = ''
  for (let i = 0; i < 8; i++) out += CODE_ALPHABET[Math.floor(rng() * CODE_ALPHABET.length)]
  return out
}
export function normalizeCode(s: string): string {
  return s.toUpperCase().replace(/[^A-Z0-9]/g, '')
}

// --- Annonces ---
export function photosRequired(isVehicle: boolean): number { return isVehicle ? 5 : 5 }

export const CONDITIONS: Condition[] = ['new', 'like_new', 'good', 'fair']

// --- Grand livre ---
let entrySeq = 0
export function entry(e: Omit<LedgerEntry, 'id'>): LedgerEntry {
  entrySeq += 1
  return { ...e, id: `L${Date.now().toString(36)}${entrySeq}` }
}

export function balanceOf(entries: LedgerEntry[], account: Account): number {
  return entries.reduce((s, e) => s + (e.to === account ? e.amount : 0) - (e.from === account ? e.amount : 0), 0)
}

export function paymentEntries(order: Pick<Order, 'id' | 'buyerId' | 'amount' | 'paidAt'>): Omit<LedgerEntry, 'id'>[] {
  return [{ at: order.paidAt, orderId: order.id, from: `buyer:${order.buyerId}`, to: 'escrow', amount: order.amount, memo: 'Paiement de l\u2019acheteur' }]
}

export function releaseEntries(order: Pick<Order, 'id' | 'sellerId' | 'amount' | 'shop'>, at: number, amount = order.amount): Omit<LedgerEntry, 'id'>[] {
  const comm = commission(amount, order.shop)
  const fee = Math.min(aggregatorFee(amount), comm)
  return [
    { at, orderId: order.id, from: 'escrow', to: `seller:${order.sellerId}`, amount: amount - comm, memo: 'Libération au vendeur' },
    { at, orderId: order.id, from: 'escrow', to: 'platform', amount: comm, memo: `Commission ${order.shop ? '5' : '10'} %` },
    { at, orderId: order.id, from: 'platform', to: 'aggregator_fees', amount: fee, memo: 'Frais de l\u2019agrégateur (inclus)' },
  ]
}

export function refundEntries(order: Pick<Order, 'id' | 'buyerId'>, amount: number, at: number, memo: string): Omit<LedgerEntry, 'id'>[] {
  return [{ at, orderId: order.id, from: 'escrow', to: `buyer:${order.buyerId}`, amount, memo }]
}
