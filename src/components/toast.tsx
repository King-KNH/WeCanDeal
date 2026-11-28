import { useEffect, useState } from 'react'
import { useStore } from '../store/store'

const TEXT: Record<string, [string, string]> = {
  search_saved: ['Recherche enregistrée : tu seras alerté.', 'Search saved: you will be alerted.'],
  time_travel: ['Temps avancé (démonstration). Les règles automatiques ont été appliquées.', 'Time advanced (demo). Automatic rules applied.'],
  unavailable: ['Action impossible dans l\u2019état actuel.', 'Not possible in the current state.'],
  own_listing: ['C\u2019est ta propre annonce.', 'This is your own listing.'],
  sanctioned: ['Ton compte est temporairement bloqué.', 'Your account is temporarily blocked.'],
  need_momo: ['Vérifie ton compte Mobile Money dans ton profil avant de continuer.', 'Verify your Mobile Money account in your profile first.'],
  paid: ['Paiement confirmé. L\u2019argent est bloqué jusqu\u2019à la remise.', 'Payment confirmed. Funds are held until handover.'],
  bid_closed: ['Cette enchère est terminée.', 'This auction has ended.'],
  bid_own_listing: ['Tu ne peux pas enchérir sur ton annonce.', 'You cannot bid on your own listing.'],
  bid_too_low: ['Mise trop basse : respecte le palier de +10 %.', 'Bid too low: respect the +10 % step.'],
  bid_sanctioned: ['Ton compte est bloqué : enchères impossibles.', 'Your account is blocked: bidding disabled.'],
  bid_ok: ['Enchère enregistrée. Acompte de 50 % bloqué.', 'Bid placed. 50 % deposit held.'],
  meeting_set: ['Rendez-vous proposé.', 'Meeting proposed.'],
  claimed: ['« J\u2019ai livré » enregistré : libération automatique dans 24 h sans réponse de l\u2019acheteur.', '“Delivered” recorded: automatic release in 24 h without buyer reply.'],
  bad_code: ['Code incorrect. Demande-le à l\u2019acheteur.', 'Wrong code. Ask the buyer.'],
  released: ['Remise validée : fonds libérés au vendeur.', 'Handover validated: funds released to the seller.'],
  blocked_contact: ['Message bloqué : les coordonnées ne sont pas autorisées. Reste dans l\u2019application.', 'Message blocked: contact details are not allowed. Stay in the app.'],
  chat_closed: ['La messagerie est refermée pour ce deal.', 'The chat is closed for this deal.'],
  closed: ['Deal clôturé. Merci !', 'Deal closed. Thank you!'],
  dispute_open: ['Litige ouvert. Les fonds sont gelés, décision sous 48 h.', 'Dispute opened. Funds frozen, decision within 48 h.'],
  forbidden: ['Réservé à la modération. Change de compte de démonstration dans le profil.', 'Staff only. Switch demo account in your profile.'],
  dispute_decided: ['Litige tranché.', 'Dispute decided.'],
  listing_rejected: ['Annonce refusée : des coordonnées ont été détectées.', 'Listing rejected: contact details detected.'],
  listing_review: ['Annonce envoyée en vérification.', 'Listing sent for review.'],
  reported: ['Merci, signalement transmis à la modération.', 'Thanks, report sent to moderation.'],
  relisted: ['Enchère relancée pour 3 jours.', 'Auction relisted for 3 days.'],
  shop_exists: ['Tu as déjà une boutique.', 'You already have a shop.'],
  need_identity: ['Une pièce d\u2019identité vérifiée est exigée pour ouvrir une boutique.', 'A verified ID is required to open a shop.'],
  free_month: ['Boutique créée : premier mois gratuit activé.', 'Shop created: first month free.'],
  shop_needs_plan: ['Boutique créée. Le mois gratuit est déjà utilisé : choisis une formule.', 'Shop created. Free month already used: choose a plan.'],
  subscribed: ['Abonnement activé.', 'Subscription active.'],
  shop_included: ['La visibilité boostée est déjà incluse dans ta boutique.', 'Boosted visibility is already included in your shop.'],
  boosted: ['Annonce boostée.', 'Listing boosted.'],
  verified: ['Vérification enregistrée (simulation).', 'Verification recorded (simulation).'],
  asked: ['Demande envoyée au vendeur (aucun message libre).', 'Request sent to the seller (no free text).'],
  saved: ['Enregistré.', 'Saved.'],
}

export function toastText(key: string, t: (fr: string, en?: string) => string): string {
  const e = TEXT[key]
  return e ? t(e[0], e[1]) : key
}

export function Toast() {
  const { state, t } = useStore()
  const [shown, setShown] = useState<number | null>(null)
  useEffect(() => {
    if (!state.toast) return
    setShown(state.toast.id)
    const id = window.setTimeout(() => setShown(null), 3600)
    return () => window.clearTimeout(id)
  }, [state.toast])
  if (!state.toast || shown !== state.toast.id) return null
  return <div className={`toast toast-${state.toast.kind}`} role="status" aria-live="polite">{toastText(state.toast.key, t)}</div>
}
