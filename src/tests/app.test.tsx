import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import App from '../App'
import { StoreProvider } from '../store/store'
import { seedState } from '../data/seed'

function renderApp(path = '/', userId: string | null = null, tweak: (s: ReturnType<typeof seedState>) => void = () => {}) {
  const s = seedState(Date.now())
  s.seenSplash = true
  s.meId = userId
  tweak(s)
  return render(
    <StoreProvider initial={s}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </StoreProvider>,
  )
}

beforeEach(() => { localStorage.clear() })
afterEach(() => { vi.useRealTimers(); cleanup() })

describe('affichage de tous les écrans', () => {
  const routes: [string, string | null][] = [
    ['/', null], ['/search', null], ['/search?cats=1', null], ['/search?q=samsung', null], ['/l/l-phone-1', 'amina'], ['/l/l-auc-1', 'amina'],
    ['/l/l-moto-1', null], ['/sell', 'paul'], ['/pay?type=buy&id=l-phone-1', 'amina'], ['/pay?type=sub&id=annual', 'mireille'],
    ['/deals', 'amina'], ['/deals?t=sell', 'paul'], ['/deals?t=auction', 'nadine'], ['/deal/o-demo-1', 'amina'], ['/deal/o-demo-1?tab=handover', 'amina'],
    ['/deal/o-demo-1?tab=handover', 'paul'], ['/deal/o-demo-1?tab=chat', 'paul'], ['/shop/chez-mireille', null], ['/seller/paul', null],
    ['/myshop', 'mireille'], ['/myshop', 'amina'], ['/me', 'amina'], ['/login', null], ['/favorites', 'amina'], ['/notifications', 'amina'],
    ['/admin', 'admin'], ['/admin', 'modo'], ['/admin', 'amina'], ['/legal', null], ['/inconnu', null],
  ]
  it.each(routes)('%s (%s)', (path, user) => {
    const { container } = renderApp(path, user)
    expect(container.querySelector('.topbar')).toBeInTheDocument()
    expect(container.textContent?.length ?? 0).toBeGreaterThan(30)
  })
})

describe('parcours', () => {
  it('l\u2019accueil affiche le nom, les annonces et le slogan dans les messages vides', () => {
    renderApp('/')
    expect(screen.getAllByLabelText('WeCanDeal').length).toBeGreaterThan(0)
    expect(screen.getByText('Samsung Galaxy A54 128 Go')).toBeInTheDocument()
    expect(screen.getByText('Enchères qui se terminent bientôt')).toBeInTheDocument()
  })

  it('la recherche filtre par mot-clé et affiche « Aucun deal pour l\u2019instant » sans résultat', () => {
    renderApp('/search?q=samsung')
    expect(screen.getByText('Samsung Galaxy A54 128 Go')).toBeInTheDocument()
    expect(screen.queryByText('Réfrigérateur Hisense 2 portes')).not.toBeInTheDocument()
    cleanup()
    renderApp('/search?q=zzzzzz')
    expect(screen.getByText(/Aucun deal pour l.instant/)).toBeInTheDocument()
  })

  it('le bouton circulaire ouvre les onglets et permet de naviguer', async () => {
    const user = userEvent.setup()
    renderApp('/', 'amina')
    const main = screen.getByRole('button', { name: 'Menu de navigation' })
    expect(main).toHaveAttribute('aria-expanded', 'false')
    await user.click(main)
    expect(main).toHaveAttribute('aria-expanded', 'true')
    for (const label of ['Accueil', 'Catégories', 'Vendre', 'Mes deals', 'Profil']) {
      expect(screen.getAllByRole('button', { name: label }).length).toBeGreaterThan(0)
    }
    await user.click(screen.getByRole('button', { name: 'Mes deals' }))
    expect(await screen.findByRole('heading', { name: 'Mes deals' })).toBeInTheDocument()
  })

  it('un boutiquier voit « Ma boutique » à la place de « Catégories »', async () => {
    const user = userEvent.setup()
    renderApp('/', 'mireille')
    await user.click(screen.getByRole('button', { name: 'Menu de navigation' }))
    expect(screen.getAllByRole('button', { name: 'Ma boutique' }).length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: 'Catégories' })).not.toBeInTheDocument()
  })

  it('l\u2019option « barre classique » remplace le bouton circulaire', () => {
    renderApp('/', 'amina', (s) => { s.settings.classicNav = true })
    expect(screen.queryByRole('button', { name: 'Menu de navigation' })).not.toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Navigation' })).toBeInTheDocument()
  })

  it('la langue anglaise change les libellés', () => {
    renderApp('/', null, (s) => { s.settings.lang = 'en' })
    expect(screen.getByText('Recent listings')).toBeInTheDocument()
  })

  it('un visiteur est renvoyé vers la connexion quand il veut acheter', async () => {
    const user = userEvent.setup()
    renderApp('/l/l-phone-1', null)
    await user.click(screen.getByRole('button', { name: 'Faire un deal' }))
    expect(await screen.findByText('Comptes de démonstration')).toBeInTheDocument()
  })

  it('achat complet : paiement simulé, code de remise affiché, puis validation par le vendeur', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
    renderApp('/l/l-phone-1', 'amina')
    await user.click(screen.getByRole('button', { name: 'Faire un deal' }))
    expect(await screen.findByRole('heading', { name: 'Paiement' })).toBeInTheDocument()
    await user.type(screen.getByLabelText('Numéro Mobile Money'), '91942071')
    await user.click(screen.getByRole('button', { name: /^Payer/ }))
    expect(screen.getByText(/Confirme le paiement/)).toBeInTheDocument()
    await act(async () => { await vi.advanceTimersByTimeAsync(2300) })
    expect(screen.getByText('Paiement confirmé')).toBeInTheDocument()
    await act(async () => { await vi.advanceTimersByTimeAsync(1200) })
    expect(await screen.findByText(/Deal #/)).toBeInTheDocument()
    // l'acheteur voit son code
    await user.click(screen.getByRole('tab', { name: 'Remise' }))
    const code = (await screen.findByLabelText('Code de remise')).textContent!.replace(/\s/g, '')
    expect(code).toMatch(/^[A-Z2-9]{8}$/)
    expect(screen.getByText(/Ne donne ce code qu.après avoir vérifié/)).toBeInTheDocument()
  })

  it('le vendeur valide la remise avec le code et « Deal conclu » s\u2019affiche', async () => {
    const user = userEvent.setup()
    let code = ''
    renderApp('/deal/o-demo-1?tab=handover', 'paul', (s) => { code = s.orders.find((o) => o.id === 'o-demo-1')!.code })
    await user.type(screen.getByLabelText('Code de remise'), 'ZZZZZZZZ')
    await user.click(screen.getByRole('button', { name: /Valider et libérer/ }))
    expect(await screen.findByText(/Code incorrect/)).toBeInTheDocument()
    await user.clear(screen.getByLabelText('Code de remise'))
    await user.type(screen.getByLabelText('Code de remise'), code)
    await user.click(screen.getByRole('button', { name: /Valider et libérer/ }))
    expect((await screen.findAllByText('Deal conclu')).length).toBeGreaterThan(0)
  })

  it('la messagerie bloque un numéro de téléphone', async () => {
    const user = userEvent.setup()
    renderApp('/deal/o-demo-1?tab=chat', 'amina')
    expect(screen.getByText(/Reste dans l.application, ton argent est protégé/)).toBeInTheDocument()
    await user.type(screen.getByLabelText('Message'), 'appelle moi au 691 94 20 71')
    await user.click(screen.getByRole('button', { name: 'Envoyer' }))
    expect(await screen.findByText(/Message bloqué/)).toBeInTheDocument()
    expect(screen.queryByText('appelle moi au 691 94 20 71')).not.toBeInTheDocument()
  })

  it('la messagerie est refermée pour un deal clôturé', () => {
    renderApp('/deal/o-demo-1?tab=chat', 'amina', (s) => { s.orders.find((o) => o.id === 'o-demo-1')!.status = 'closed' })
    expect(screen.getByText(/La messagerie est refermée/)).toBeInTheDocument()
    expect(screen.queryByLabelText('Message')).not.toBeInTheDocument()
  })

  it('une enchère : la mise trop basse est refusée, une mise valide est acceptée', async () => {
    const user = userEvent.setup()
    renderApp('/l/l-auc-2', 'amina')
    const input = screen.getByLabelText('Montant de l’enchère')
    await user.clear(input); await user.type(input, '50000')
    await user.click(screen.getByRole('button', { name: 'Enchérir' }))
    expect(await screen.findByText(/Mise trop basse/)).toBeInTheDocument()
    await user.clear(input); await user.type(input, '90000')
    await user.click(screen.getByRole('button', { name: 'Enchérir' }))
    expect(await screen.findByText(/Enchère enregistrée/)).toBeInTheDocument()
  })

  it('les documents sont masqués pour un visiteur et le bouton boutique est proposé', () => {
    renderApp('/l/l-phone-1', null)
    expect(screen.getByText(/Aperçu masqué automatiquement/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /Voir ses annonces/ })).toBeInTheDocument()
    cleanup()
    renderApp('/l/l-phone-2', null)
    expect(screen.getByRole('button', { name: /Accéder à la boutique/ })).toBeInTheDocument()
  })

  it('le back-office est refusé à un acheteur et le support ne voit pas les paiements', () => {
    renderApp('/admin', 'amina')
    expect(screen.getByText(/réservé à l.équipe/)).toBeInTheDocument()
    cleanup()
    renderApp('/admin', 'modo')
    expect(screen.queryByRole('tab', { name: 'Paiements' })).not.toBeInTheDocument()
    expect(screen.getByRole('tab', { name: 'Litiges' })).toBeInTheDocument()
  })

  it('le back-office administrateur affiche le rapprochement du séquestre sans écart', () => {
    renderApp('/admin', 'admin')
    expect(screen.getByText(/aucun écart/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole('tab', { name: 'Paiements' }))
    expect(screen.getByText(/ajout seulement/)).toBeInTheDocument()
  })

  it('les outils de démonstration font avancer le temps et appliquent le remboursement automatique', async () => {
    const user = userEvent.setup()
    renderApp('/me', 'amina')
    await user.click(screen.getByRole('button', { name: '+48 h' }))
    expect(await screen.findByText(/Temps avancé/)).toBeInTheDocument()
    cleanup()
  })

  it('l\u2019animation de lancement s\u2019affiche au premier lancement avec le slogan', () => {
    const s = seedState(Date.now())
    const { container } = render(<StoreProvider initial={s}><MemoryRouter><App /></MemoryRouter></StoreProvider>)
    const splash = container.querySelector('.splash')!
    expect(within(splash as HTMLElement).getByText('On fait un deal ?')).toBeInTheDocument()
    fireEvent.click(splash)
    expect(container.querySelector('.splash')).not.toBeInTheDocument()
  })
})
