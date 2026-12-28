import type { Account, Rank, SourceRecord, SourceStatus } from './types'

/** spec: SET-002 — spaces and line breaks around a pasted key do not matter. */
export function cleanKey(input: string): string {
  return input.trim()
}

/** A key with other characters cannot be sent in a request at all. */
export function canBeSent(key: string): boolean {
  return /^[\x21-\x7e]+$/.test(key)
}

/** spec: NFR-SEC-001 — the only part of a stored key that is ever shown. */
export function keyEnd(key: string): string {
  return key.slice(-4)
}

/** spec: SET-005 */
export function withState(record: SourceRecord): SourceStatus {
  const { lastSuccessAt, lastErrorAt } = record
  if (lastSuccessAt === null && lastErrorAt === null) return { ...record, state: 'never' }
  if (lastErrorAt !== null && (lastSuccessAt === null || lastErrorAt >= lastSuccessAt)) return { ...record, state: 'failing' }
  // spec: SET-005.S4 — data files from before CR-0018 still hold the error of a source that works.
  return { ...record, lastErrorAt: null, lastError: null, state: 'working' }
}

/** Data Dragon says "16.24.1", players say "16.24". */
export function patchName(version: string): string {
  return version.split('.').slice(0, 2).join('.')
}

/**
 * spec: ACC-001.S3 — splits "Name#TAG". The game client adds invisible characters when a Riot ID is copied.
 */
export function parseRiotId(input: string): { name: string; tag: string } | null {
  const text = input.replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g, '')
  const [name = '', tag = '', ...rest] = text.split('#').map((part) => part.trim())
  return name && tag && rest.length === 0 && name.length <= 32 && tag.length <= 16 ? { name, tag } : null
}

const TIERS: Record<string, string> = {
  IRON: 'I',
  BRONZE: 'B',
  SILVER: 'S',
  GOLD: 'G',
  PLATINUM: 'P',
  EMERALD: 'E',
  DIAMOND: 'D',
  MASTER: 'M',
  GRANDMASTER: 'GM',
  CHALLENGER: 'C',
}
const DIVISIONS: Record<string, string> = { I: '1', II: '2', III: '3', IV: '4' }

/** spec: ACC-007.S1 — "G2" for Gold II. The tiers above Diamond have no divisions. */
export function rankShort(rank: Rank | null): { text: string; division: string } {
  if (!rank) return { text: '', division: '' }
  const divided = !['MASTER', 'GRANDMASTER', 'CHALLENGER'].includes(rank.tier)
  const division = divided ? rank.division : ''
  return { text: (TIERS[rank.tier] ?? rank.tier) + (DIVISIONS[division] ?? ''), division }
}

/** The name of an account, with its tag when two accounts have the same name. */
export function shownName(id: string, accounts: Pick<Account, 'id' | 'name' | 'tag'>[]): string {
  const account = accounts.find((each) => each.id === id)
  if (!account) return ''
  const twice = accounts.some((each) => each.id !== id && each.name.toLowerCase() === account.name.toLowerCase())
  return twice ? `${account.name}#${account.tag}` : account.name
}

/** Two letters in place of a champion picture. */
export function initials(name: string): string {
  const [first = '', second] = name.replace(/['’]/g, '').split(/[^\p{L}]+/u).filter(Boolean)
  return second ? first.charAt(0) + second.charAt(0) : first.slice(0, 2)
}
