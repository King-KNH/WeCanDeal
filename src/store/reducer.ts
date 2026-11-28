import type { DisputeDecision, Listing, Order, Shop, User } from '../domain/types'
import {
  BOOSTS, DAY, FREE_MONTH, SHOP_ANNUAL, SHOP_MONTHLY, closeAuctionIfDue, depositFor, entry, expireBalanceIfDue, filterContact,
  highestBid, makeCode, validateBid,
} from '../domain/rules'
import {
  advanceDispute, applyTimeRules, closeOrder, confirmHandover, createOrder, decideDispute, openDispute, setMeeting,
  sellerClaimsDelivered, type OrderEffect,
} from '../domain/orders'
import { seedState } from '../data/seed'
import type { State } from './state'

type A<T extends string, P = object> = { type: T; now?: number } & P

export type Action =
  | A<'login', { userId: string }>
  | A<'logout'>
  | A<'reset'>
  | A<'seenSplash'>
  | A<'settings', { patch: Partial<State['settings']> }>
  | A<'toggleFav', { listingId: string }>
  | A<'saveSearch', { q: string }>
  | A<'deleteSearch', { q: string }>
  | A<'tick'>
  | A<'timeTravel', { ms: number }>
  | A<'buy', { listingId: string; orderId: string }>
  | A<'bid', { listingId: string; amount: number }>
  | A<'payBalance', { listingId: string; orderId: string }>
  | A<'setMeeting', { orderId: string; place: string; at: number }>
  | A<'claim', { orderId: string }>
  | A<'confirm', { orderId: string; code: string }>
  | A<'message', { orderId: string; text: string }>
  | A<'close', { orderId: string; stars: number; comment: string }>
  | A<'dispute', { orderId: string; reason: string }>
  | A<'disputeAdvance', { orderId: string; status: 'evidence' | 'review' }>
  | A<'disputeDecide', { orderId: string; decision: DisputeDecision; note: string }>
  | A<'publish', { listing: Omit<Listing, 'status' | 'createdAt' | 'views' | 'reports'> }>
  | A<'moderate', { listingId: string; approve: boolean }>
  | A<'report', { listingId: string; reason: string }>
  | A<'handleReport', { id: string }>
  | A<'withdraw', { listingId: string }>
  | A<'relist', { listingId: string }>
  | A<'createShop', { name: string; description: string }>
  | A<'subscribe', { plan: 'monthly' | 'annual' }>
  | A<'boost', { listingId: string; boostId: '24h' | '3d' | '7d' }>
  | A<'verify', { kind: 'momo' | 'identity' }>
  | A<'readNotices'>
  | A<'proof', { orderId: string }>
  | A<'ask', { listingId: string; kind: 'photo' | 'invoice' }>
  | A<'updateShop', { name: string; description: string }>

const BAN_DAYS = 3

export function shopActive(s: State, userId: string, now: number): boolean {
  const u = s.users.find((x) => x.id === userId)
  const shop = u?.shopId ? s.shops.find((x) => x.id === u.shopId) : undefined
  return !!shop && !!shop.endsAt && shop.endsAt > now
}

export function reducer(prev: State, a: Action): State {
  const s = structuredClone(prev) as State
  const now = a.now ?? Date.now() + s.clock
  const me: User | undefined = s.users.find((u) => u.id === s.meId)

  const user = (id: string) => s.users.find((u) => u.id === id)
  const listing = (id: string) => s.listings.find((l) => l.id === id)
  const order = (id: string) => s.orders.find((o) => o.id === id)
  const next = (p: string) => { s.seq += 1; return `${p}${s.seq}` }
  const toast = (key: string, kind: 'ok' | 'err' | 'info' = 'info', arg?: string) => { s.toast = { id: s.seq + Date.now() % 100000, key, kind, arg } }
  const notify = (userId: string, text: string) => s.notices.unshift({ id: next('n'), userId, text, at: now, read: false })
  const audit = (what: string) => s.audit.unshift({ id: next('a'), at: now, who: me?.name ?? 'système', what })
  const ledger = (es: Omit<import('../domain/types').LedgerEntry, 'id'>[]) => { for (const e of es) s.ledger.push(entry(e)) }
  const isStaff = !!me && (me.role === 'admin' || me.role === 'moderator')

  const applyOrder = (eff: OrderEffect, includeEntries = true): void => {
    const idx = s.orders.findIndex((o) => o.id === eff.order.id)
    if (idx >= 0) s.orders[idx] = eff.order
    if (includeEntries) ledger(eff.entries)
    const o = eff.order
    const l = listing(o.listingId)
    if (eff.events.includes('released')) {
      const sel = user(o.sellerId); const buy = user(o.buyerId)
      if (sel) sel.sales += 1
      if (buy) buy.purchases += 1
      if (l) l.status = 'sold'
      notify(o.sellerId, `Les fonds de « ${l?.title ?? 'ta vente'} » ont été libérés.`)
      notify(o.buyerId, `La remise de « ${l?.title ?? 'ton achat'} » est validée. Pense à noter le vendeur.`)
    }
    if (eff.events.includes('refunded')) {
      if (l) { l.status = 'published'; if (l.auction) l.auction = { ...l.auction, status: 'no_winner', winnerId: undefined } }
      notify(o.buyerId, `Tu es remboursé de « ${l?.title ?? 'ta commande'} ».`)
      notify(o.sellerId, `La commande « ${l?.title ?? ''} » a été remboursée à l'acheteur.`)
    }
  }

  const runTime = (t: number): boolean => {
    let changed = false
    for (const l of s.listings) {
      if (!l.auction) continue
      let guard = 0
      while (guard++ < 10) {
        const c = closeAuctionIfDue(l.auction, t)
        const e = expireBalanceIfDue(c.auction, l.sellerId, t)
        const evs = [...c.events, ...e.events]
        if (evs.length === 0) break
        changed = true
        l.auction = e.auction
        ledger(e.entries)
        if (c.events.includes('awaiting_balance') && l.auction.winnerId) {
          notify(l.auction.winnerId, `Tu as gagné « ${l.title} ». Paie le solde sous 24 h.`)
          notify(l.sellerId, `L'enchère de « ${l.title} » est terminée.`)
        }
        if (e.events.includes('penalty')) {
          const pen = l.auction.penalties[l.auction.penalties.length - 1]
          const loser = user(pen.userId)
          if (loser) {
            loser.sanctionUntil = t + BAN_DAYS * DAY
            notify(loser.id, `Solde non payé à temps pour « ${l.title} » : 10 % de ton acompte sont retenus et ton compte est bloqué ${BAN_DAYS} jours.`)
          }
          notify(l.sellerId, `Le gagnant n'a pas payé le solde de « ${l.title} » : tu reçois ${pen.sellerShare} FCFA de dédommagement.`)
        }
        if (e.events.includes('switch_to_second') && l.auction.winnerId) notify(l.auction.winnerId, `Tu es désormais gagnant de « ${l.title} ». Paie le solde sous 24 h.`)
        if (l.auction.status === 'no_winner') notify(l.sellerId, `« ${l.title} » est sans vainqueur. Tu peux relancer l'enchère.`)
      }
    }
    for (let i = 0; i < s.orders.length; i++) {
      const eff = applyTimeRules(s.orders[i], t)
      if (eff.events.length) { changed = true; applyOrder(eff) }
    }
    return changed
  }

  switch (a.type) {
    case 'login': s.meId = a.userId; return s
    case 'logout': s.meId = null; return s
    case 'reset': { const fresh = seedState(now - s.clock); fresh.settings = s.settings; fresh.seenSplash = true; return fresh }
    case 'seenSplash': s.seenSplash = true; return s
    case 'settings': s.settings = { ...s.settings, ...a.patch }; return s
    case 'toggleFav': {
      if (!me) return s
      const cur = s.favorites[me.id] ?? []
      s.favorites[me.id] = cur.includes(a.listingId) ? cur.filter((x) => x !== a.listingId) : [...cur, a.listingId]
      return s
    }
    case 'saveSearch': if (me) { const cur = s.searches[me.id] ?? []; if (a.q && !cur.includes(a.q)) s.searches[me.id] = [...cur, a.q]; toast('search_saved', 'ok') } return s
    case 'deleteSearch': if (me) s.searches[me.id] = (s.searches[me.id] ?? []).filter((x) => x !== a.q); return s

    case 'tick': return runTime(now) ? s : prev
    case 'timeTravel': s.clock += a.ms; runTime(now + a.ms); toast('time_travel', 'info'); return s

    case 'buy': {
      const l = listing(a.listingId)
      if (!me || !l) return s
      if (l.mode !== 'fixed' || l.status !== 'published') { toast('unavailable', 'err'); return s }
      if (l.sellerId === me.id) { toast('own_listing', 'err'); return s }
      if (me.sanctionUntil && me.sanctionUntil > now) { toast('sanctioned', 'err'); return s }
      if (!me.verified.momo) { toast('need_momo', 'err'); return s }
      const eff = createOrder({ id: a.orderId, listingId: l.id, buyerId: me.id, sellerId: l.sellerId, amount: l.price, shop: shopActive(s, l.sellerId, now), now, rng: Math.random })
      s.orders.unshift(eff.order); ledger(eff.entries); l.status = 'reserved'
      notify(l.sellerId, `${me.name} a payé « ${l.title} ». Convenez d'un rendez-vous.`)
      toast('paid', 'ok'); return s
    }

    case 'bid': {
      const l = listing(a.listingId)
      if (!me || !l || !l.auction) return s
      if (!me.verified.momo) { toast('need_momo', 'err'); return s }
      const v = validateBid(l, me, a.amount, now)
      if (!v.ok) { toast(`bid_${v.error}`, 'err'); return s }
      const au = l.auction
      const prevTop = highestBid(au.bids)
      if (v.firstBid) {
        const dep = depositFor(au.startPrice)
        au.deposits[me.id] = dep
        ledger([{ at: now, from: `buyer:${me.id}`, to: 'escrow', amount: dep, memo: `Acompte d'enchère (50 %) - ${l.title}` }])
      }
      au.bids.push({ id: next('b'), userId: me.id, amount: a.amount, at: now })
      if (prevTop && prevTop.userId !== me.id) notify(prevTop.userId, `Tu as été surenchéri sur « ${l.title} ».`)
      toast('bid_ok', 'ok'); return s
    }

    case 'payBalance': {
      const l = listing(a.listingId)
      if (!me || !l || !l.auction || l.auction.status !== 'awaiting_balance' || l.auction.winnerId !== me.id) { toast('unavailable', 'err'); return s }
      const au = l.auction
      const win = au.bids.filter((b) => b.userId === me.id).reduce((m, b) => Math.max(m, b.amount), 0)
      const dep = au.deposits[me.id] ?? 0
      const eff = createOrder({ id: a.orderId, listingId: l.id, buyerId: me.id, sellerId: l.sellerId, amount: win, shop: shopActive(s, l.sellerId, now), now, rng: Math.random })
      s.orders.unshift(eff.order)
      ledger([{ at: now, orderId: eff.order.id, from: `buyer:${me.id}`, to: 'escrow', amount: win - dep, memo: 'Solde de l\'enchère' }])
      for (const [uid, d] of Object.entries(au.deposits)) {
        if (uid !== me.id) ledger([{ at: now, orderId: eff.order.id, from: 'escrow', to: `buyer:${uid}`, amount: d, memo: 'Acompte rendu (enchère perdue)' }])
      }
      l.auction = { ...au, status: 'sold', deposits: { [me.id]: dep } }
      l.status = 'reserved'
      notify(l.sellerId, `${me.name} a payé le solde de « ${l.title} ».`)
      toast('paid', 'ok'); return s
    }

    case 'setMeeting': {
      const o = order(a.orderId); if (!o || !me || (me.id !== o.buyerId && me.id !== o.sellerId)) return s
      const n = setMeeting(o, a.place, a.at); s.orders[s.orders.indexOf(o)] = n
      notify(me.id === o.buyerId ? o.sellerId : o.buyerId, `Rendez-vous proposé : ${a.place}.`); toast('meeting_set', 'ok'); return s
    }
    case 'claim': {
      const o = order(a.orderId); if (!o || me?.id !== o.sellerId) return s
      s.orders[s.orders.indexOf(o)] = sellerClaimsDelivered(o, now)
      notify(o.buyerId, `Le vendeur indique avoir livré. Saisis ton code ou signale un problème sous 24 h.`)
      toast('claimed', 'info'); return s
    }
    case 'confirm': {
      const o = order(a.orderId); if (!o || me?.id !== o.sellerId) return s
      const r = confirmHandover(o, a.code, now)
      if (!r.ok) { toast(r.error === 'bad_code' ? 'bad_code' : 'unavailable', 'err'); return s }
      applyOrder(r); toast('released', 'ok'); return s
    }
    case 'proof': { const o = order(a.orderId); if (o) o.proof = true; return s }

    case 'message': {
      const o = order(a.orderId)
      if (!o || !me || (me.id !== o.buyerId && me.id !== o.sellerId)) return s
      const t = a.text.trim(); if (!t) return s
      if (o.status === 'closed' || o.status === 'cancelled' || o.status === 'refunded') { toast('chat_closed', 'err'); return s }
      const f = filterContact(t)
      if (f.blocked) { s.blocked.unshift({ id: next('bl'), orderId: o.id, userId: me.id, text: t, reasons: f.reasons, at: now }); toast('blocked_contact', 'err'); return s }
      o.messages.push({ id: next('m'), fromId: me.id, text: t, at: now })
      return s
    }

    case 'close': {
      const o = order(a.orderId); if (!o || me?.id !== o.buyerId || o.status !== 'released') return s
      const review = a.stars > 0 ? { stars: a.stars, comment: a.comment } : undefined
      s.orders[s.orders.indexOf(o)] = closeOrder(o, now, review)
      if (review) {
        const sel = user(o.sellerId)
        if (sel) { sel.rating = Math.round(((sel.rating * sel.ratingCount + review.stars) / (sel.ratingCount + 1)) * 100) / 100; sel.ratingCount += 1 }
      }
      toast('closed', 'ok'); return s
    }

    case 'dispute': {
      const o = order(a.orderId); if (!o || !me || (me.id !== o.buyerId && me.id !== o.sellerId)) return s
      const n = openDispute(o, me.id, a.reason, next('d'), now)
      if (n === o) { toast('unavailable', 'err'); return s }
      s.orders[s.orders.indexOf(o)] = n
      notify(me.id === o.buyerId ? o.sellerId : o.buyerId, 'Un litige a été ouvert sur ta commande. Les fonds sont gelés.')
      toast('dispute_open', 'info'); return s
    }
    case 'disputeAdvance': {
      const o = order(a.orderId); if (!o || !isStaff) { toast('forbidden', 'err'); return s }
      s.orders[s.orders.indexOf(o)] = advanceDispute(o, a.status); audit(`Litige ${o.id} : ${a.status}`); return s
    }
    case 'disputeDecide': {
      const o = order(a.orderId); if (!o || !isStaff) { toast('forbidden', 'err'); return s }
      const eff = decideDispute(o, a.decision, a.note, now)
      if (!eff.events.length) return s
      applyOrder(eff)
      if (a.decision === 'refund') { const sel = user(o.sellerId); if (sel) sel.disputes += 1 }
      audit(`Litige ${o.id} tranché : ${a.decision}`); toast('dispute_decided', 'ok'); return s
    }

    case 'publish': {
      if (!me) return s
      if (!me.verified.momo) { toast('need_momo', 'err'); return s }
      const l: Listing = { ...a.listing, sellerId: me.id, status: 'review', createdAt: now, views: 0, reports: 0 }
      const f = filterContact(`${l.title} ${l.description}`)
      if (f.blocked) { l.status = 'rejected'; toast('listing_rejected', 'err') } else { toast('listing_review', 'ok') }
      s.listings.unshift(l)
      return s
    }
    case 'moderate': {
      const l = listing(a.listingId); if (!l || !isStaff) { toast('forbidden', 'err'); return s }
      l.status = a.approve ? 'published' : 'rejected'
      notify(l.sellerId, a.approve ? `Ton annonce « ${l.title} » est publiée.` : `Ton annonce « ${l.title} » a été refusée.`)
      audit(`Annonce ${l.id} ${a.approve ? 'publiée' : 'refusée'}`); return s
    }
    case 'report': {
      const l = listing(a.listingId); if (!l || !me) return s
      s.reports.unshift({ id: next('r'), listingId: l.id, byUserId: me.id, reason: a.reason, at: now, handled: false })
      l.reports += 1
      if (l.reports >= 3 && l.status === 'published') l.status = 'review'
      toast('reported', 'ok'); return s
    }
    case 'handleReport': { const r = s.reports.find((x) => x.id === a.id); if (r && isStaff) { r.handled = true; audit(`Signalement ${r.id} traité`) } return s }
    case 'withdraw': { const l = listing(a.listingId); if (l && me?.id === l.sellerId && ['published', 'review', 'rejected'].includes(l.status)) l.status = 'withdrawn'; return s }
    case 'relist': {
      const l = listing(a.listingId)
      if (l?.auction && me?.id === l.sellerId && l.auction.status === 'no_winner') {
        l.auction = { ...l.auction, status: 'open', endsAt: now + 3 * DAY, bids: [], deposits: {}, winnerId: undefined, balanceDueAt: undefined }
        l.status = 'published'; toast('relisted', 'ok')
      }
      return s
    }

    case 'createShop': {
      if (!me) return s
      if (me.shopId) { toast('shop_exists', 'info'); return s }
      if (!me.verified.identity) { toast('need_identity', 'err'); return s }
      const shop: Shop = {
        id: `shop-${me.id}`, ownerId: me.id, name: a.name.trim() || `${me.name} Boutique`,
        slug: (a.name.trim() || me.name).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''),
        description: a.description,
      }
      if (!me.freeMonthUsed) { shop.plan = 'free_month'; shop.startsAt = now; shop.endsAt = now + FREE_MONTH; me.freeMonthUsed = true; toast('free_month', 'ok') } else { toast('shop_needs_plan', 'info') }
      me.shopId = shop.id; me.role = 'shop'; s.shops.push(shop); return s
    }
    case 'subscribe': {
      if (!me?.shopId) return s
      const shop = s.shops.find((x) => x.id === me.shopId); if (!shop) return s
      const price = a.plan === 'annual' ? SHOP_ANNUAL : SHOP_MONTHLY
      ledger([{ at: now, from: `buyer:${me.id}`, to: 'platform', amount: price, memo: `Abonnement boutique (${a.plan === 'annual' ? 'annuel' : 'mensuel'})` }])
      const from = Math.max(now, shop.endsAt ?? 0)
      shop.plan = a.plan; shop.startsAt = shop.startsAt ?? now; shop.endsAt = from + (a.plan === 'annual' ? 365 : 30) * DAY
      toast('subscribed', 'ok'); return s
    }
    case 'boost': {
      const l = listing(a.listingId); if (!me || !l || l.sellerId !== me.id) return s
      if (shopActive(s, me.id, now)) { toast('shop_included', 'info'); return s }
      const b = BOOSTS.find((x) => x.id === a.boostId); if (!b) return s
      ledger([{ at: now, from: `buyer:${me.id}`, to: 'platform', amount: b.price, memo: `Boost ${b.id}` }])
      l.boostUntil = Math.max(now, l.boostUntil ?? 0) + b.duration
      toast('boosted', 'ok'); return s
    }
    case 'verify': { if (me) { me.verified[a.kind] = true; toast('verified', 'ok') } return s }
    case 'ask': {
      const l = listing(a.listingId); if (!me || !l) return s
      notify(l.sellerId, a.kind === 'photo' ? `${me.name} demande une photo en plus pour « ${l.title} ».` : `${me.name} demande la facture de « ${l.title} ».`)
      toast('asked', 'ok'); return s
    }
    case 'updateShop': {
      const shop = me?.shopId ? s.shops.find((x) => x.id === me.shopId) : undefined
      if (shop) { shop.name = a.name.trim() || shop.name; shop.description = a.description; toast('saved', 'ok') }
      return s
    }
    case 'readNotices': { if (me) for (const n of s.notices) if (n.userId === me.id) n.read = true; return s }
  }
}

export function newOrderId(): string { return `o-${Date.now().toString(36)}${makeCode().slice(0, 3).toLowerCase()}` }
export type { Order }
