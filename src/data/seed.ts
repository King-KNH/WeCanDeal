import type { Auction, Listing, Notice, Shop, User } from '../domain/types'
import { DAY, HOUR, MINUTE, createLedgerFrom } from '../domain/seedHelpers'
import { createOrder } from '../domain/orders'
import type { State } from '../store/state'

const U = (id: string, name: string, p: Partial<User> = {}): User => ({
  id, name, email: `${id}@demo.wecandeal`, phone: '6XX XXX XXX', district: 'Akwa', role: 'user',
  verified: { momo: true, identity: false }, sales: 0, purchases: 0, rating: 0, ratingCount: 0, disputes: 0,
  freeMonthUsed: false, ...p,
})

/** Générateur pseudo-aléatoire déterministe : les codes de démonstration sont stables mais variés. */
function lcg(seed: number): () => number {
  let x = seed
  return () => { x = (x * 1664525 + 1013904223) % 4294967296; return x / 4294967296 }
}

export function seedState(now: number): State {
  const users: User[] = [
    U('amina', 'Amina Ngo', { district: 'Bonapriso', purchases: 3, rating: 4.8, ratingCount: 3, demoLabel: 'Acheteuse' }),
    U('paul', 'Paul Essomba', { district: 'Makepe', sales: 12, rating: 4.6, ratingCount: 12, demoLabel: 'Vendeur' }),
    U('mireille', 'Mireille Tchoua', { district: 'Akwa', role: 'shop', shopId: 'shop-mireille', sales: 134, rating: 4.7, ratingCount: 120, disputes: 1,
      verified: { momo: true, identity: true }, freeMonthUsed: true, demoLabel: 'Boutiquière' }),
    U('kevin', 'Kevin Mbarga', { district: 'Deido', role: 'shop', shopId: 'shop-kevin', sales: 41, rating: 4.3, ratingCount: 38,
      verified: { momo: true, identity: true }, freeMonthUsed: true }),
    U('fatou', 'Fatou Bello', { district: 'Bonanjo', sales: 31, rating: 4.4, ratingCount: 30 }),
    U('joel', 'Joël Tamo', { district: 'Bépanda', sales: 2, rating: 4.0, ratingCount: 2, verified: { momo: false, identity: false } }),
    U('nadine', 'Nadine Fouda', { district: 'Logpom', purchases: 1, rating: 5, ratingCount: 1 }),
    U('admin', 'Harold (administrateur)', { role: 'admin', verified: { momo: true, identity: true }, demoLabel: 'Administrateur' }),
    U('modo', 'Modératrice', { role: 'moderator', verified: { momo: true, identity: true } }),
  ]
  const shops: Shop[] = [
    { id: 'shop-mireille', ownerId: 'mireille', name: 'Chez Mireille Électro', slug: 'chez-mireille', description: 'Électroménager et électronique d\u2019occasion, testé et garanti en main propre à Akwa.',
      plan: 'monthly', startsAt: now - 60 * DAY, endsAt: now + 20 * DAY },
    { id: 'shop-kevin', ownerId: 'kevin', name: 'Moto Pièces Douala', slug: 'moto-pieces-douala', description: 'Pièces et accessoires motos et voitures, vérifiés à Deido.',
      plan: 'annual', startsAt: now - 100 * DAY, endsAt: now + 265 * DAY },
  ]

  const base = (id: string, sellerId: string, categoryId: Listing['categoryId'], title: string, price: number, district: string,
    attributes: Record<string, string>, extra: Partial<Listing> = {}): Listing => ({
    id, sellerId, categoryId, title, description: `${title}. Vendu en l'état décrit, vérifiable en main propre.`, condition: 'good', mode: 'fixed', price,
    city: 'Douala', district, status: 'published', attributes, photos: [id, id, id, id, id], hasVideo: true, hasInvoice: false, hasPapers: false,
    createdAt: now - ((id.length % 9) + 1) * DAY, views: (id.length * 37) % 300, reports: 0, ...extra,
  })

  const auction = (start: number, endsInMs: number, bids: { userId: string; amount: number }[] = []): Auction => ({
    endsAt: now + endsInMs, startPrice: start, status: 'open', penalties: [],
    deposits: Object.fromEntries(bids.map((b) => [b.userId, Math.ceil(start * 0.5)])),
    bids: bids.map((b, i) => ({ id: `b${i}-${start}`, userId: b.userId, amount: b.amount, at: now - (bids.length - i) * 20 * MINUTE })),
  })

  const listings: Listing[] = [
    base('l-phone-1', 'paul', 'phones', 'Samsung Galaxy A54 128 Go', 145000, 'Makepe', { brand: 'Samsung', model: 'Galaxy A54', storage: '128 Go' },
      { hasInvoice: true, imei: '356938035643809', condition: 'like_new' }),
    base('l-phone-2', 'mireille', 'phones', 'iPhone 12 64 Go, batterie 88 %', 230000, 'Akwa', { brand: 'Apple', model: 'iPhone 12', storage: '64 Go' },
      { hasInvoice: true, imei: '353456789012345', condition: 'good' }),
    base('l-laptop-1', 'mireille', 'electronics', 'Ordinateur portable HP 15, 8 Go RAM', 185000, 'Akwa', { brand: 'HP', model: '15-dw', serial: 'CND1234ABC' }),
    base('l-tv-1', 'fatou', 'electronics', 'Télévision LG 43 pouces', 120000, 'Bonanjo', { brand: 'LG', model: '43LM5', serial: '—' }),
    base('l-fridge-1', 'mireille', 'appliances', 'Réfrigérateur Hisense 2 portes', 160000, 'Akwa', { brand: 'Hisense', power: '120 W', age: '3 ans' }),
    base('l-blender-1', 'fatou', 'appliances', 'Mixeur Philips 700 W', 15000, 'Bonanjo', { brand: 'Philips', power: '700 W', age: '1 an' }, { condition: 'like_new' }),
    base('l-sofa-1', 'nadine', 'furniture', 'Canapé 3 places en tissu gris', 85000, 'Logpom', { size: '200 x 90 cm', material: 'Tissu' }),
    base('l-shoes-1', 'nadine', 'clothing', 'Baskets Nike Air taille 42', 18000, 'Logpom', { size: '42', brand: 'Nike', gender: 'Homme' }),
    base('l-dress-1', 'fatou', 'clothing', 'Robe de soirée taille M', 12000, 'Bonanjo', { size: 'M', brand: 'Zara', gender: 'Femme' }),
    base('l-watch-1', 'paul', 'accessories', 'Montre Casio Edifice', 45000, 'Makepe', { brand: 'Casio', material: 'Acier' }),
    base('l-moto-1', 'kevin', 'vehicles', 'Moto Yamaha 125 cc, 2019', 650000, 'Deido', { brand: 'Yamaha', year: '2019', km: '24 000 km' },
      { hasPapers: true }),
    base('l-bike-1', 'paul', 'vehicles', 'Vélo VTT 26 pouces', 55000, 'Makepe', { brand: 'Rockrider', year: '2021', km: '—' }, { hasPapers: false }),
    base('l-part-1', 'kevin', 'parts', 'Kit chaîne et pignons moto 125', 22000, 'Deido', { compat: 'Yamaha / Honda 125', ref: 'KC-125' }),
    base('l-stroller-1', 'amina', 'kids', 'Poussette pliable', 40000, 'Bonapriso', { age: '0 à 3 ans' }),
    base('l-ball-1', 'joel', 'sport', 'Ballon de football officiel', 10000, 'Bépanda', { brand: 'Adidas', size: '5' }),
    base('l-guitar-1', 'paul', 'media', 'Guitare acoustique Yamaha', 70000, 'Makepe', { title: 'Guitare acoustique' }),
    base('l-drill-1', 'kevin', 'tools', 'Perceuse Bosch 750 W', 35000, 'Deido', { brand: 'Bosch', power: '750 W' }),
    base('l-auc-1', 'paul', 'phones', 'Tecno Camon 20 (enchère)', 60000, 'Makepe', { brand: 'Tecno', model: 'Camon 20', storage: '256 Go' },
      { mode: 'auction', hasInvoice: true, imei: '860123456789012', auction: auction(60000, 3 * HOUR + 12 * MINUTE, [{ userId: 'nadine', amount: 60000 }, { userId: 'fatou', amount: 66000 }]) }),
    base('l-auc-2', 'mireille', 'electronics', 'Console PS4 + 2 manettes (enchère)', 90000, 'Akwa', { brand: 'Sony', model: 'PS4 Slim', serial: 'MB123' },
      { mode: 'auction', auction: auction(90000, 2 * DAY + 5 * HOUR) }),
    base('l-auc-3', 'kevin', 'vehicles', 'Scooter Piaggio 50 cc (enchère)', 300000, 'Deido', { brand: 'Piaggio', year: '2018', km: '18 000 km' },
      { mode: 'auction', hasPapers: true, auction: auction(300000, 26 * HOUR, [{ userId: 'joel', amount: 300000 }]) }),
    { ...base('l-review-1', 'joel', 'phones', 'Infinix Hot 30 (en vérification)', 70000, 'Bépanda', { brand: 'Infinix', model: 'Hot 30', storage: '128 Go' }, { hasInvoice: true, imei: '861000000000001' }), status: 'review' },
  ]
  // un boost actif pour l'exemple
  listings.find((l) => l.id === 'l-phone-2')!.boostUntil = now + 2 * DAY

  // commande déjà en cours : Amina achète à Paul ; deuxième commande où Mireille vend à Amina
  const o1 = createOrder({ id: 'o-demo-1', listingId: 'l-watch-1', buyerId: 'amina', sellerId: 'paul', amount: 45000, shop: false, now: now - 3 * HOUR, rng: lcg(7) })
  o1.order.messages = [
    { id: 'm1', fromId: 'amina', text: 'Bonjour, je peux passer demain à 15h ?', at: now - 2 * HOUR },
    { id: 'm2', fromId: 'paul', text: 'Oui, devant la pharmacie de Makepe, ça marche.', at: now - 100 * MINUTE },
  ]
  const o2 = createOrder({ id: 'o-demo-2', listingId: 'l-fridge-1', buyerId: 'nadine', sellerId: 'mireille', amount: 160000, shop: true, now: now - 5 * HOUR, rng: lcg(11) })
  const orders = [o1.order, o2.order]
  const listingsAdj = listings.map((l) => (l.id === 'l-watch-1' || l.id === 'l-fridge-1' ? { ...l, status: 'reserved' as const } : l))
  const depositEntries = listings.flatMap((l) =>
    Object.entries(l.auction?.deposits ?? {}).map(([uid, d]) => ({
      at: now - HOUR, from: `buyer:${uid}`, to: 'escrow', amount: d, memo: `Acompte d'enchère (50 %) - ${l.title}`,
    })))
  const ledger = createLedgerFrom([...o1.entries, ...o2.entries, ...depositEntries])

  const notices: Notice[] = [
    { id: 'n1', userId: 'amina', text: 'Ta commande de la montre Casio est payée. La messagerie est ouverte.', at: now - 3 * HOUR, read: false },
    { id: 'n2', userId: 'paul', text: 'Amina a payé la montre Casio. Convenez d\u2019un rendez-vous.', at: now - 3 * HOUR, read: false },
  ]

  return {
    users, shops, listings: listingsAdj, orders, ledger, notices, reports: [], blocked: [],
    favorites: { amina: ['l-phone-2', 'l-auc-1'] }, searches: {}, meId: null, clock: 0,
    settings: { lang: 'fr', economy: false, classicNav: false, reducedMotion: false },
    toast: null, seq: 100, seenSplash: false, audit: [],
  }
}
