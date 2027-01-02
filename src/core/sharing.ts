// What the screens and the app core share about the shared database. spec: TEAM-001, TEAM-003, TEAM-012

/** Why the shared database is not used although there is a code. spec: TEAM-001.S5, TEAM-001.S6 */
export type SharingProblem = 'blocked' | 'offline' | 'newerDatabase' | 'olderDatabase' | 'usedUp' | 'full' | 'unexpected'

/** What the free plan of the shared database holds. spec: TEAM-009.S1 */
export const FREE_STORAGE = 1024 ** 3
/** From this share on somebody has to make room. */
export const NEARLY_FULL = 0.8

/** How far an exchange is. spec: TEAM-004.S3 */
export interface SharingProgress {
  way: 'giving' | 'taking'
  done: number
  all: number
}

/** An account that somebody without a Riot key waits for. spec: TEAM-006.S2 */
export interface AskedAccount {
  /** In the shared database. */
  id: string
  name: string
  /** How long it takes to load, in milliseconds. */
  duration: number
}
/** What this app could load for the others. spec: TEAM-006 */
export interface ForOthersPage {
  /** The player is asked about these. */
  question: AskedAccount[]
  /** All of them together take so long. */
  duration: number
  /** So many were put off, or stopped. */
  later: number
  /** So many are being loaded. */
  loading: number
}
export type ForOthersAnswer = { do: 'load'; ids: string[] } | { do: 'later' | 'ask' | 'stop' }

/** The code of this PC. Of the code itself only its end is ever shown. spec: TEAM-001.S4 */
export interface Sharing {
  end: string
  /** For whom it was made. */
  name: string
  since: number
  /** When the last exchange was finished. */
  lastAt: number | null
  problem: SharingProblem | null
  /** An exchange is running. */
  checking: boolean
  /** Null while nothing is given or taken. */
  progress: SharingProgress | null
  /** How many bytes the shared database has. Null before the first exchange since the start. spec: TEAM-009 */
  storage: number | null
  /** The shared database lacks the newest tables, and what needs them waits. spec: TEAM-001.S8 */
  isBehind: boolean
  /** Since when an own account waits for somebody with a Riot key. spec: TEAM-005.S5 */
  waitsSince: number | null
  forOthers: ForOthersPage
}

export type CodeProblem = 'notACode' | 'incomplete' | 'refused' | 'noTables' | 'notStored' | Exclude<SharingProblem, 'blocked'>
/** spec: TEAM-001.S1, TEAM-001.S2 */
export type CodeResult =
  | { ok: true; name: string }
  | { ok: false; reason: CodeProblem }
  /** To be asked first: the accounts here are those of somebody else. spec: TEAM-003.S6 */
  | { ok: false; reason: 'notYou'; name: string }

/** Somebody who has a code. */
export interface CodePerson {
  login: string
  name: string
  /** The player of the own team it was made for. */
  player: string | null
  lastAt: number | null
  blockedSince: number | null
}

/** What the owner of the database sees. spec: TEAM-012 */
export interface OwnerPage {
  /** `none`: no tables yet. `old`: they have to be brought up to date. */
  tables: 'none' | 'old' | 'ready'
  people: CodePerson[]
  /** The players of the own team who have no code yet. */
  players: { id: string; name: string }[]
}

export type OwnerProblem = 'notALogin' | 'refused' | 'notTheOwner' | 'closed' | Exclude<SharingProblem, 'blocked' | 'olderDatabase'>
export type OwnerResult = { ok: true; page: OwnerPage } | { ok: false; reason: OwnerProblem }

/** For a player of the own team, or for a free name. */
export type CodeFor = { player: string } | { name: string }
/** `trial`: it was made, did not pass, and is blocked again. `taken`: this person has one. */
export type MadeCode =
  | { ok: true; code: string; name: string; page: OwnerPage }
  | { ok: false; reason: OwnerProblem | 'trial' | 'taken' | 'noName'; page?: OwnerPage }

export const CODE_NAME_LENGTH = 40
/** As people type it. Null when nothing is left, or too much. */
export function codeName(input: string): string | null {
  const name = input.trim().replace(/\s+/g, ' ')
  return name !== '' && name.length <= CODE_NAME_LENGTH ? name : null
}
