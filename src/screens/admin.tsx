import { useMemo, useState } from 'react'
import { useGo } from '../hooks'
import { useNow, useStore } from '../store/store'
import { Countdown, Empty, Money } from '../components/ui'
import {
  AGGREGATOR_FEE, AUTO_RELEASE_AFTER, BALANCE_WINDOW, BOOSTS, COMMISSION_ORDINARY, COMMISSION_SHOP, DISPUTE_MAX, SELLER_NO_SHOW_AFTER,
  SHOP_ANNUAL, SHOP_MONTHLY, balanceOf, computeLevel, fcfa,
} from '../domain/rules'
import type { DisputeDecision, Order } from '../domain/types'

type Tab = 'dash' | 'mod' | 'disputes' | 'pay' | 'users' | 'settings' | 'audit'

function expectedEscrow(orders: Order[], listings: ReturnType<typeof useStore>['state']['listings']): number {
  const active = orders.filter((o) => ['chat_open', 'meeting_set', 'handover_confirmed', 'disputed'].includes(o.status)).reduce((x, o) => x + o.amount, 0)
  const deposits = listings.reduce((x, l) => {
    const a = l.auction
    if (!a || (a.status !== 'open' && a.status !== 'awaiting_balance')) return x
    return x + Object.values(a.deposits).reduce((y, d) => y + d, 0)
  }, 0)
  return active + deposits
}

export default function Admin() {
  const { state, me, dispatch, t } = useStore()
  const go = useGo()
  const now = useNow()
  const [tab, setTab] = useState<Tab>('dash')
  const [note, setNote] = useState<Record<string, string>>({})
  const role = me?.role
  const staff = role === 'admin' || role === 'moderator' || role === 'support'
  const tabs = useMemo(() => {
    const all: [Tab, string, string[]][] = [
      ['dash', t('Tableau de bord', 'Dashboard'), ['admin']],
      ['mod', t('Modération', 'Moderation'), ['admin', 'moderator', 'support']],
      ['disputes', t('Litiges', 'Disputes'), ['admin', 'moderator']],
      ['pay', t('Paiements', 'Payments'), ['admin']],
      ['users', t('Utilisateurs', 'Users'), ['admin', 'moderator']],
      ['settings', t('Réglages', 'Settings'), ['admin']],
      ['audit', t('Journal d\u2019audit', 'Audit log'), ['admin']],
    ]
    return all.filter(([, , roles]) => role && roles.includes(role))
  }, [role, t])

  if (!me || !staff) {
    return <div className="screen"><Empty text={t('Le back-office est réservé à l\u2019équipe (administrateur, modérateur, support).', 'The back-office is reserved for staff (admin, moderator, support).')} /><button className="btn primary" onClick={() => go('/login')}>{t('Changer de compte de démonstration', 'Switch demo account')}</button></div>
  }
  const current: Tab = tabs.some(([k]) => k === tab) ? tab : (tabs[0]?.[0] ?? 'mod')

  const done = state.orders.filter((o) => o.status === 'released' || o.status === 'closed')
  const gmv = done.reduce((x, o) => x + o.amount, 0)
  const escrow = balanceOf(state.ledger, 'escrow')
  const expected = expectedEscrow(state.orders, state.listings)
  const gap = escrow - expected
  const user = (id: string) => state.users.find((u) => u.id === id)
  const title = (id: string) => state.listings.find((l) => l.id === id)?.title ?? id
  const review = state.listings.filter((l) => l.status === 'review' || l.status === 'rejected')
  const disputes = state.orders.filter((o) => o.dispute)

  return (
    <div className="screen admin">
      <h1>Back-office <span className="muted small">· {me.name} ({role})</span></h1>
      <div className="tabs scroll" role="tablist">{tabs.map(([k, label]) => <button key={k} role="tab" aria-selected={current === k} className={current === k ? 'on' : ''} onClick={() => setTab(k)}>{label}</button>)}</div>

      {current === 'dash' && (
        <>
          <div className="kpis">
            <div><b><Money n={gmv} /></b><span>{t('volume d\u2019affaires', 'volume')}</span></div>
            <div><b><Money n={balanceOf(state.ledger, 'platform')} /></b><span>{t('commissions et pénalités', 'commissions and penalties')}</span></div>
            <div><b><Money n={escrow} /></b><span>{t('argent en séquestre', 'money in escrow')}</span></div>
            <div><b>{state.orders.filter((o) => ['chat_open', 'meeting_set'].includes(o.status)).length}</b><span>{t('deals en cours', 'deals in progress')}</span></div>
          </div>
          <div className={gap === 0 ? 'banner' : 'banner warn'}>{t('Rapprochement du séquestre', 'Escrow reconciliation')} : {gap === 0 ? t('aucun écart ✓', 'no gap ✓') : `${t('écart', 'gap')} ${fcfa(gap)}`} ({t('attendu', 'expected')} {fcfa(expected)})</div>
          <div className="kpis">
            <div><b>{review.length}</b><span>{t('annonces à examiner', 'listings to review')}</span></div>
            <div><b>{state.reports.filter((r) => !r.handled).length}</b><span>{t('signalements', 'reports')}</span></div>
            <div><b>{disputes.filter((o) => o.dispute?.status !== 'decided').length}</b><span>{t('litiges ouverts', 'open disputes')}</span></div>
            <div><b>{state.blocked.length}</b><span>{t('contacts bloqués', 'blocked contacts')}</span></div>
          </div>
        </>
      )}

      {current === 'mod' && (
        <>
          <h2>{t('Annonces en vérification ou refusées', 'Listings under review or rejected')}</h2>
          {review.length === 0 && <Empty text={t('Rien à examiner.', 'Nothing to review.')} />}
          {review.map((l) => (
            <div className="admin-row" key={l.id}><div className="grow"><b>{l.title}</b><div className="muted small">{user(l.sellerId)?.name} · {l.status} · {l.reports} {t('signalement(s)', 'report(s)')}</div></div>
              <button className="btn primary small" onClick={() => dispatch({ type: 'moderate', listingId: l.id, approve: true })}>{t('Publier', 'Publish')}</button>
              <button className="btn ghost small" onClick={() => dispatch({ type: 'moderate', listingId: l.id, approve: false })}>{t('Refuser', 'Reject')}</button></div>
          ))}
          <h2>{t('Signalements', 'Reports')}</h2>
          {state.reports.length === 0 && <Empty text={t('Aucun signalement.', 'No reports.')} />}
          {state.reports.map((r) => <div className="admin-row" key={r.id}><div className="grow"><b>{title(r.listingId)}</b><div className="muted small">{r.reason} · {user(r.byUserId)?.name}</div></div>{r.handled ? <span className="pill pill-muted">{t('Traité', 'Handled')}</span> : <button className="btn ghost small" onClick={() => dispatch({ type: 'handleReport', id: r.id })}>{t('Marquer traité', 'Mark handled')}</button>}</div>)}
          <h2>{t('Tentatives de contournement bloquées', 'Blocked bypass attempts')}</h2>
          {state.blocked.length === 0 && <Empty text={t('Aucune tentative.', 'No attempts.')} />}
          {state.blocked.map((b) => <div className="admin-row" key={b.id}><div className="grow"><b>{user(b.userId)?.name}</b><div className="muted small">« {b.text} » · {b.reasons.join(', ')}</div></div></div>)}
        </>
      )}

      {current === 'disputes' && (
        <>
          <h2>{t('Litiges', 'Disputes')}</h2>
          {disputes.length === 0 && <Empty text={t('Aucun litige.', 'No disputes.')} />}
          {disputes.map((o) => {
            const dp = o.dispute!
            return (
              <div className="dispute" key={o.id}>
                <div className="row-between"><b>{title(o.listingId)}</b><Money n={o.amount} /></div>
                <div className="muted small">{t('Ouvert par', 'Opened by')} {user(dp.openedBy)?.name} · {dp.reason}</div>
                <div className="muted small">{t('Statut', 'Status')} : {dp.status}{dp.status !== 'decided' && <> · {t('décision avant', 'decide before')} <Countdown to={dp.openedAt + DISPUTE_MAX} /></>}</div>
                {o.messages.length > 0 && <details><summary>{t('Messages de la commande', 'Order messages')} ({o.messages.length})</summary>{o.messages.map((m) => <p key={m.id} className="small">{user(m.fromId)?.name} : {m.text}</p>)}</details>}
                {dp.status !== 'decided' && (
                  <>
                    <div className="row gap wrap">
                      <button className="btn ghost small" onClick={() => dispatch({ type: 'disputeAdvance', orderId: o.id, status: 'evidence' })}>{t('Demander des preuves', 'Request evidence')}</button>
                      <button className="btn ghost small" onClick={() => dispatch({ type: 'disputeAdvance', orderId: o.id, status: 'review' })}>{t('Mettre en examen', 'Start review')}</button>
                    </div>
                    <input placeholder={t('Note de décision', 'Decision note')} value={note[o.id] ?? ''} onChange={(e) => setNote({ ...note, [o.id]: e.target.value })} />
                    <div className="row gap wrap">
                      {([['refund', t('Rembourser l\u2019acheteur', 'Refund buyer')], ['pay_seller', t('Payer le vendeur', 'Pay seller')], ['split', t('Partager', 'Split')]] as [DisputeDecision, string][]).map(([k, label]) => (
                        <button key={k} className="btn primary small" onClick={() => dispatch({ type: 'disputeDecide', orderId: o.id, decision: k, note: note[o.id] ?? '' })}>{label}</button>
                      ))}
                    </div>
                  </>
                )}
                {dp.status === 'decided' && <p className="pill pill-ok">{t('Tranché', 'Decided')} : {dp.decision}</p>}
              </div>
            )
          })}
        </>
      )}

      {current === 'pay' && (
        <>
          <h2>{t('Soldes du grand livre', 'Ledger balances')}</h2>
          <div className="kpis">
            <div><b><Money n={escrow} /></b><span>{t('séquestre', 'escrow')}</span></div>
            <div><b><Money n={balanceOf(state.ledger, 'platform')} /></b><span>{t('plateforme', 'platform')}</span></div>
            <div><b><Money n={balanceOf(state.ledger, 'aggregator_fees')} /></b><span>{t('frais agrégateur', 'aggregator fees')}</span></div>
          </div>
          <h2>{t('Dernières écritures', 'Latest entries')}</h2>
          <div className="table-wrap"><table className="ledger">
            <thead><tr><th>{t('Date', 'Date')}</th><th>De</th><th>Vers</th><th>{t('Montant', 'Amount')}</th><th>{t('Motif', 'Memo')}</th></tr></thead>
            <tbody>{[...state.ledger].reverse().slice(0, 40).map((e) => <tr key={e.id}><td>{new Date(e.at).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' })}</td><td>{e.from}</td><td>{e.to}</td><td>{fcfa(e.amount)}</td><td>{e.memo}</td></tr>)}</tbody>
          </table></div>
          <p className="muted small">{t('Le grand livre s\u2019écrit en ajout seulement : aucune écriture n\u2019est modifiée ni effacée.', 'The ledger is append-only: no entry is edited or deleted.')}</p>
        </>
      )}

      {current === 'users' && (
        <div className="table-wrap"><table className="ledger">
          <thead><tr><th>{t('Nom', 'Name')}</th><th>Rôle</th><th>MoMo</th><th>ID</th><th>{t('Niveau', 'Level')}</th><th>{t('Ventes', 'Sales')}</th><th>{t('Sanction', 'Sanction')}</th></tr></thead>
          <tbody>{state.users.map((u) => <tr key={u.id}><td>{u.name}</td><td>{u.role}</td><td>{u.verified.momo ? '✓' : '—'}</td><td>{u.verified.identity ? '✓' : '—'}</td><td>N{computeLevel(u)}</td><td>{u.sales}</td><td>{u.sanctionUntil && u.sanctionUntil > now ? t('Bloqué', 'Blocked') : '—'}</td></tr>)}</tbody>
        </table></div>
      )}

      {current === 'settings' && (
        <div className="info-card">
          <div><span className="muted">{t('Commission ordinaire / boutique', 'Commission ordinary / shop')}</span><b>{COMMISSION_ORDINARY * 100} % / {COMMISSION_SHOP * 100} %</b></div>
          <div><span className="muted">{t('Frais d\u2019agrégateur (hypothèse)', 'Aggregator fee (assumption)')}</span><b>{AGGREGATOR_FEE * 100} %</b></div>
          <div><span className="muted">{t('Libération automatique', 'Automatic release')}</span><b>{AUTO_RELEASE_AFTER / 3600000} h</b></div>
          <div><span className="muted">{t('Remboursement vendeur absent', 'Seller no-show refund')}</span><b>{SELLER_NO_SHOW_AFTER / 3600000} h</b></div>
          <div><span className="muted">{t('Solde d\u2019enchère', 'Auction balance')}</span><b>{BALANCE_WINDOW / 3600000} h</b></div>
          <div><span className="muted">{t('Décision de litige', 'Dispute decision')}</span><b>{DISPUTE_MAX / 3600000} h max</b></div>
          <div><span className="muted">{t('Abonnement boutique', 'Shop plan')}</span><b>{fcfa(SHOP_MONTHLY)} / {fcfa(SHOP_ANNUAL)}</b></div>
          <div><span className="muted">Boosts</span><b>{BOOSTS.map((b) => `${b.id}: ${fcfa(b.price)}`).join(' · ')}</b></div>
          <p className="muted small">{t('Lecture seule dans le prototype ; modifiables par l\u2019administrateur dans le produit final.', 'Read-only in the prototype; editable by the admin in the final product.')}</p>
        </div>
      )}

      {current === 'audit' && (
        <>
          {state.audit.length === 0 && <Empty text={t('Aucune action sensible enregistrée.', 'No sensitive action recorded.')} />}
          {state.audit.map((a) => <div className="admin-row" key={a.id}><div className="grow"><b>{a.what}</b><div className="muted small">{a.who} · {new Date(a.at).toLocaleString()}</div></div></div>)}
        </>
      )}
    </div>
  )
}
