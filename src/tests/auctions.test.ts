import { describe, expect, it } from 'vitest'
import { BALANCE_WINDOW, HOUR, balanceOf, closeAuctionIfDue, entry, expireBalanceIfDue, minNextBid, validateBid } from '../domain/rules'
import type { Auction, Listing, User } from '../domain/types'

const T0 = 1_700_000_000_000
const auction = (over: Partial<Auction> = {}): Auction => ({
  endsAt: T0 + 48 * HOUR, startPrice: 20000, status: 'open', deposits: {}, bids: [], penalties: [], ...over,
})
const user = (id: string, over: Partial<User> = {}): User => ({
  id, name: id, email: '', phone: '', district: '', role: 'user', verified: { momo: true, identity: false },
  sales: 0, purchases: 0, rating: 0, ratingCount: 0, disputes: 0, freeMonthUsed: false, ...over,
})
const listing = (a: Auction): Listing => ({
  id: 'l', sellerId: 's', categoryId: 'phones', title: 't', description: '', condition: 'good', mode: 'auction', price: a.startPrice,
  city: 'Douala', district: 'Akwa', status: 'published', attributes: {}, photos: [], hasVideo: true, hasInvoice: true, hasPapers: false,
  createdAt: T0, views: 0, reports: 0, auction: a,
})

describe('enchères : paliers', () => {
  it('première mise au prix de départ, puis +10 %', () => {
    expect(minNextBid(auction())).toBe(20000)
    const a = auction({ bids: [{ id: '1', userId: 'a', amount: 20000, at: T0 }] })
    expect(minNextBid(a)).toBe(22000)
    const b = auction({ bids: [{ id: '1', userId: 'a', amount: 20000, at: T0 }, { id: '2', userId: 'b', amount: 22000, at: T0 }] })
    expect(minNextBid(b)).toBe(24200)
  })
  it('refuse une mise trop basse, la propre annonce, une enchère fermée ou un compte sanctionné', () => {
    const a = auction({ bids: [{ id: '1', userId: 'a', amount: 20000, at: T0 }] })
    const l = listing(a)
    expect(validateBid(l, user('b'), 21000, T0)).toEqual({ ok: false, error: 'too_low' })
    expect(validateBid(l, user('s'), 30000, T0)).toEqual({ ok: false, error: 'own_listing' })
    expect(validateBid(l, user('b'), 30000, T0 + 49 * HOUR)).toEqual({ ok: false, error: 'closed' })
    expect(validateBid(l, user('b', { sanctionUntil: T0 + HOUR }), 30000, T0)).toEqual({ ok: false, error: 'sanctioned' })
    expect(validateBid(l, user('b'), 22000, T0)).toEqual({ ok: true, amount: 22000, firstBid: true })
  })
})

describe('enchères : clôture, pénalité et bascule', () => {
  const bids = [
    { id: '1', userId: 'a', amount: 20000, at: T0 },
    { id: '2', userId: 'b', amount: 22000, at: T0 + HOUR },
    { id: '3', userId: 'c', amount: 24200, at: T0 + 2 * HOUR },
  ]
  const base = auction({ bids, deposits: { a: 10000, b: 10000, c: 10000 } })

  it('ne ferme pas avant la fin', () => {
    expect(closeAuctionIfDue(base, T0 + 47 * HOUR).auction.status).toBe('open')
  })
  it('ferme avec le meilleur enchérisseur et 24 h pour payer le solde', () => {
    const r = closeAuctionIfDue(base, base.endsAt)
    expect(r.auction.status).toBe('awaiting_balance')
    expect(r.auction.winnerId).toBe('c')
    expect(r.auction.balanceDueAt).toBe(base.endsAt + BALANCE_WINDOW)
  })
  it('sans enchère : sans vainqueur', () => {
    expect(closeAuctionIfDue(auction(), T0 + 49 * HOUR).auction.status).toBe('no_winner')
  })
  it('défaillance du gagnant : pénalité 10 %, reste rendu, bascule vers le deuxième', () => {
    const closed = closeAuctionIfDue(base, base.endsAt).auction
    expect(expireBalanceIfDue(closed, 's', closed.balanceDueAt! - 1).events).toEqual([])
    const r = expireBalanceIfDue(closed, 's', closed.balanceDueAt!)
    expect(r.events).toEqual(['penalty', 'switch_to_second'])
    expect(r.auction.winnerId).toBe('b')
    expect(r.auction.penalties[0]).toMatchObject({ userId: 'c', depositKept: 1000, sellerShare: 500, platformShare: 500, refund: 9000 })
    expect(r.auction.balanceDueAt).toBe(closed.balanceDueAt! + BALANCE_WINDOW)
    const l = [entry({ at: 0, from: 'buyer:c', to: 'escrow', amount: 10000, memo: 'acompte' }), ...r.entries.map(entry)]
    expect(balanceOf(l, 'escrow')).toBe(0)
    expect(balanceOf(l, 'seller:s')).toBe(500)
    expect(balanceOf(l, 'platform')).toBe(500)
    expect(balanceOf(l, 'buyer:c')).toBe(-1000)
  })
  it('si tous les gagnants successifs échouent : sans vainqueur', () => {
    const one = auction({ bids: [bids[0]], deposits: { a: 10000 } })
    const closed = closeAuctionIfDue(one, one.endsAt).auction
    const r = expireBalanceIfDue(closed, 's', closed.balanceDueAt!)
    expect(r.auction.status).toBe('no_winner')
    expect(r.events).toEqual(['penalty', 'no_winner'])
  })
})
