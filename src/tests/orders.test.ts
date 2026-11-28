import { describe, expect, it } from 'vitest'
import {
  advanceDispute, applyTimeRules, closeOrder, confirmHandover, createOrder, decideDispute, friseStep, isChatOpen,
  openDispute, sellerClaimsDelivered, setMeeting,
} from '../domain/orders'
import { balanceOf, entry, HOUR } from '../domain/rules'
import type { LedgerEntry } from '../domain/types'

const T0 = 1_700_000_000_000
const mk = (amount = 25000, shop = false) =>
  createOrder({ id: 'o1', listingId: 'l1', buyerId: 'b', sellerId: 's', amount, shop, now: T0, rng: () => 0.5 })

function ledger(...groups: { entries: Omit<LedgerEntry, 'id'>[] }[]): LedgerEntry[] {
  return groups.flatMap((g) => g.entries.map(entry))
}

describe('commande : cycle nominal', () => {
  it('démarre messagerie ouverte, argent en séquestre', () => {
    const c = mk()
    expect(c.order.status).toBe('chat_open')
    expect(isChatOpen(c.order)).toBe(true)
    expect(balanceOf(ledger(c), 'escrow')).toBe(25000)
    expect(c.order.code).toHaveLength(8)
  })

  it('un mauvais code est refusé, le bon code libère immédiatement', () => {
    const c = mk()
    expect(confirmHandover(c.order, 'ZZZZZZZZ', T0 + HOUR)).toEqual({ ok: false, error: 'bad_code' })
    const ok = confirmHandover(c.order, c.order.code.toLowerCase(), T0 + HOUR)
    expect(ok.ok).toBe(true)
    if (!ok.ok) return
    expect(ok.order.status).toBe('released')
    expect(ok.order.releaseReason).toBe('code')
    const l = ledger(c, ok)
    expect(balanceOf(l, 'escrow')).toBe(0)
    expect(balanceOf(l, 'seller:s')).toBe(22500)
  })

  it('commission boutique de 5 %', () => {
    const c = mk(25000, true)
    const ok = confirmHandover(c.order, c.order.code, T0 + HOUR)
    if (!ok.ok) throw new Error('attendu ok')
    const l = ledger(c, ok)
    expect(balanceOf(l, 'seller:s')).toBe(23750)
    expect(balanceOf(l, 'platform')).toBe(750)
  })

  it('la frise suit rendez-vous, remise, fonds libérés', () => {
    const c = mk()
    expect(friseStep(c.order)).toBe(0)
    const m = setMeeting(c.order, 'Akwa', T0 + 2 * HOUR)
    expect(m.status).toBe('meeting_set')
    expect(friseStep(m)).toBe(1)
    const ok = confirmHandover(m, m.code, T0 + 3 * HOUR)
    if (!ok.ok) throw new Error('attendu ok')
    expect(friseStep(ok.order)).toBe(3)
    const closed = closeOrder(ok.order, T0 + 4 * HOUR, { stars: 5, comment: 'Top' })
    expect(closed.status).toBe('closed')
    expect(isChatOpen(closed)).toBe(false)
    expect(closed.review?.stars).toBe(5)
  })

  it('on ne peut pas confirmer deux fois la remise', () => {
    const c = mk()
    const ok = confirmHandover(c.order, c.order.code, T0 + HOUR)
    if (!ok.ok) throw new Error('attendu ok')
    expect(confirmHandover(ok.order, c.order.code, T0 + 2 * HOUR)).toEqual({ ok: false, error: 'wrong_status' })
  })
})

describe('règles automatiques de temps', () => {
  it('« J\u2019ai livré » sans code : pas de libération avant 24 h, libération automatique après', () => {
    const c = mk()
    const claimed = sellerClaimsDelivered(c.order, T0 + HOUR)
    expect(applyTimeRules(claimed, T0 + 24 * HOUR).events).toEqual([])
    const r = applyTimeRules(claimed, T0 + 25 * HOUR + 1)
    expect(r.order.status).toBe('released')
    expect(r.order.releaseReason).toBe('auto')
    expect(balanceOf(ledger(c, r), 'escrow')).toBe(0)
  })

  it('vendeur absent : remboursement automatique après 48 h', () => {
    const c = mk()
    expect(applyTimeRules(c.order, T0 + 47 * HOUR).order.status).toBe('chat_open')
    const r = applyTimeRules(c.order, T0 + 48 * HOUR)
    expect(r.order.status).toBe('refunded')
    const l = ledger(c, r)
    expect(balanceOf(l, 'escrow')).toBe(0)
    expect(balanceOf(l, 'buyer:b')).toBe(0)
  })

  it('le délai de 48 h part du rendez-vous s\u2019il est plus tardif que le paiement', () => {
    const c = mk()
    const m = setMeeting(c.order, 'Bonapriso', T0 + 10 * HOUR)
    expect(applyTimeRules(m, T0 + 50 * HOUR).order.status).toBe('meeting_set')
    expect(applyTimeRules(m, T0 + 58 * HOUR).order.status).toBe('refunded')
  })

  it('si le vendeur a déclaré la livraison, pas de remboursement automatique', () => {
    const c = mk()
    const claimed = sellerClaimsDelivered(c.order, T0 + 40 * HOUR)
    expect(applyTimeRules(claimed, T0 + 60 * HOUR).order.status).toBe('chat_open')
  })
})

describe('litiges', () => {
  const disputed = () => {
    const c = mk(25001)
    const d = openDispute(c.order, 'b', 'Objet non conforme', 'd1', T0 + HOUR)
    return { c, d }
  }

  it('ouvre un litige : fonds gelés, messagerie ouverte', () => {
    const { d } = disputed()
    expect(d.status).toBe('disputed')
    expect(d.dispute?.status).toBe('open')
    expect(isChatOpen(d)).toBe(true)
    expect(applyTimeRules(d, T0 + 200 * HOUR).order.status).toBe('disputed')
  })

  it('le dossier avance : preuves demandées puis examen', () => {
    const { d } = disputed()
    expect(advanceDispute(advanceDispute(d, 'evidence'), 'review').dispute?.status).toBe('review')
  })

  it('décision remboursement : séquestre à zéro, acheteur remboursé', () => {
    const { c, d } = disputed()
    const r = decideDispute(d, 'refund', 'ok', T0 + 5 * HOUR)
    expect(r.order.status).toBe('refunded')
    const l = ledger(c, r)
    expect(balanceOf(l, 'escrow')).toBe(0)
    expect(balanceOf(l, 'buyer:b')).toBe(0)
  })

  it('décision paiement au vendeur : séquestre à zéro', () => {
    const { c, d } = disputed()
    const r = decideDispute(d, 'pay_seller', 'ok', T0 + 5 * HOUR)
    expect(r.order.status).toBe('released')
    expect(balanceOf(ledger(c, r), 'escrow')).toBe(0)
  })

  it('décision partage avec montant impair : séquestre à zéro', () => {
    const { c, d } = disputed()
    const r = decideDispute(d, 'split', 'ok', T0 + 5 * HOUR)
    const l = ledger(c, r)
    expect(balanceOf(l, 'escrow')).toBe(0)
    expect(balanceOf(l, 'buyer:b')).toBe(-25001 + 12500)
  })
})
