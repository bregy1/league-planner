import type { Role } from './match'
import { heldLast } from './pool'
import { sortBy } from './sort'
import type { Champion, Held } from './types'

/** So many own games weigh as much as the public number. spec: CNTR-019.S2, ADR-0011 */
export const OWN_WEIGHT = 58
/** With fewer games of a pair the lead is mostly luck. spec: CNTR-019.S3 */
export const FEW_LANES = 200

export const LANE_MEASURES = ['gold', 'cs', 'xp'] as const
export type LaneMeasure = (typeof LANE_MEASURES)[number]
/** How far a champion is ahead of its lane opponent at 15 minutes, on average. Null: not known. */
export type Leads = Record<LaneMeasure, number | null>

/** What the source says about a pair. */
export interface PublicLead extends Leads {
  games: number
}

/** One own game against the enemy. Minions and experience are known only when the course of the match is stored. */
export interface OwnLane extends Leads {
  championId: number
}

export interface LaneRow extends Leads {
  champion: Champion
  /** In my pool for this role. */
  pool: boolean
  /** The player is bad at it: it stands below all others. spec: POOL-012.S2 */
  held?: Held
  /** Fewer than FEW_LANES games of the pair, the public and the own ones together. */
  few: boolean
  /** Null: the source has no number for this pair. */
  public: PublicLead | null
  /** Null: no own game with a minute 15. */
  own: PublicLead | null
}

const mean = (values: number[]) => (values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length)
const known = (games: OwnLane[], measure: LaneMeasure) => games.flatMap((game) => game[measure] ?? [])

/**
 * The public number, pulled to 0 by what is missing of FEW_LANES games, and mixed with the own average. Without a public
 * number its place is taken by 0, so that a few own games alone are pulled as well. spec: CNTR-019.S2, CNTR-019.S3
 */
export function mixedLead(everybody: PublicLead | null, own: OwnLane[], measure: LaneMeasure): number | null {
  const mine = known(own, measure)
  const base = everybody?.[measure] ?? null
  if (base === null && mine.length === 0) return null
  const part = Math.min(1, ((everybody?.games ?? 0) + own.length) / FEW_LANES)
  return (OWN_WEIGHT * (base ?? 0) * part + mine.length * (mean(mine) ?? 0)) / (OWN_WEIGHT + mine.length)
}

interface Input {
  /** Those that have a row when there is a number for them. The enemy itself is left out. */
  champions: Champion[]
  /** My champions of the role. */
  pool: ReadonlySet<number>
  held?: ReadonlyMap<number, Held>
  enemyId: number
  /** The page of the enemy is there. Then a champion of my pool that it does not name has a row that says so. */
  answered: boolean
  /** By champion, how far it is ahead of the enemy. */
  everybody: ReadonlyMap<number, PublicLead>
  own: OwnLane[]
}

/** Every champion of the role against one enemy, the one that is ahead furthest first and those with few games last. spec: CNTR-019.S1 */
export function laneRows({ champions, pool, held, enemyId, answered, everybody, own }: Input): LaneRow[] {
  const rows = champions.flatMap((champion): LaneRow[] => {
    if (champion.id === enemyId) return []
    const mine = own.filter(({ championId, gold }) => championId === champion.id && gold !== null)
    const theirs = everybody.get(champion.id) ?? null
    const each = (of: (measure: LaneMeasure) => number | null): Leads => ({ gold: of('gold'), cs: of('cs'), xp: of('xp') })
    const lead = each((measure) => mixedLead(theirs, mine, measure))
    if (LANE_MEASURES.every((measure) => lead[measure] === null) && !(answered && pool.has(champion.id))) return []
    return [
      {
        ...{ champion, pool: pool.has(champion.id), held: held?.get(champion.id), ...lead },
        few: (theirs?.games ?? 0) + mine.length < FEW_LANES,
        public: theirs,
        own: mine.length > 0 ? { games: mine.length, ...each((measure) => mean(known(mine, measure))) } : null,
      },
    ]
  })
  return lanesInOrder(rows, (list) => sortBy(list, ({ gold }) => gold, true))
}

/** Sorted in two parts: whatever the order, those with few games stand after all others, and what the player is bad at after those. spec: CNTR-019.S3, POOL-012.S2 */
export const lanesInOrder = (rows: LaneRow[], sorted: (rows: LaneRow[]) => LaneRow[]): LaneRow[] =>
  heldLast([...sorted(rows.filter(({ few }) => !few)), ...sorted(rows.filter(({ few }) => few))])

/** A number of a stored page: how far `championId` is ahead of `opponentId`. */
export interface StoredLead extends PublicLead {
  championId: number
  opponentId: number
}

const turned = (value: number | null) => (value === null ? null : 0 - value)

/**
 * How far everybody is ahead of the enemy, and whose pages say so: first the page of the enemy, then those of the
 * champions that it does not name, or all of them while its page is missing.
 */
export function againstEnemy(pairs: StoredLead[], enemyId: number, outdated: ReadonlySet<number> = new Set()): { everybody: Map<number, PublicLead>; pages: Set<number> } {
  const everybody = new Map<number, PublicLead>()
  const pages = new Set<number>()
  for (const { championId, opponentId, games, gold, cs, xp } of pairs) {
    if (championId !== enemyId) continue
    everybody.set(opponentId, { games, gold: turned(gold), cs: turned(cs), xp: turned(xp) })
    pages.add(enemyId)
  }
  for (const { championId, opponentId, games, gold, cs, xp } of pairs) {
    if (opponentId !== enemyId || championId === enemyId || everybody.has(championId) || outdated.has(championId)) continue
    everybody.set(championId, { games, gold, cs, xp })
    pages.add(championId)
  }
  return { everybody, pages }
}

/** A page of the source that numbers on the screen come from. */
export interface LaneSource {
  champion: Champion
  patch: string
  elo: string
  loadedAt: number
}

/**
 * `loading`: the page of the enemy was asked for. `ready`: its numbers are there. `otherLane`: the source has the enemy
 * only in the role `lane`. `missing`: it does not know the enemy. `failed`: it did not answer, or its page has changed.
 */
export type LaneState = 'loading' | 'ready' | 'otherLane' | 'missing' | 'failed'

/** The tab "Lane". spec: CNTR-019 */
export interface LaneCounters {
  kind: 'lane'
  rows: LaneRow[]
  state: LaneState
  /** The role in which the source has the enemy, when it is another one. */
  lane: Role | null
  /** The source fails at the moment, so numbers on the screen may be from before. */
  failing: boolean
  /** The page of the enemy first. */
  pages: LaneSource[]
}
