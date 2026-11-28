import type { DisputeDecision, LedgerEntry, Order } from './types'
import {
  AUTO_RELEASE_AFTER, SELLER_NO_SHOW_AFTER, makeCode, normalizeCode, paymentEntries, refundEntries, releaseEntries,
} from './rules'

export type Entries = Omit<LedgerEntry, 'id'>[]
export interface OrderEffect { order: Order; entries: Entries; events: string[] }

export const ACTIVE_STATUSES: Order['status'][] = ['chat_open', 'meeting_set', 'handover_confirmed', 'disputed']

export function isChatOpen(o: Order): boolean {
  return o.status !== 'closed' && o.status !== 'cancelled' && o.status !== 'refunded'
}

export function createOrder(p: {
  id: string; listingId: string; buyerId: string; sellerId: string; amount: number; shop: boolean; now: number; rng?: () => number
}): OrderEffect {
  const order: Order = {
    id: p.id, listingId: p.listingId, buyerId: p.buyerId, sellerId: p.sellerId, amount: p.amount, shop: p.shop,
    status: 'chat_open', paidAt: p.now, code: makeCode(p.rng), messages: [],
  }
  return { order, entries: paymentEntries(order), events: ['paid', 'chat_open'] }
}

export function setMeeting(o: Order, place: string, at: number): Order {
  if (o.status !== 'chat_open' && o.status !== 'meeting_set') return o
  return { ...o, status: 'meeting_set', meeting: { place, at } }
}

export function sellerClaimsDelivered(o: Order, now: number): Order {
  if (o.status !== 'chat_open' && o.status !== 'meeting_set') return o
  return { ...o, sellerClaimedAt: now }
}

function release(o: Order, now: number, reason: 'code' | 'auto' | 'dispute'): OrderEffect {
  const next: Order = { ...o, status: 'released', confirmedAt: o.confirmedAt ?? now, releasedAt: now, releaseReason: reason }
  return { order: next, entries: releaseEntries(o, now), events: ['released'] }
}

export type HandoverResult = (OrderEffect & { ok: true }) | { ok: false; error: 'bad_code' | 'wrong_status' }

/** Le vendeur saisit le code de l'acheteur : les fonds sont libérés immédiatement. */
export function confirmHandover(o: Order, input: string, now: number): HandoverResult {
  if (o.status !== 'chat_open' && o.status !== 'meeting_set') return { ok: false, error: 'wrong_status' }
  if (normalizeCode(input) !== normalizeCode(o.code)) return { ok: false, error: 'bad_code' }
  return { ok: true, ...release(o, now, 'code') }
}

/** Libération ou remboursement automatiques selon le temps écoulé. */
export function applyTimeRules(o: Order, now: number): OrderEffect {
  if (o.status !== 'chat_open' && o.status !== 'meeting_set') return { order: o, entries: [], events: [] }
  if (o.sellerClaimedAt !== undefined) {
    if (now >= o.sellerClaimedAt + AUTO_RELEASE_AFTER) {
      const at = o.sellerClaimedAt + AUTO_RELEASE_AFTER
      return release(o, at, 'auto')
    }
    return { order: o, entries: [], events: [] }
  }
  const base = Math.max(o.paidAt, o.meeting?.at ?? o.paidAt)
  const due = base + SELLER_NO_SHOW_AFTER
  if (now >= due) {
    const next: Order = { ...o, status: 'refunded', refundedAt: due }
    return { order: next, entries: refundEntries(o, o.amount, due, 'Remboursement automatique (vendeur absent)'), events: ['refunded'] }
  }
  return { order: o, entries: [], events: [] }
}

export function closeOrder(o: Order, now: number, review?: { stars: number; comment: string }): Order {
  if (o.status !== 'released') return o
  return { ...o, status: 'closed', closedAt: now, review: review ? { ...review, at: now } : o.review }
}

export function openDispute(o: Order, userId: string, reason: string, id: string, now: number): Order {
  if (o.status !== 'chat_open' && o.status !== 'meeting_set') return o
  return { ...o, status: 'disputed', dispute: { id, openedBy: userId, reason, openedAt: now, status: 'open' } }
}

export function advanceDispute(o: Order, status: 'evidence' | 'review'): Order {
  if (!o.dispute || o.dispute.status === 'decided') return o
  return { ...o, dispute: { ...o.dispute, status } }
}

export function decideDispute(o: Order, decision: DisputeDecision, note: string, now: number): OrderEffect {
  if (o.status !== 'disputed' || !o.dispute) return { order: o, entries: [], events: [] }
  const dispute = { ...o.dispute, status: 'decided' as const, decision, note, decidedAt: now }
  if (decision === 'refund') {
    return {
      order: { ...o, status: 'refunded', refundedAt: now, dispute },
      entries: refundEntries(o, o.amount, now, 'Remboursement décidé en litige'),
      events: ['refunded'],
    }
  }
  if (decision === 'pay_seller') {
    const r = release({ ...o, dispute }, now, 'dispute')
    return { ...r, order: { ...r.order, dispute } }
  }
  // partage : moitié remboursée, moitié libérée au vendeur (avec commission sur sa moitié)
  const half = Math.floor(o.amount / 2)
  const rest = o.amount - half
  const next: Order = { ...o, status: 'released', confirmedAt: now, releasedAt: now, releaseReason: 'dispute', dispute }
  return {
    order: next,
    entries: [...refundEntries(o, half, now, 'Partage : moitié remboursée'), ...releaseEntries(o, now, rest)],
    events: ['released', 'split'],
  }
}

/** Étape de la frise (0 à 3) pour l'affichage : Payée, Rendez-vous, Remise, Fonds libérés. */
export function friseStep(o: Order): number {
  switch (o.status) {
    case 'chat_open': return 0
    case 'meeting_set': return 1
    case 'handover_confirmed': return 2
    case 'released': case 'closed': return 3
    default: return o.meeting ? 1 : 0
  }
}
