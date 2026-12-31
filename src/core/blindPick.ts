// The blind pick for a lane, apart from the page that shows it. spec: CNTR-017, ADR-0010
import type { MatchupOf } from './advice'
import { blindRates, blindWord, type BlindOf } from './blind'
import type { Strengths } from './counters'
import type { Role } from './match'
import { heldLast, type PoolMember } from './pool'
import type { Game } from './stats'
import type { BlindEnemy, BlindPickRow, BlindVerdict, Champion, Held } from './types'

/** So many points behind into their picks together, and it is no good blind pick. */
export const BEHIND = 2
/** Those without a total stand at the end, the ones that are not loaded last. spec: CNTR-017.S7 */
const WITHOUT: Partial<Record<BlindVerdict, number>> = { few: 1, none: 2 }

/** One decimal, and never "-0". */
const round = (value: number) => Math.round(value * 10) / 10 + 0

export interface BlindPickInput {
  /** My lane. */
  role: Role
  /** The picks of the other lanes. */
  picks: BlindEnemy[]
  /** Those of the lane: played in it by many, by me, or in my pool. */
  champions: Champion[]
  /** My pool in this lane. */
  pool: PoolMember[]
  /** My average, in percent (POOL-002). */
  average: number
  /** All counted games of the ticked accounts. */
  games: Game[]
  strength: Strengths
  blind: BlindOf
  matchup: MatchupOf
  /** Champions whose numbers were loaded for this lane. */
  loaded: ReadonlySet<number>
  /** What the player is bad at. spec: POOL-012.S3 */
  held?: ReadonlyMap<number, Held>
}

/** spec: CNTR-017.S4, POOL-012.S3 — not one that waits or that the player is bad at, and what they have already is not bad for it. */
export const isGoodBlind = ({ verdict, sum, held }: BlindPickRow) => !held && (verdict === 'blind' || verdict === 'ok') && sum > -BEHIND

/** spec: CNTR-017.S5, POOL-012.S3 — without a good one, the one with the highest total, whatever its verdict. */
export const losesLeast = (rows: BlindPickRow[]): BlindPickRow | undefined =>
  rows.filter(({ total, held }) => total !== null && !held).sort((a, b) => b.total! - a.total!)[0]

/** The best total first: how far a counter sets a champion back is in it already. Without a total by name. spec: CNTR-017.S3, CNTR-017.S7, POOL-012.S3 */
const rank = (rows: BlindPickRow[]) =>
  heldLast(rows.sort((a, b) => (WITHOUT[a.verdict] ?? 0) - (WITHOUT[b.verdict] ?? 0) || (b.total ?? 0) - (a.total ?? 0) || a.champion.name.localeCompare(b.champion.name)))

/**
 * `mine`: my pool with my own results. `general`: every champion without them (CNTR-017.S6). Each part is rounded before it
 * is added, so that the parts shown add up. An unknown matchup counts 0.
 */
export function blindPicks(input: BlindPickInput): { mine: BlindPickRow[]; general: BlindPickRow[] } {
  const { role, picks, champions, pool, average, games, strength, blind, matchup, loaded, held } = input
  const members = new Map(pool.map((member) => [member.champion.id, member]))
  const records = new Map<number, { games: number; wins: number }>()
  for (const game of games) {
    if (game.role !== role) continue
    const record = records.get(game.champion.id) ?? { games: 0, wins: 0 }
    records.set(game.champion.id, { games: record.games + 1, wins: record.wins + Number(game.win) })
  }
  const taken = new Set(picks.map(({ champion }) => champion.id))

  function row(champion: Champion, ownResults: boolean): BlindPickRow {
    const { id } = champion
    const member = members.get(id)
    const found = blind(id, role)
    const picked = blindRates(strength.of(id, role), found, []).blind
    const into = picks.map((pick) => {
      const points = matchup(id, role)(pick.champion.id, pick.role)
      return points === null ? null : round(points)
    })
    const sum = round(into.reduce<number>((all, points) => all + (points ?? 0), 0))
    // As the draft takes it: what the pool says, without the average and without how strong the champion is for everybody.
    const own = ownResults && member ? round(member.estimate - average - (strength.of(id, role) ?? 0)) : null
    const verdict: BlindVerdict = !loaded.has(id) ? 'none' : found.general === null || picked === null ? 'few' : (blindWord(found.general) ?? 'ok')
    const known = verdict !== 'none' && verdict !== 'few'
    return {
      champion,
      pool: member !== undefined,
      record: records.get(id) ?? null,
      verdict,
      chance: known ? found.general : null,
      blind: known ? picked : null,
      into,
      sum,
      own,
      total: known ? round(picked! + (own ?? 0) + sum) : null,
      games: found.games,
      held: held?.get(id),
    }
  }
  const left = champions.filter(({ id }) => !taken.has(id))
  return {
    mine: rank(left.filter(({ id }) => members.has(id)).map((champion) => row(champion, true))),
    general: rank(left.map((champion) => row(champion, false))),
  }
}
