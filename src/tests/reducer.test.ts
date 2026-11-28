import { beforeEach, describe, expect, it } from 'vitest'
import { reducer, type Action } from '../store/reducer'
import { seedState } from '../data/seed'
import type { State } from '../store/state'
import { balanceOf, DAY, HOUR } from '../domain/rules'

const T0 = 1_760_000_000_000
let s: State
const run = (...actions: Action[]) => { for (const a of actions) s = reducer(s, { now: T0 + s.clock, ...a } as Action) }
const L = (id: string) => s.listings.find((l) => l.id === id)!
const U = (id: string) => s.users.find((u) => u.id === id)!
const O = (id: string) => s.orders.find((o) => o.id === id)!

/** Invariant : l'argent en séquestre = commandes actives + acomptes d'enchères en cours. */
function expectedEscrow(st: State): number {
  const active = st.orders.filter((o) => ['chat_open', 'meeting_set', 'handover_confirmed', 'disputed'].includes(o.status)).reduce((x, o) => x + o.amount, 0)
  const deposits = st.listings.reduce((x, l) => {
    const a = l.auction
    if (!a || (a.status !== 'open' && a.status !== 'awaiting_balance')) return x
    return x + Object.values(a.deposits).reduce((y, d) => y + d, 0)
  }, 0)
  return active + deposits
}
const escrow = () => balanceOf(s.ledger, 'escrow')

beforeEach(() => { s = seedState(T0) })

describe('état de départ', () => {
  it('le séquestre est cohérent avec les commandes et les enchères en cours', () => {
    expect(escrow()).toBe(expectedEscrow(s))
    expect(escrow()).toBeGreaterThan(0)
  })
})

describe('achat à prix ferme', () => {
  it('achat, rendez-vous, remise par code, libération, avis', () => {
    run({ type: 'login', userId: 'amina' }, { type: 'buy', listingId: 'l-phone-1', orderId: 'o-t1' })
    expect(L('l-phone-1').status).toBe('reserved')
    const o = O('o-t1')
    expect(o.amount).toBe(145000)
    expect(o.shop).toBe(false)
    expect(escrow()).toBe(expectedEscrow(s))

    run({ type: 'setMeeting', orderId: 'o-t1', place: 'Makepe', at: T0 + 5 * HOUR })
    expect(O('o-t1').status).toBe('meeting_set')

    // le vendeur saisit un mauvais code puis le bon
    run({ type: 'login', userId: 'paul' }, { type: 'confirm', orderId: 'o-t1', code: 'ZZZZZZZZ' })
    expect(s.toast?.key).toBe('bad_code')
    expect(O('o-t1').status).toBe('meeting_set')
    run({ type: 'confirm', orderId: 'o-t1', code: o.code })
    expect(O('o-t1').status).toBe('released')
    expect(U('paul').sales).toBe(13)
    expect(U('amina').purchases).toBe(4)
    expect(L('l-phone-1').status).toBe('sold')
    expect(balanceOf(s.ledger, 'seller:paul')).toBe(130500)
    expect(escrow()).toBe(expectedEscrow(s))

    run({ type: 'login', userId: 'amina' }, { type: 'close', orderId: 'o-t1', stars: 5, comment: 'Parfait' })
    expect(O('o-t1').status).toBe('closed')
    expect(U('paul').ratingCount).toBe(13)
    expect(U('paul').rating).toBeGreaterThan(4.6)
  })

  it('commission boutique de 5 % quand le vendeur a une boutique active', () => {
    run({ type: 'login', userId: 'amina' }, { type: 'buy', listingId: 'l-laptop-1', orderId: 'o-t2' })
    expect(O('o-t2').shop).toBe(true)
  })

  it('un compte sans Mobile Money vérifié ne peut pas acheter', () => {
    run({ type: 'login', userId: 'joel' }, { type: 'buy', listingId: 'l-phone-1', orderId: 'o-t3' })
    expect(s.toast?.key).toBe('need_momo')
    expect(s.orders.find((o) => o.id === 'o-t3')).toBeUndefined()
  })

  it('on ne peut pas acheter sa propre annonce ni une annonce réservée', () => {
    run({ type: 'login', userId: 'paul' }, { type: 'buy', listingId: 'l-phone-1', orderId: 'o-t4' })
    expect(s.toast?.key).toBe('own_listing')
    run({ type: 'login', userId: 'amina' }, { type: 'buy', listingId: 'l-watch-1', orderId: 'o-t5' })
    expect(s.toast?.key).toBe('unavailable')
  })
})

describe('règles de temps (voyage dans le temps de la démo)', () => {
  it('vendeur absent : remboursement automatique après 48 h', () => {
    run({ type: 'timeTravel', ms: 49 * HOUR })
    expect(O('o-demo-1').status).toBe('refunded')
    expect(L('l-watch-1').status).toBe('published')
    expect(escrow()).toBe(expectedEscrow(s))
  })

  it('« J\u2019ai livré » sans code : libération automatique après 24 h', () => {
    run({ type: 'login', userId: 'paul' }, { type: 'claim', orderId: 'o-demo-1' })
    run({ type: 'timeTravel', ms: 23 * HOUR })
    expect(O('o-demo-1').status).toBe('chat_open')
    run({ type: 'timeTravel', ms: 2 * HOUR })
    expect(O('o-demo-1').status).toBe('released')
    expect(O('o-demo-1').releaseReason).toBe('auto')
    expect(escrow()).toBe(expectedEscrow(s))
  })
})

describe('messagerie', () => {
  it('bloque les coordonnées, laisse passer un message normal', () => {
    run({ type: 'login', userId: 'amina' }, { type: 'message', orderId: 'o-demo-1', text: 'Mon numéro est le 691 94 20 71' })
    expect(s.toast?.key).toBe('blocked_contact')
    expect(s.blocked).toHaveLength(1)
    const n = O('o-demo-1').messages.length
    run({ type: 'message', orderId: 'o-demo-1', text: 'Parfait, à demain 15h.' })
    expect(O('o-demo-1').messages.length).toBe(n + 1)
  })
  it('la messagerie est fermée après clôture', () => {
    run({ type: 'login', userId: 'amina' }, { type: 'buy', listingId: 'l-phone-1', orderId: 'o-t6' })
    run({ type: 'login', userId: 'paul' }, { type: 'confirm', orderId: 'o-t6', code: O('o-t6').code })
    run({ type: 'login', userId: 'amina' }, { type: 'close', orderId: 'o-t6', stars: 0, comment: '' })
    const n = O('o-t6').messages.length
    run({ type: 'message', orderId: 'o-t6', text: 'merci' })
    expect(s.toast?.key).toBe('chat_closed')
    expect(O('o-t6').messages.length).toBe(n)
  })
})

describe('litiges', () => {
  it('ouverture, décision par un modérateur, séquestre cohérent', () => {
    run({ type: 'login', userId: 'amina' }, { type: 'dispute', orderId: 'o-demo-1', reason: 'Objet non conforme' })
    expect(O('o-demo-1').status).toBe('disputed')
    run({ type: 'disputeDecide', orderId: 'o-demo-1', decision: 'refund', note: 'x' })
    expect(s.toast?.key).toBe('forbidden')
    run({ type: 'login', userId: 'modo' }, { type: 'disputeAdvance', orderId: 'o-demo-1', status: 'review' }, { type: 'disputeDecide', orderId: 'o-demo-1', decision: 'refund', note: 'ok' })
    expect(O('o-demo-1').status).toBe('refunded')
    expect(U('paul').disputes).toBe(1)
    expect(escrow()).toBe(expectedEscrow(s))
    expect(s.audit.length).toBeGreaterThan(0)
  })
})

describe('enchères', () => {
  it('mise avec acompte, surenchère et notification', () => {
    run({ type: 'login', userId: 'amina' }, { type: 'bid', listingId: 'l-auc-2', amount: 90000 })
    expect(L('l-auc-2').auction!.deposits.amina).toBe(45000)
    expect(escrow()).toBe(expectedEscrow(s))
    run({ type: 'login', userId: 'nadine' }, { type: 'bid', listingId: 'l-auc-2', amount: 95000 })
    expect(s.toast?.key).toBe('bid_too_low')
    run({ type: 'bid', listingId: 'l-auc-2', amount: 99000 })
    expect(s.notices.some((n) => n.userId === 'amina' && n.text.includes('surenchéri'))).toBe(true)
    expect(escrow()).toBe(expectedEscrow(s))
  })

  it('parcours complet : clôture, défaillance du gagnant, bascule, solde payé', () => {
    // l-auc-1 : nadine 60 000, fatou 66 000 ; fin dans 3 h 12
    run({ type: 'timeTravel', ms: 4 * HOUR })
    expect(L('l-auc-1').auction!.status).toBe('awaiting_balance')
    expect(L('l-auc-1').auction!.winnerId).toBe('fatou')
    // fatou ne paie pas : pénalité, nadine devient gagnante
    run({ type: 'timeTravel', ms: 25 * HOUR })
    const a = L('l-auc-1').auction!
    expect(a.penalties[0]).toMatchObject({ userId: 'fatou', depositKept: 3000, sellerShare: 1500, platformShare: 1500, refund: 27000 })
    expect(a.winnerId).toBe('nadine')
    expect(U('fatou').sanctionUntil).toBeGreaterThan(T0)
    expect(escrow()).toBe(expectedEscrow(s))
    // fatou sanctionnée ne peut plus enchérir
    run({ type: 'login', userId: 'fatou' }, { type: 'bid', listingId: 'l-auc-2', amount: 90000 })
    expect(s.toast?.key).toBe('bid_sanctioned')
    // nadine paie le solde : commande créée
    run({ type: 'login', userId: 'nadine' }, { type: 'payBalance', listingId: 'l-auc-1', orderId: 'o-auc' })
    expect(O('o-auc').amount).toBe(60000)
    expect(L('l-auc-1').status).toBe('reserved')
    expect(escrow()).toBe(expectedEscrow(s))
  })

  it('sans enchère : sans vainqueur, puis relance par le vendeur', () => {
    run({ type: 'timeTravel', ms: 3 * DAY })
    expect(L('l-auc-2').auction!.status).toBe('no_winner')
    run({ type: 'login', userId: 'mireille' }, { type: 'relist', listingId: 'l-auc-2' })
    expect(L('l-auc-2').auction!.status).toBe('open')
  })
})

describe('annonces et modération', () => {
  const draft = (over = {}) => ({
    id: 'l-new', sellerId: 'paul', categoryId: 'phones' as const, title: 'Tecno Spark 10', description: 'Très bon état', condition: 'good' as const,
    mode: 'fixed' as const, price: 50000, city: 'Douala', district: 'Makepe', attributes: {}, photos: ['a', 'b', 'c', 'd', 'e'], hasVideo: true,
    hasInvoice: true, hasPapers: false, ...over,
  })
  it('une annonce propre passe en vérification puis est publiée par un modérateur', () => {
    run({ type: 'login', userId: 'paul' }, { type: 'publish', listing: draft() })
    expect(L('l-new').status).toBe('review')
    run({ type: 'moderate', listingId: 'l-new', approve: true })
    expect(s.toast?.key).toBe('forbidden')
    run({ type: 'login', userId: 'modo' }, { type: 'moderate', listingId: 'l-new', approve: true })
    expect(L('l-new').status).toBe('published')
  })
  it('une annonce contenant un numéro est refusée automatiquement', () => {
    run({ type: 'login', userId: 'paul' }, { type: 'publish', listing: draft({ description: 'Appelle le 6 91 94 20 71' }) })
    expect(L('l-new').status).toBe('rejected')
  })
  it('trois signalements repassent l\u2019annonce en vérification', () => {
    run({ type: 'login', userId: 'amina' }, { type: 'report', listingId: 'l-tv-1', reason: 'a' })
    run({ type: 'login', userId: 'nadine' }, { type: 'report', listingId: 'l-tv-1', reason: 'b' })
    run({ type: 'login', userId: 'fatou' }, { type: 'report', listingId: 'l-tv-1', reason: 'c' })
    expect(L('l-tv-1').status).toBe('review')
  })
})

describe('boutiques, abonnements et boosts', () => {
  it('création de boutique : identité exigée, un seul mois gratuit par identité', () => {
    run({ type: 'login', userId: 'amina' }, { type: 'createShop', name: 'Amina Déco', description: '' })
    expect(s.toast?.key).toBe('need_identity')
    run({ type: 'verify', kind: 'identity' }, { type: 'createShop', name: 'Amina Déco', description: '' })
    const shop = s.shops.find((x) => x.ownerId === 'amina')!
    expect(shop.plan).toBe('free_month')
    expect(shop.endsAt! - shop.startsAt!).toBe(30 * DAY)
    expect(U('amina').freeMonthUsed).toBe(true)
  })
  it('une boutique déjà passée par le mois gratuit doit s\u2019abonner', () => {
    run({ type: 'login', userId: 'paul' }, { type: 'verify', kind: 'identity' })
    U('paul').freeMonthUsed = true
    run({ type: 'createShop', name: 'Paul Shop', description: '' })
    expect(s.toast?.key).toBe('shop_needs_plan')
    run({ type: 'subscribe', plan: 'annual' })
    expect(s.shops.find((x) => x.ownerId === 'paul')!.plan).toBe('annual')
    expect(balanceOf(s.ledger, 'platform')).toBeGreaterThanOrEqual(50000)
  })
  it('boost payant pour un compte ordinaire, inclus pour une boutique', () => {
    run({ type: 'login', userId: 'paul' }, { type: 'boost', listingId: 'l-phone-1', boostId: '3d' })
    expect(L('l-phone-1').boostUntil).toBe(T0 + 3 * DAY)
    run({ type: 'login', userId: 'mireille' }, { type: 'boost', listingId: 'l-laptop-1', boostId: '24h' })
    expect(s.toast?.key).toBe('shop_included')
  })
})

describe('réinitialisation', () => {
  it('remet les données de démonstration à zéro en gardant les réglages', () => {
    run({ type: 'login', userId: 'amina' }, { type: 'buy', listingId: 'l-phone-1', orderId: 'o-x' }, { type: 'settings', patch: { lang: 'en' } })
    run({ type: 'reset' })
    expect(s.orders.find((o) => o.id === 'o-x')).toBeUndefined()
    expect(s.settings.lang).toBe('en')
  })
})
