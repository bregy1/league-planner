// What the screens and the app core share about the shared database. spec: TEAM-001, TEAM-003, TEAM-012

/** Why the shared database is not used although there is a code. spec: TEAM-001.S5, TEAM-001.S6 */
export type SharingProblem = 'blocked' | 'offline' | 'newerDatabase' | 'olderDatabase' | 'unexpected'

/** The code of this PC. Of the code itself only its end is ever shown. spec: TEAM-001.S4 */
export interface Sharing {
  end: string
  /** For whom it was made. */
  name: string
  since: number
  lastAt: number | null
  problem: SharingProblem | null
  /** It is being looked whether the code still works. */
  checking: boolean
}

export type CodeProblem = 'notACode' | 'incomplete' | 'refused' | 'offline' | 'noTables' | 'newerDatabase' | 'olderDatabase' | 'notStored' | 'unexpected'
/** spec: TEAM-001.S1, TEAM-001.S2 */
export type CodeResult = { ok: true; name: string } | { ok: false; reason: CodeProblem }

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
  /** The player of the own team who is the owner: their code belongs on this PC. */
  me: string | null
}

export type OwnerProblem = 'notALogin' | 'refused' | 'notTheOwner' | 'offline' | 'newerDatabase' | 'closed' | 'unexpected'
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
