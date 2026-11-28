import { flushSync } from 'react-dom'
import { useCallback } from 'react'
import { useNavigate } from 'react-router'
import { useStore } from './store/store'

interface ViewTransitionLike { ready?: Promise<unknown>; finished?: Promise<unknown>; updateCallbackDone?: Promise<unknown> }
type VT = Document & { startViewTransition?: (cb: () => void) => ViewTransitionLike }

/** Navigation avec transition fluide (la photo de l'annonce « grandit » vers la fiche) quand le navigateur le permet. */
export function useGo() {
  const navigate = useNavigate()
  const { state } = useStore()
  const calm = state.settings.reducedMotion || state.settings.economy
  return useCallback((to: string | number) => {
    const doc = document as VT
    const reduced = typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const run = () => { if (typeof to === 'number') navigate(to); else navigate(to) }
    if (!calm && !reduced && typeof doc.startViewTransition === 'function') {
      try {
        const vt = doc.startViewTransition(() => { flushSync(run) })
        // Une transition interrompue (changement rapide de page) ne doit jamais produire d'erreur visible.
        for (const p of [vt?.ready, vt?.finished, vt?.updateCallbackDone]) p?.catch(() => {})
      } catch { run() }
    } else run()
    window.scrollTo?.({ top: 0 })
  }, [navigate, calm])
}
