// Everything that is entered by hand and is the same in all apps: one entry for each thing that is changed as a whole.
// How it works: spec/tech/sharing.md, "What is entered by hand". spec: TEAM-007
import type { FixtureGame, FixtureLeague } from './fixture'
import type { FixturePage, TeamPages } from './leagueMatch'
import type { Role } from './match'
import type { PreparationNotes } from './preparation'
import type { RegionId } from './regions'
import type { TeamKind } from './team'
import type { LabelChange } from './traits'
import type { Champion, PoolStatus } from './types'

export interface EntryAccount {
  region: RegionId
  name: string
  tag: string
}

/** The value of each kind. The key is the ID that the thing has in every app. */
export interface EntryValues {
  /** `pages` came later: an app of an older version leaves it out, and then it is not known and not empty. So do two parts of a match. spec: IMP-001, IMP-008 */
  team: { kind: TeamKind; name: string; createdAt: number; captain: string | null; pages?: TeamPages }
  /** `place`: in the order of the team. */
  player: { team: string; name: string; role: Role | null; substitute: boolean; place: number; accounts: EntryAccount[] }
  /** What was written down about an enemy. The key is the team. */
  note: PreparationNotes
  match: {
    team: string | null
    /** As it was called when the match was entered, for a team that is gone. */
    teamName: string
    date: string
    league: FixtureLeague
    withDraft: boolean
    fearless: boolean
    lineup: string[]
    /** Every game at Riot that was filled in, also those that were removed since (MATCH-010.S4). */
    riotGames: string[]
    games: FixtureGame[]
    /** 0: it was taken out. spec: IMP-003 */
    startsAt?: number
    page?: FixturePage
  }
  /** One champion of a pool, without the note, which is private (A-362). The key is the player `/` the champion. */
  pool: { status: PoolStatus | null; role: Role | null; rating: number | null; goal: number | null; plannedAt: number | null }
  ownLabel: { name: string; meaning: string; deleted: boolean }
  /** The key is the champion `/` the label. */
  label: { value: LabelChange['value'] | 'none' }
  rule: { they: string[]; we: string[]; deleted: boolean }
  /** With the key `alpine` it is no check: when somebody looked at the Alpine League, and whether that refused or did not know the team. spec: IMP-009.S1 */
  check: { off: boolean; missing?: boolean; at?: number; team?: string }
  /** The match that is live for all. There is one at most, with the key `live`. spec: TEAM-008.S1 */
  live: { match: string }
}
export type EntryKind = keyof EntryValues
export type Entry = { [Kind in EntryKind]: { kind: Kind; key: string; value: EntryValues[Kind] } }[EntryKind]
export type EntryOf<Kind extends EntryKind> = Extract<Entry, { kind: Kind }>

/** The entry that says when somebody looked at the Alpine League. Apps of an older version do not take it. */
export const LOOK_KEY = 'alpine'

/** In the order in which they are stored: what others need comes first. */
const ORDER: readonly EntryKind[] = ['team', 'player', 'note', 'match', 'live', 'pool', 'ownLabel', 'label', 'rule', 'check']

export const entryId = ({ kind, key }: Pick<Entry, 'kind' | 'key'>) => `${kind} ${key}`

/** A Riot ID is the same however it is written. */
export const accountKey = ({ region, name, tag }: EntryAccount) => `${region} ${name}#${tag}`.toLowerCase()

/** The same content, whatever the order of its fields and the capitals of its Riot IDs. */
export function isSameEntry(a: Entry, b: Entry): boolean {
  const ordered = (_key: string, value: unknown) =>
    value !== null && typeof value === 'object' && !Array.isArray(value) ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1))) : value
  const text = (entry: Entry) => JSON.stringify(entry.kind === 'player' ? { ...entry.value, accounts: entry.value.accounts.map(accountKey) } : entry.value, ordered)
  return a.kind === b.kind && text(a) === text(b)
}

/** The team it belongs to. Null for what stands for itself. */
export const teamOf = (entry: Entry) => (entry.kind === 'player' ? entry.value.team : entry.kind === 'team' || entry.kind === 'note' ? entry.key : null)

/** In steps of about `size`, in the order in which they are stored. A team always goes with its players and its notes. */
export function inSteps<T extends Entry>(entries: T[], size: number): T[][] {
  const place = (entry: T) => `${teamOf(entry) ?? '~'} ${ORDER.indexOf(entry.kind)}`
  const sorted = entries.map((entry) => ({ entry, place: place(entry) })).sort((a, b) => (a.place < b.place ? -1 : Number(a.place > b.place)))
  const steps: T[][] = []
  for (const [i, { entry }] of sorted.entries()) {
    const before = sorted[i - 1]?.entry
    const goesWith = before !== undefined && teamOf(entry) !== null && teamOf(entry) === teamOf(before)
    if (!before || (steps.at(-1)!.length >= size && !goesWith)) steps.push([])
    steps.at(-1)!.push(entry)
  }
  return steps
}

/**
 * The places of the players of a team, which stand in their order. A known place stays as long as the order is the same, so that
 * a player who leaves changes nobody else. spec: TEAM-007.S1
 */
export function placesOf(known: (number | undefined)[]): number[] {
  let last = -1
  return known.map((place) => (last = place !== undefined && place > last ? place : last + 1))
}

/** So many accounts in common make two enemy teams the same one. spec: TEAM-007.S5 */
const SAME_TEAM = 3

interface Person {
  id: string
  accounts: EntryAccount[]
}
const inCommon = (a: EntryAccount[], b: EntryAccount[]) => {
  const keys = new Set(a.map(accountKey))
  return b.filter((account) => keys.has(accountKey(account))).length
}

/** Of these enemy teams the one that is the same as the other one, if any. */
export function sameTeam<T extends { players: Person[] }>(teams: T[], players: Person[]): T | undefined {
  const all = (people: Person[]) => people.flatMap(({ accounts }) => accounts)
  const counted = teams.map((team) => ({ team, count: inCommon(all(team.players), all(players)) }))
  return counted.filter(({ count }) => count >= SAME_TEAM).sort((a, b) => b.count - a.count)[0]?.team
}

/** Who of a team is who of the other one: with the same ID, or with an account in common. By the ID here. spec: TEAM-007.S5 */
export function samePlayers<T extends Person>(here: Person[], there: T[]): Map<string, T> {
  const found = new Map<string, T>()
  const isFree = (player: T) => ![...found.values()].includes(player)
  for (const same of [(a: Person, b: Person) => a.id === b.id, (a: Person, b: Person) => inCommon(a.accounts, b.accounts) > 0]) {
    for (const player of here) {
      const other = found.has(player.id) ? undefined : there.find((each) => isFree(each) && same(player, each))
      if (other) found.set(player.id, other)
    }
  }
  return found
}

// ---- for the pages

export const BACK_KINDS = ['team', 'match'] as const
export type BackKind = (typeof BACK_KINDS)[number]
/** So long a team or a match can be brought back. spec: TEAM-007.S4 */
export const BACK_DAYS = 30

/** Who changed a team or a match last. spec: TEAM-007.S1 */
export interface EntryNews {
  /** The others have it already, so that deleting it can be taken back. */
  isShared: boolean
  /** Null: the player of this app. */
  by: string | null
  at: number
  /** Who overtook a change that was made here, until the player has read it. */
  overtakenBy: string | null
}

/** What is open on the page, when several can work on it at the same time. spec: TEAM-011.S3 */
export type OpenPage = { kind: 'match'; id: string } | { kind: 'notes'; team: string } | null

/** Who writes a match right now. spec: TEAM-008 */
export interface MatchWriter {
  /** `other`: here it can only be looked at. Null: nobody does, and whoever enters something first will. */
  who: 'me' | 'other' | null
  /** Of somebody else. */
  name: string | null
  /** The connection is gone, and what is here is from this time. */
  cutOffAt: number | null
}

/** Where whoever was overtaken reads it, for what has no page of its own, with what stands there. spec: TEAM-007.S1 */
export const ENTRY_PAGES = { labels: ['label', 'ownLabel'], rules: ['rule', 'check'] } as const satisfies Record<string, EntryKind[]>
export type EntryPage = keyof typeof ENTRY_PAGES

/** A team or a match that is gone and can be brought back. spec: TEAM-007.S4 */
export interface DeletedEntry {
  id: string
  /** Of the team, or of the enemy of the match. */
  name: string
  /** The day of the match. */
  date: string | null
  /** Null: the player of this app. */
  by: string | null
  /** Null: since the last exchange. */
  at: number | null
}

/** One champion of the pool of another player. spec: TEAM-007.S3 */
export interface SharedPoolRow {
  champion: Champion
  status: PoolStatus | null
  role: Role | null
  rating: number | null
  /** Null: not in the learning plan. */
  plan: { goal: number; since: number } | null
}
