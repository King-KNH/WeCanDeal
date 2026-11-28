import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState, type Dispatch, type ReactNode } from 'react'
import { reducer, type Action } from './reducer'
import { seedState } from '../data/seed'
import type { State } from './state'
import type { User } from '../domain/types'

const KEY = 'wecandeal-demo-v1'

function load(): State {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as State
      if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.listings)) return { ...parsed, toast: null, seenSplash: false }
    }
  } catch { /* données illisibles : on repart des données de démonstration */ }
  return seedState(Date.now())
}

interface Ctx {
  state: State
  dispatch: Dispatch<Action>
  me: User | undefined
  lang: 'fr' | 'en'
  t: (fr: string, en?: string) => string
}

const StoreContext = createContext<Ctx | null>(null)

export function StoreProvider({ children, initial }: { children: ReactNode; initial?: State }) {
  const [state, dispatch] = useReducer(reducer, undefined, () => initial ?? load())

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* stockage plein ou indisponible */ }
  }, [state])

  // Les règles de temps (fin d'enchère, libération automatique, remboursement) sont appliquées régulièrement.
  useEffect(() => {
    const id = window.setInterval(() => dispatch({ type: 'tick' }), 5000)
    return () => window.clearInterval(id)
  }, [])

  const lang = state.settings.lang
  const t = useCallback((fr: string, en?: string) => (lang === 'en' && en ? en : fr), [lang])
  const me = useMemo(() => state.users.find((u) => u.id === state.meId), [state.users, state.meId])
  const value = useMemo(() => ({ state, dispatch, me, lang, t }), [state, me, lang, t])
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>
}

export function useStore(): Ctx {
  const c = useContext(StoreContext)
  if (!c) throw new Error('useStore doit être utilisé dans StoreProvider')
  return c
}

/** Heure de la démonstration (heure réelle + décalage), rafraîchie chaque seconde. */
export function useNow(intervalMs = 1000): number {
  const { state } = useStore()
  const [, setN] = useState(0)
  useEffect(() => {
    const id = window.setInterval(() => setN((x) => x + 1), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs])
  return Date.now() + state.clock
}
