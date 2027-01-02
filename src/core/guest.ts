// Guests: people whose games the player looks at, without a team. They count in nothing else. spec: LOOK
import type { Role } from './match'
import type { RegionId } from './regions'
import { addDays, dayOf, daysBetween, type TeamWait } from './team'
import type { AddResult, Champion, Ranks } from './types'

/** Who is not kept goes so many days after it was last opened. spec: LOOK-004, A-483 */
export const GUEST_DAYS = 14

/** The day on which a guest goes whose days began then, as `YYYY-MM-DD`. */
export const goesOn = (countsFrom: number) => addDays(dayOf(countsFrom), GUEST_DAYS)
export const isOver = ({ kept, countsFrom }: { kept: boolean; countsFrom: number }, now: number) => !kept && goesOn(countsFrom) <= dayOf(now)

/** `left`: so many days from today until it goes. */
export type Stay = { kept: true } | { kept: false; goes: string; left: number }
export const stayOf = ({ kept, countsFrom }: { kept: boolean; countsFrom: number }, now: number): Stay => {
  if (kept) return { kept }
  const goes = goesOn(countsFrom)
  return { kept, goes, left: Math.max(0, daysBetween(dayOf(now), goes)) }
}

/** What is still to come of a guest. */
export interface GuestLoad {
  loaded: number
  open: number
  /** Nobody knows yet how many games there are. */
  unlisted: boolean
  /** Null: not known, or not now. */
  doneAt: number | null
  waiting: TeamWait | null
}

/** A row of SCR-guests. */
export interface Guest {
  id: string
  /** Of the first account. */
  name: string
  accounts: { id: string; name: string; tag: string; region: RegionId; notFound: boolean }[]
  icon: number | null
  /** The best of its accounts. */
  ranks: Ranks
  /** The role it has the most games in, and how many of all that is. */
  role: { role: Role; share: number } | null
  /** The most played first. */
  champions: { champion: Champion; games: number }[]
  games: number
  wins: number
  lastGame: number | null
  openedAt: number
  /** When the account that is longest ago was looked at. Null: not every one yet. */
  lookedAt: number | null
  stay: Stay
  /** Null: nothing is left. */
  load: GuestLoad | null
}

/** Somebody who went by itself. spec: LOOK-004.S3 */
export interface GoneGuest {
  id: string
  name: string
  tag: string
  region: RegionId
  goneAt: number
}

export interface GuestsPage {
  /** The one that was opened last comes first. */
  guests: Guest[]
  gone: GoneGuest[]
}

/** What the profile of a guest says about it. */
export interface GuestInfo {
  stay: Stay
  load: GuestLoad | null
  /** The games without the gold at 15 minutes that Riot may still have. `loading`: they were asked for. spec: LOOK-002.S4 */
  gold: { open: number; loading: boolean; seconds: number }
}

export type GuestProblem = Extract<AddResult, { ok: false }>
/** `existed`: a guest had this account already. `mine`: it is one of the own accounts, and nobody was added. spec: LOOK-001 */
export type GuestResult = { ok: true; id: string; name: string; existed: boolean } | { ok: false; reason: 'mine'; name: string } | GuestProblem
