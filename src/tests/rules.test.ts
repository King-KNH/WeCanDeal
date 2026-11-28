import { describe, expect, it } from 'vitest'
import {
  aggregatorFee, balanceOf, commission, computeLevel, depositFor, entry, filterContact, fcfa, makeCode,
  normalizeCode, platformNet, sellerPayout, penaltySplit, releaseEntries,
} from '../domain/rules'
import type { LedgerEntry } from '../domain/types'

describe('tarifs', () => {
  it('commission 10 % pour un compte ordinaire, 5 % pour une boutique', () => {
    expect(commission(25000, false)).toBe(2500)
    expect(commission(25000, true)).toBe(1250)
  })
  it('frais d\u2019agrégateur de 2 % inclus dans la commission : net de 2 000 et 750 FCFA', () => {
    expect(aggregatorFee(25000)).toBe(500)
    expect(platformNet(25000, false)).toBe(2000)
    expect(platformNet(25000, true)).toBe(750)
  })
  it('le vendeur reçoit le prix moins la commission', () => {
    expect(sellerPayout(25000, false)).toBe(22500)
    expect(sellerPayout(25000, true)).toBe(23750)
  })
  it('formate les montants en FCFA', () => {
    expect(fcfa(25000)).toBe('25\u00a0000\u00a0FCFA')
    expect(fcfa(500)).toBe('500\u00a0FCFA')
    expect(fcfa(1250000)).toBe('1\u00a0250\u00a0000\u00a0FCFA')
  })
  it('acompte de 50 % du prix de départ', () => {
    expect(depositFor(20000)).toBe(10000)
    expect(depositFor(20001)).toBe(10001)
  })
  it('pénalité de 10 % de l\u2019acompte : 5 % vendeur, 5 % plateforme, reste rendu', () => {
    const s = penaltySplit(10000)
    expect(s).toEqual({ total: 1000, seller: 500, platform: 500, refund: 9000 })
    const odd = penaltySplit(10001)
    expect(odd.seller + odd.platform + odd.refund).toBe(10001)
  })
})

describe('niveaux de confiance', () => {
  const base = { verified: { momo: true, identity: true }, disputes: 0 }
  it('compte non vérifié : niveau 1', () => {
    expect(computeLevel({ ...base, verified: { momo: false, identity: false }, sales: 500, rating: 5 })).toBe(1)
  })
  it('seuils des six niveaux', () => {
    expect(computeLevel({ ...base, sales: 0, rating: 0 })).toBe(1)
    expect(computeLevel({ ...base, sales: 10, rating: 3 })).toBe(2)
    expect(computeLevel({ ...base, sales: 30, rating: 4 })).toBe(3)
    expect(computeLevel({ ...base, sales: 30, rating: 3.9 })).toBe(2)
    expect(computeLevel({ ...base, sales: 100, rating: 3 })).toBe(4)
    expect(computeLevel({ ...base, sales: 300, rating: 4.5 })).toBe(5)
    expect(computeLevel({ ...base, sales: 300, rating: 4.4 })).toBe(4)
    expect(computeLevel({ ...base, sales: 1000, rating: 4.9 })).toBe(6)
  })
  it('le niveau baisse si les litiges s\u2019accumulent', () => {
    expect(computeLevel({ ...base, sales: 1000, rating: 4.9, disputes: 50 })).toBeLessThan(5)
  })
})

describe('filtre anti-contournement', () => {
  it('bloque un numéro de téléphone, collé ou espacé', () => {
    expect(filterContact('appelle le 691942071').blocked).toBe(true)
    expect(filterContact('mon num: 6 91 94 20 71').blocked).toBe(true)
    expect(filterContact('+237 691-94-20-71').blocked).toBe(true)
  })
  it('bloque les chiffres écrits en lettres', () => {
    expect(filterContact('six neuf un neuf quatre deux zéro sept un').reasons).toContain('spelled_digits')
  })
  it('bloque e-mails et applications externes', () => {
    expect(filterContact('ecris moi a paul@gmail.com').blocked).toBe(true)
    expect(filterContact('on continue sur WhatsApp ?').blocked).toBe(true)
  })
  it('laisse passer un message normal avec des petits nombres', () => {
    expect(filterContact('Rendez-vous demain à 15h30 à Akwa, devant la pharmacie').blocked).toBe(false)
    expect(filterContact('Je peux venir avec 2 amis vers 17 heures').blocked).toBe(false)
  })
})

describe('code de remise', () => {
  it('génère 8 caractères sans caractères ambigus', () => {
    for (let i = 0; i < 200; i++) expect(makeCode()).toMatch(/^[A-HJ-NP-Z2-9]{8}$/)
  })
  it('est déterministe avec un générateur fourni', () => {
    expect(makeCode(() => 0)).toBe('AAAAAAAA')
  })
  it('normalise la saisie (casse, espaces, tirets)', () => {
    expect(normalizeCode('ab12-cd34')).toBe('AB12CD34')
  })
})

describe('grand livre', () => {
  it('la libération équilibre le séquestre à zéro', () => {
    const order = { id: 'o1', sellerId: 's', amount: 25000, shop: false, buyerId: 'b', paidAt: 0 }
    const entries: LedgerEntry[] = [
      entry({ at: 0, from: 'buyer:b', to: 'escrow', amount: 25000, memo: 'x' }),
      ...releaseEntries(order, 1).map(entry),
    ]
    expect(balanceOf(entries, 'escrow')).toBe(0)
    expect(balanceOf(entries, 'seller:s')).toBe(22500)
    expect(balanceOf(entries, 'platform')).toBe(2000)
    expect(balanceOf(entries, 'aggregator_fees')).toBe(500)
  })
})
