import { Download, LogOut, ShieldCheck, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useGo } from '../hooks'
import { useStore } from '../store/store'
import { Avatar, Empty, LevelBadge, Money, Section, Stars } from '../components/ui'
import { ListingCard } from '../components/listing-card'
import { LEVEL_NAMES, LEVEL_NAMES_EN, computeLevel } from '../domain/rules'
import { Wordmark } from '../components/nav'
import { visibleListings } from './home'

export function Login() {
  const { state, dispatch, t } = useStore()
  const go = useGo()
  const [accept, setAccept] = useState(false)
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const demo = state.users.filter((u) => u.demoLabel)
  const enter = (id: string, to = '/') => { dispatch({ type: 'login', userId: id }); go(to) }
  return (
    <div className="screen login">
      <div className="login-brand"><Wordmark /><p className="slogan">{t('On fait un deal ?', 'Shall we make a deal?')}</p></div>
      <label className="field">{t('Adresse e-mail', 'E-mail address')}<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" /></label>
      <label className="field">{t('Mot de passe', 'Password')}<input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" /></label>
      <label className="check"><input type="checkbox" checked={accept} onChange={(e) => setAccept(e.target.checked)} /> {t('J\u2019accepte les CGU, la politique de confidentialité et la pénalité de 10 % en cas de solde d\u2019enchère non payé.', 'I accept the Terms, the privacy policy and the 10 % penalty if an auction balance is not paid.')}</label>
      <button className="btn primary big" disabled={!accept || !email || !pw} onClick={() => enter('amina')}>{t('Se connecter / S\u2019inscrire', 'Log in / Sign up')}</button>
      <button className="btn ghost big" disabled={!accept} onClick={() => enter('amina')}>{t('Continuer avec Google (démo)', 'Continue with Google (demo)')}</button>
      <p className="muted small">{t('Prototype : la connexion est simulée. Choisis un compte de démonstration pour explorer chaque rôle.', 'Prototype: login is simulated. Pick a demo account to explore each role.')}</p>
      <Section title={t('Comptes de démonstration', 'Demo accounts')}>
        <div className="demo-accounts">
          {demo.map((u) => (
            <button key={u.id} className="demo-acc" onClick={() => enter(u.id, u.role === 'admin' ? '/admin' : '/')}>
              <Avatar name={u.name} size={34} /><span><b>{u.name}</b><br /><span className="muted small">{u.demoLabel}</span></span>
            </button>
          ))}
        </div>
      </Section>
    </div>
  )
}

export function Notifications() {
  const { state, me, dispatch, t } = useStore()
  const go = useGo()
  if (!me) return <div className="screen"><Empty text={t('Connecte-toi pour voir tes notifications.', 'Log in to see your notifications.')} /><button className="btn primary" onClick={() => go('/login')}>{t('Se connecter', 'Log in')}</button></div>
  const list = state.notices.filter((n) => n.userId === me.id)
  return (
    <div className="screen">
      <div className="row-between"><h1>{t('Notifications', 'Notifications')}</h1>{list.some((n) => !n.read) && <button className="link-btn" onClick={() => dispatch({ type: 'readNotices' })}>{t('Tout marquer comme lu', 'Mark all as read')}</button>}</div>
      <p className="muted small">{t('Notifications dans l\u2019application. Les e-mails sont réservés aux événements critiques.', 'In-app notifications. E-mails are reserved for critical events.')}</p>
      {list.length === 0 ? <Empty text={t('Rien pour l\u2019instant.', 'Nothing yet.')} /> : list.map((n) => <div key={n.id} className={n.read ? 'notice' : 'notice unread'}><p>{n.text}</p><time className="muted small">{new Date(n.at).toLocaleString(undefined, { dateStyle: 'short', timeStyle: 'short' })}</time></div>)}
    </div>
  )
}

export function Favorites() {
  const { state, me, t } = useStore()
  const go = useGo()
  if (!me) return <div className="screen"><Empty text={t('Connecte-toi pour voir tes favoris.', 'Log in to see your favorites.')} /><button className="btn primary" onClick={() => go('/login')}>{t('Se connecter', 'Log in')}</button></div>
  const favs = state.listings.filter((l) => (state.favorites[me.id] ?? []).includes(l.id))
  return (
    <div className="screen">
      <h1>{t('Favoris', 'Favorites')}</h1>
      {favs.length === 0 ? <Empty text={t('Aucun favori pour l\u2019instant', 'No favorites yet')} /> : <div className="grid">{favs.map((l) => <ListingCard key={l.id} l={l} />)}</div>}
    </div>
  )
}

export function Profile() {
  const { state, me, dispatch, lang, t } = useStore()
  const go = useGo()
  if (!me) return <div className="screen"><Empty text={t('Connecte-toi pour voir ton profil.', 'Log in to see your profile.')} /><button className="btn primary" onClick={() => go('/login')}>{t('Se connecter', 'Log in')}</button></div>
  const lvl = computeLevel(me)
  const names = lang === 'en' ? LEVEL_NAMES_EN : LEVEL_NAMES
  const mine = visibleListings(state.listings).filter((l) => l.sellerId === me.id)
  const pending = state.listings.filter((l) => l.sellerId === me.id && (l.status === 'review' || l.status === 'rejected'))
  const searches = state.searches[me.id] ?? []
  const reviews = state.orders.filter((o) => o.sellerId === me.id && o.review)
  const s = state.settings
  const exportData = () => {
    const data = { profil: me, annonces: state.listings.filter((l) => l.sellerId === me.id), commandes: state.orders.filter((o) => o.buyerId === me.id || o.sellerId === me.id), favoris: state.favorites[me.id] ?? [] }
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'mes-donnees-wecandeal.json'; a.click(); URL.revokeObjectURL(a.href)
  }
  return (
    <div className="screen">
      <div className="profile-head">
        <Avatar name={me.name} size={60} />
        <div><h1>{me.name}</h1><div className="row gap wrap"><LevelBadge user={me} /><Stars value={me.rating} count={me.ratingCount} /></div>
          <p className="muted small">{me.sales} {t('ventes', 'sales')} · {me.purchases} {t('achats', 'purchases')} · {me.district}</p></div>
      </div>

      <Section title={t('Vérifications', 'Verifications')}>
        <div className="verif">
          <div><ShieldCheck size={16} /> {t('Compte Mobile Money', 'Mobile Money account')}<span className={me.verified.momo ? 'pill pill-ok' : 'pill pill-bad'}>{me.verified.momo ? t('Vérifié', 'Verified') : t('À vérifier', 'To verify')}</span>
            {!me.verified.momo && <button className="link-btn" onClick={() => dispatch({ type: 'verify', kind: 'momo' })}>{t('Vérifier (simulation)', 'Verify (simulation)')}</button>}</div>
          <div><ShieldCheck size={16} /> {t('Pièce d\u2019identité', 'ID document')}<span className={me.verified.identity ? 'pill pill-ok' : 'pill pill-muted'}>{me.verified.identity ? t('Vérifiée', 'Verified') : t('Non fournie', 'Not provided')}</span>
            {!me.verified.identity && <button className="link-btn" onClick={() => dispatch({ type: 'verify', kind: 'identity' })}>{t('Vérifier (simulation)', 'Verify (simulation)')}</button>}</div>
        </div>
        {me.sanctionUntil && me.sanctionUntil > Date.now() + state.clock && <div className="banner warn">{t('Ton compte est temporairement bloqué suite à une pénalité d\u2019enchère.', 'Your account is temporarily blocked after an auction penalty.')}</div>}
      </Section>

      <Section title={t('Niveaux de confiance', 'Trust levels')}>
        <ol className="levels">{names.map((n, i) => <li key={n} className={i + 1 === lvl ? 'cur' : i + 1 < lvl ? 'past' : ''}><span>N{i + 1}</span> {n}</li>)}</ol>
        <p className="muted small">{t('Les niveaux se gagnent par des deals réels et peuvent baisser si les litiges s\u2019accumulent.', 'Levels are earned through real deals and can drop if disputes pile up.')}</p>
      </Section>

      <Section title={t('Mes annonces', 'My listings')} action={<button className="link-btn" onClick={() => go('/sell')}>{t('Vendre', 'Sell')}</button>}>
        {mine.length + pending.length === 0 ? <Empty text={t('Aucune annonce.', 'No listings.')} /> : <div className="grid">{[...pending, ...mine].map((l) => <ListingCard key={l.id} l={l} />)}</div>}
      </Section>

      <Section title={t('Alertes de recherche', 'Search alerts')}>
        {searches.length ? <div className="chips">{searches.map((q) => <span className="chip static" key={q}>{q}<button className="x" onClick={() => dispatch({ type: 'deleteSearch', q })} aria-label="Supprimer">×</button></span>)}</div> : <p className="muted small">{t('Aucune alerte. Enregistre une recherche depuis la page de recherche.', 'No alerts. Save a search from the search page.')}</p>}
      </Section>

      <Section title={t('Avis reçus', 'Reviews received')}>
        {reviews.length ? reviews.map((o) => <div className="review" key={o.id}><b>{'★'.repeat(o.review!.stars)}</b> {o.review!.comment}</div>) : <p className="muted small">{t('Aucun avis pour l\u2019instant.', 'No reviews yet.')}</p>}
      </Section>

      <Section title={t('Paramètres', 'Settings')}>
        <label className="field">{t('Langue', 'Language')}
          <select value={s.lang} onChange={(e) => dispatch({ type: 'settings', patch: { lang: e.target.value as 'fr' | 'en' } })}><option value="fr">Français</option><option value="en">English</option></select></label>
        <label className="check"><input type="checkbox" checked={s.economy} onChange={(e) => dispatch({ type: 'settings', patch: { economy: e.target.checked } })} /> {t('Mode économie de données (images réduites, animations coupées)', 'Data saver mode (smaller images, no animations)')}</label>
        <label className="check"><input type="checkbox" checked={s.classicNav} onChange={(e) => dispatch({ type: 'settings', patch: { classicNav: e.target.checked } })} /> {t('Barre de navigation classique en bas', 'Classic bottom navigation bar')}</label>
        <label className="check"><input type="checkbox" checked={s.reducedMotion} onChange={(e) => dispatch({ type: 'settings', patch: { reducedMotion: e.target.checked } })} /> {t('Réduire les animations', 'Reduce motion')}</label>
        <div className="row gap wrap">
          <a className="link-btn" href="#/legal">{t('CGU et confidentialité', 'Terms and privacy')}</a>
          <button className="link-btn" onClick={exportData}><Download size={14} /> {t('Copie de mes données', 'Copy of my data')}</button>
        </div>
      </Section>

      <Section title={t('Outils de démonstration', 'Demo tools')}>
        <p className="muted small">{t('Réservés au prototype : changer de compte, avancer le temps pour voir les règles automatiques (24 h, 48 h, fin d\u2019enchère), repartir de zéro.', 'Prototype only: switch account, fast-forward time to see automatic rules (24 h, 48 h, auction end), start over.')}</p>
        <div className="row gap wrap">
          <button className="btn ghost small" onClick={() => dispatch({ type: 'timeTravel', ms: 3600_000 })}>+1 h</button>
          <button className="btn ghost small" onClick={() => dispatch({ type: 'timeTravel', ms: 24 * 3600_000 })}>+24 h</button>
          <button className="btn ghost small" onClick={() => dispatch({ type: 'timeTravel', ms: 48 * 3600_000 })}>+48 h</button>
          <button className="btn ghost small" onClick={() => dispatch({ type: 'timeTravel', ms: 7 * 24 * 3600_000 })}>+7 {t('jours', 'days')}</button>
        </div>
        <div className="row gap wrap">
          <button className="btn ghost small" onClick={() => go('/login')}>{t('Changer de compte', 'Switch account')}</button>
          <button className="btn ghost small" onClick={() => { if (window.confirm(t('Remettre toutes les données de démonstration à zéro ?', 'Reset all demo data?'))) dispatch({ type: 'reset' }) }}>{t('Réinitialiser la démo', 'Reset demo')}</button>
        </div>
        {(me.role === 'admin' || me.role === 'moderator') && <button className="btn primary" onClick={() => go('/admin')}>{t('Ouvrir le back-office', 'Open back-office')}</button>}
        <div className="row gap wrap">
          <button className="link-btn" onClick={() => { dispatch({ type: 'logout' }); go('/') }}><LogOut size={14} /> {t('Se déconnecter', 'Log out')}</button>
          <button className="link-btn danger" onClick={() => { if (window.confirm(t('Supprimer le compte de démonstration (simulation) ?', 'Delete demo account (simulation)?'))) { dispatch({ type: 'logout' }); go('/') } }}><Trash2 size={14} /> {t('Supprimer mon compte', 'Delete my account')}</button>
        </div>
      </Section>
      <p className="muted small center"><Money n={0} /> {t('Prototype niveau 1 : données fictives, paiement simulé.', 'Level 1 prototype: fake data, simulated payment.')}</p>
    </div>
  )
}

export function Legal() {
  const { t } = useStore()
  return (
    <div className="screen legal">
      <h1>{t('CGU et confidentialité (résumé)', 'Terms and privacy (summary)')}</h1>
      <p className="banner warn">{t('Texte provisoire de démonstration : il doit être rédigé et validé par un juriste avant tout lancement.', 'Placeholder text for the demo: it must be written and validated by a lawyer before any launch.')}</p>
      <ul>
        <li>{t('Les paiements sont bloqués jusqu\u2019à la remise ; le code de remise reste chez l\u2019acheteur jusqu\u2019à vérification de l\u2019objet.', 'Payments are held until handover; the code stays with the buyer until the item is checked.')}</li>
        <li>{t('Enchères : acompte de 50 % ; si le solde n\u2019est pas payé sous 24 h, 10 % de l\u2019acompte sont retenus (5 % vendeur, 5 % plateforme), avec sanction du compte.', 'Auctions: 50 % deposit; if the balance is not paid within 24 h, 10 % of the deposit is withheld (5 % seller, 5 % platform) and the account is sanctioned.')}</li>
        <li>{t('Échanger des coordonnées avant paiement ou sortir de l\u2019application est interdit.', 'Exchanging contact details before payment or leaving the app is prohibited.')}</li>
        <li>{t('Données personnelles : accès, copie et suppression possibles depuis le profil.', 'Personal data: access, copy and deletion available from your profile.')}</li>
      </ul>
    </div>
  )
}
