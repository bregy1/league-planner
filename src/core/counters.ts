import type { Role } from './match'
import { weigh, type PoolMember } from './pool'
import type { Game } from './stats'
import { CLEAR, type BanRow, type Champion, type Mark, type MatchupRow, type PublicSource } from './types'

/** What a source says about an own champion against a lane opponent, in points (CNTR-003). */
export interface PublicValue {
  source: PublicSource
  championId: number
  role: Role
  opponentId: number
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
const POINTS = 25
/** spec: CNTR-003 — with so many games a value counts half. */
const PULL_PUBLIC = 1_000
/** spec: CNTR-004, CNTR-011.S3 */
const PULL_OWN = 100
/** spec: A-65 — the smallest share of the games in a role that makes a lane opponent. */
const SHARE = 0.005
const RECENT = 90 * 24 * 60 * 60 * 1000

/** A record without a loss counts as half a loss, so that it stays finite. */
const pointsOf = (games: number, wins: number) => {
  const won = Math.min(Math.max(wins, 0.5), games - 0.5)
  return POINTS * Math.log(won / (games - won))
}
/** One decimal, and never "-0". */
const round = (value: number) => Math.round(value * 10) / 10 + 0

/** How strong champions are for everybody, by role. */
export interface Strengths {
  /** Points above or below 50%. Null when unknown. */
  of(championId: number, role: Role | null): number | null
  /** Which part of the opponents in a role this champion is, from 0 to 1. */
  share(championId: number, role: Role): number
  /** The role a champion is played in most. */
  usualRole(championId: number): Role | null
  /** The champions with a noticeable share in a role. */
  common(role: Role): number[]
}

export function strengths(stats: ChampionStat[]): Strengths {
  const byKey = new Map(stats.map((stat) => [`${stat.role} ${stat.championId}`, stat]))
  const total = new Map<Role, number>()
  for (const { role, games } of stats) total.set(role, (total.get(role) ?? 0) + games)
  const share = (championId: number, role: Role) => (byKey.get(`${role} ${championId}`)?.games ?? 0) / (total.get(role) ?? 1)
  return {
    of(championId, role) {
      const stat = byKey.get(`${role} ${championId}`)
      return stat ? pointsOf(stat.games, stat.wins) : null
    },
    share,
    usualRole: (id) => stats.filter(({ championId }) => championId === id).toSorted((a, b) => b.games - a.games)[0]?.role ?? null,
    common: (role) => stats.filter((stat) => stat.role === role && share(stat.championId, role) >= SHARE).map(({ championId }) => championId),
  }
}

/** spec: CNTR-003 — how far a record is from the one both general strengths suggest. */
export const edgeOf = (games: number, wins: number, own: number, opponent: number) => pointsOf(games, wins) - (own - opponent)

/** spec: CNTR-003 — the larger source counts and not the sum, because both count mostly the same games. */
export function mergeEdges(values: { games: number; edge: number }[]): number | null {
  const games = values.reduce((sum, value) => sum + value.games, 0)
  if (games === 0) return null
  const most = Math.max(...values.map((value) => value.games))
  return (values.reduce((sum, { games, edge }) => sum + games * edge, 0) / games) * (most / (most + PULL_PUBLIC))
}

/** spec: CNTR-007.S1 — what the opponent changes: all parts without the average and the own champion. */
export const swing = ({ lane, parts }: Pick<MatchupRow, 'lane' | 'parts'>) => round((lane ?? 0) + (parts.own ?? 0))

export type Kind = 'hard' | 'even' | 'easy'
/** spec: CNTR-007.S1 */
export function kindOf(row: Pick<MatchupRow, 'lane' | 'parts'>): Kind {
  const points = swing(row)
  return points <= -CLEAR ? 'hard' : points >= CLEAR ? 'easy' : 'even'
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
}

/** The numbers of all pairs, prepared so that each is found at once. */
export function createCounters({ games, average, values, strength, notes, champions, now }: CounterInput) {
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

  /** spec: CNTR-004 — every part is rounded before it is added, so that the parts shown add up (CNTR-008.S1). */
  function row({ champion, role, estimate }: PoolMember, opponent: Champion): MatchupRow {
    const key = ownKey(champion.id, role, opponent.id)
    const sources = known.get(key) ?? []
    const own = played.get(key) ?? []
    const general = strength.of(opponent.id, role)
    const merged = mergeEdges(sources)
    const parts: MatchupRow['parts'] = {
      average: round(average),
      champion: round(round(estimate) - round(average)),
      opponent: general === null ? null : round(-general),
      matchup: merged === null ? null : round(merged),
      own: null,
    }
    if (own.length > 0) {
      const weighted = weigh(own, now)
      const base = estimate - (general ?? 0) + (merged ?? 0)
      parts.own = round(((100 * weighted.wins) / weighted.games - base) * (weighted.games / (weighted.games + PULL_OWN)))
    }
    const wins = own.filter(({ win }) => win).length
    const gold = own.flatMap(({ gold }) => gold ?? [])
    const note = noted.get(`${champion.id} ${opponent.id}`)
    const lane = general === null && merged === null ? null : round((parts.opponent ?? 0) + (parts.matchup ?? 0))
    return {
      champion,
      opponent,
      total: round(parts.average + parts.champion + (lane ?? 0) + (parts.own ?? 0)),
      parts,
      lane,
      sources: sources.map(({ source, games, edge, patch }) => ({ source, games, edge: round(edge), patch })),
      wins,
      losses: own.length - wins,
      gold: gold.length > 0 ? Math.round(gold.reduce((sum, value) => sum + value, 0) / gold.length) : null,
      mark: note?.mark ?? null,
      note: note?.note ?? '',
    }
  }

  /** Lane opponents of a role with the number of own games against them, the most met first. */
  function met(role: Role, since = 0): { champion: Champion; games: Game[] }[] {
    const found = group(inLane.filter((game) => game.role === role && game.startedAt >= since), ({ opponent }) => String(opponent!.id))
    return [...found.values()]
      .map((games) => ({ champion: names.get(games[0]!.opponent!.id)!, games }))
      .sort((a, b) => b.games.length - a.games.length || a.champion.name.localeCompare(b.champion.name))
  }

  /** spec: A-65 — by name. */
  function opponentsIn(role: Role, more: Champion[] = []): Champion[] {
    const found = new Map(more.map((champion) => [champion.id, champion]))
    for (const id of strength.common(role)) if (names.has(id)) found.set(id, names.get(id)!)
    return [...found.values()].sort((a, b) => a.name.localeCompare(b.name))
  }

  return {
    met,
    /** Own games in a role. */
    metIn: (role: Role) => inLane.filter((game) => game.role === role).length,

    /** spec: CNTR-005 */
    into: (members: PoolMember[], enemy: Champion): MatchupRow[] =>
      members
        .filter(({ champion }) => champion.id !== enemy.id)
        .map((member) => row(member, enemy))
        .sort((a, b) => b.total - a.total || a.champion.name.localeCompare(b.champion.name)),

    /** spec: CNTR-007 */
    against(member: PoolMember): MatchupRow[] {
      if (member.role === null) return []
      return opponentsIn(member.role, met(member.role).map(({ champion }) => champion))
        .filter(({ id }) => id !== member.champion.id)
        .map((opponent) => row(member, opponent))
        .sort((a, b) => a.total - b.total || a.opponent.name.localeCompare(b.opponent.name))
    },

    /** spec: CNTR-011 — `members` are those of the role, the ones shown first. */
    bans(role: Role, members: PoolMember[], shown: number): BanRow[] {
      if (members.length === 0) return []
      const recent = met(role, now - RECENT)
      const all = recent.reduce((sum, { games }) => sum + games.length, 0)
      const meetings = new Map(recent.map(({ champion, games }) => [champion.id, games]))
      // spec: CNTR-011.S5
      const played = members.some(({ recent }) => recent > 0)
      const weights = members.map(({ recent }) => (played ? recent : 1))
      // spec: CNTR-011.S3 — without public numbers there is no share to weigh against.
      const pull = strength.common(role).length > 0 ? PULL_OWN : 0
      return opponentsIn(role, recent.map(({ champion }) => champion))
        .map((champion): BanRow => {
          const values = members.map((member) => {
            // A champion cannot meet itself.
            if (member.champion.id === champion.id) return null
            return swing(row(member, champion))
          })
          const counted = values.flatMap((value, i) => (value === null ? [] : [{ value, weight: weights[i]! }]))
          const weight = counted.reduce((sum, each) => sum + each.weight, 0)
          const points = weight > 0 ? counted.reduce((sum, each) => sum + each.value * each.weight, 0) / weight : 0
          const games = meetings.get(champion.id) ?? []
          const met = (100 * (games.length + pull * strength.share(champion.id, role))) / (all + pull)
          const wins = games.filter(({ win }) => win).length
          return {
            champion,
            // Points and percent: 3 of 100 games lost more in 7 of 100 games are 2.1 in 1,000.
            cost: round(Math.max(0, -points * met) / 10),
            met: round(met),
            points: round(points),
            wins,
            losses: games.length - wins,
            values: values.slice(0, shown),
          }
        })
        .sort((a, b) => b.cost - a.cost || a.points - b.points || a.champion.name.localeCompare(b.champion.name))
    },
  }
}
