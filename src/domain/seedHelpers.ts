import type { LedgerEntry } from './types'
import { entry } from './rules'

export { DAY, HOUR, MINUTE } from './rules'

export function createLedgerFrom(entries: Omit<LedgerEntry, 'id'>[]): LedgerEntry[] {
  return entries.map(entry)
}

export function balanceOfMap(entries: LedgerEntry[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const e of entries) {
    out[e.to] = (out[e.to] ?? 0) + e.amount
    out[e.from] = (out[e.from] ?? 0) - e.amount
  }
  return out
}
