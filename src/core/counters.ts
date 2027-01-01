import type { Role } from './match'
import { heldLast, weigh, type PoolMember } from './pool'
import type { Game } from './stats'
import type { Champion, GeneralRow, Held, Mark, MatchupRow, PublicSource, Results } from './types'

/** What a source says about an own champion against an enemy, in points (CNTR-003). */
export interface PublicValue {
  source: PublicSource
  championId: number
  role: Role
  opponentId: number
  /** Equal to `role` for the lane opponent. Everything about counters uses only those; the draft tool all (DRAFT-012). */
  opponentRole: Role
  games: number
  edge: number
}
/** With the patch it was loaded for. */
export type StoredValue = PublicValue & { patch: string | null }
/** Games and wins of a champion in a role over everybody. */
export interface ChampionStat {
  role: Role
  championId: number
  games: number
  wins: number
}
export interface MatchupNote {
  championId: number
  opponentId: number
  mark: Mark | null
  note: string
}

/** spec: ADR-0005 — so many points are 1.0 in log-odds. */
export const POINTS = 25
/** spec: CNTR-003 — with so many games a value counts half. */
export const PULL_PUBLIC = 1_000
/** spec: CNTR-004 */
export const PULL_OWN = 100
/** spec: A-65 — the smallest share of the games in a role that makes a lane opponent. */
export const SHARE = 0.005

/** A record without a loss counts as half a loss, so that it stays finite. */
const pointsOf = (games: number, wins: number) => {
  const won = Math.min(Math.max(wins, 0.5), games - 0.5)
  return POINTS * Math.log(won / (games - won))
}
/** The way back: the win rate in percent that so many points stand for. */
export const winRateAt = (points: number) => 100 / (1 + Math.exp(-points / POINTS))
/** One decimal, and never "-0". */
const round = (value: number) => Math.round(value * 10) / 10 + 0

/** How strong champions are for everybody, by role. */
export interface Strengths {
  /** Points above or below 50%. Null when unknown. */
  of(championId: number, role: Role | null): number | null
  /** Games and wins over everybody. Null when unknown. */
  record(championId: number, role: Role): { games: number; wins: number } | null
  /** The role a champion is played in most. */
  usualRole(championId: number): Role | null
  /** The champions with a noticeable share in a role, the most played first. */
  common(role: Role): number[]
  /** In percent: of the games in a role, those with this champion. */
  share(championId: number, role: Role): number
}

export function strengths(stats: ChampionStat[]): Strengths {
  const byKey = new Map(stats.map((stat) => [`${stat.role} ${stat.championId}`, stat]))
  const total = new Map<Role, number>()
  for (const { role, games } of stats) total.set(role, (total.get(role) ?? 0) + games)
  return {
    of(championId, role) {
      const stat = byKey.get(`${role} ${championId}`)
      return stat ? pointsOf(stat.games, stat.wins) : null
    },
    record(championId, role) {
      const stat = byKey.get(`${role} ${championId}`)
      return stat ? { games: stat.games, wins: stat.wins } : null
    },
    usualRole: (id) => stats.filter(({ championId }) => championId === id).toSorted((a, b) => b.games - a.games)[0]?.role ?? null,
    common: (role) =>
      stats
        .filter(({ role: played, games }) => played === role && games >= SHARE * total.get(role)!)
        .toSorted((a, b) => b.games - a.games)
        .map(({ championId }) => championId),
    share: (championId, role) => (100 * (byKey.get(`${role} ${championId}`)?.games ?? 0)) / (total.get(role) || 1),
  }
}

/** spec: CNTR-003 — how far a record is from the one both general strengths suggest. */
export const edgeOf = (games: number, wins: number, own: number, opponent: number) => pointsOf(games, wins) - (own - opponent)

/** spec: CNTR-003 — the larger source counts and not the sum, because both count mostly the same games. */
export function mergeEdges(values: { games: number; edge: number }[], pull = PULL_PUBLIC): number | null {
  const games = values.reduce((sum, value) => sum + value.games, 0)
  if (games === 0) return null
  const most = Math.max(...values.map((value) => value.games))
  return (values.reduce((sum, { games, edge }) => sum + games * edge, 0) / games) * (most / (most + pull))
}

export interface CounterInput {
  /** All counted games of the ticked accounts, the newest first. */
  games: Game[]
  /** The player's average, in percent (POOL-002). */
  average: number
  values: StoredValue[]
  strength: Strengths
  notes: MatchupNote[]
  champions: ReadonlyMap<number, Champion>
  now: number
  results: Results
  /** What the player is bad at. spec: POOL-012.S2 */
  held?: ReadonlyMap<number, Held>
}

/**
 * What the champions have against the enemy. Where a source knows nothing about that, what the enemy has against them is seen
 * from the other side. A champion's own value goes first, so that it is the same wherever it is shown. spec: CNTR-016
 */
export function turnedRound(values: StoredValue[], ofEnemy: StoredValue[]): StoredValue[] {
  const keyOf = ({ source, championId, role, opponentId }: StoredValue) => `${source} ${championId} ${role} ${opponentId}`
  const known = new Set(values.map(keyOf))
  const turned = ofEnemy.map((value) => ({ ...value, championId: value.opponentId, opponentId: value.championId, edge: -value.edge }))
  return values.concat(turned.filter((value) => !known.has(keyOf(value))))
}

/** What own games into a champion are measured against: the estimate with the enemy's strength and the public matchup in it. spec: CNTR-004 */
export const ownBase = (estimate: number, opponentStrength: number | null, matchup: number | null) => estimate - (opponentStrength ?? 0) + (matchup ?? 0)

/** The numbers of all pairs, prepared so that each is found at once. */
export function createCounters({ games, average, values, strength, notes, champions, now, results, held }: CounterInput) {
  const ownKey = (championId: number, role: Role | null, opponentId: number) => `${championId} ${role} ${opponentId}`
  const group = <T>(list: T[], keyOf: (item: T) => string) => {
    const groups = new Map<string, T[]>()
    for (const item of list) {
      const key = keyOf(item)
      const items = groups.get(key)
      if (items) items.push(item)
      else groups.set(key, [item])
    }
    return groups
  }
  const inLane = games.filter(({ opponent, role }) => opponent && role)
  const played = group(inLane, ({ champion, role, opponent }) => ownKey(champion.id, role, opponent!.id))
  const known = group(values, ({ championId, role, opponentId }) => ownKey(championId, role, opponentId))
  const noted = new Map(notes.map((note) => [`${note.championId} ${note.opponentId}`, note]))
  const names = new Map(champions)
  // A champion of the stored games may be missing in the list of the current patch.
  for (const { opponent } of inLane) if (!names.has(opponent!.id)) names.set(opponent!.id, opponent!)

  /** spec: CNTR-004, CNTR-013 — every part is rounded before it is added, so that the parts shown add up (CNTR-008.S1). */
  function row({ champion, role, estimate }: PoolMember, opponent: Champion): MatchupRow {
    const key = ownKey(champion.id, role, opponent.id)
    const sources = known.get(key) ?? []
    const own = played.get(key) ?? []
    // What everybody plays. With only the own results it is shown, and changes nothing.
    const [general, merged] = results === 'mine' ? [null, null] : [strength.of(opponent.id, role), mergeEdges(sources)]
    const usual = strength.of(champion.id, role)
    const parts: MatchupRow['parts'] = {
      average: results === 'all' ? 50 : round(average),
      champion: results !== 'all' ? round(round(estimate) - round(average)) : usual === null ? null : round(usual),
      opponent: general === null ? null : round(-general),
      matchup: merged === null ? null : round(merged),
      own: null,
    }
    const weighted = weigh(own, now)
    const share = weighted.games / (weighted.games + PULL_OWN)
    if (results !== 'all' && own.length > 0) {
      const base = ownBase(estimate, general, merged)
      parts.own = round(((100 * weighted.wins) / weighted.games - base) * share)
    }
    const wins = own.filter(({ win }) => win).length
    const gold = own.flatMap(({ gold }) => gold ?? [])
    const note = noted.get(`${champion.id} ${opponent.id}`)
    const lane = general === null && merged === null ? null : round((parts.opponent ?? 0) + (parts.matchup ?? 0))
    return {
      champion,
      opponent,
      // spec: CNTR-013.S6
      total: results === 'mine' && own.length === 0 ? null : round(parts.average + (parts.champion ?? 0) + (lane ?? 0) + (parts.own ?? 0)),
      parts,
      lane,
      sources: sources.map(({ source, games, edge, patch }) => ({ source, games, edge: round(edge), patch })),
      wins,
      losses: own.length - wins,
      share: Math.round(100 * share),
      gold: gold.length > 0 ? Math.round(gold.reduce((sum, value) => sum + value, 0) / gold.length) : null,
      mark: note?.mark ?? null,
      note: note?.note ?? '',
      held: held?.get(champion.id),
    }
  }

  /** Lane opponents of a role with the number of own games against them, the most met first. */
  function met(role: Role): { champion: Champion; games: Game[] }[] {
    const found = group(inLane.filter((game) => game.role === role), ({ opponent }) => String(opponent!.id))
    return [...found.values()]
      .map((games) => ({ champion: names.get(games[0]!.opponent!.id)!, games }))
      .sort((a, b) => b.games.length - a.games.length || a.champion.name.localeCompare(b.champion.name))
  }

  /** spec: CNTR-005, POOL-012.S2 */
  const into = (members: PoolMember[], enemy: Champion): MatchupRow[] =>
    heldLast(
      members
        .filter(({ champion }) => champion.id !== enemy.id)
        .map((member) => row(member, enemy))
        .sort((a, b) => Number(a.total === null) - Number(b.total === null) || (b.total ?? 0) - (a.total ?? 0) || a.champion.name.localeCompare(b.champion.name)),
    )

  return {
    met,
    /** Own games in a role. */
    metIn: (role: Role) => inLane.filter((game) => game.role === role).length,
    into,

    /**
     * Every champion played in the role, and those the player has played there, which are marked. `played`: these with the
     * number of games. For numbers of all players, so with `results` "all". spec: CNTR-016.S2, CNTR-016.S3, A-151
     */
    everybody(played: ReadonlyMap<number, number>, role: Role, enemy: Champion): GeneralRow[] {
      const listed = [...new Set([...strength.common(role), ...played.keys()])].flatMap((id): PoolMember[] => {
        const champion = names.get(id)
        return champion ? [{ champion, role, games: 0, estimate: 50 }] : []
      })
      return into(listed, enemy).map((each) => ({ ...each, played: played.get(each.champion.id) ?? null }))
    },
  }
}
