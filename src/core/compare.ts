// Both teams side by side: shares, ban values and answers. spec: SCOUT-012 to SCOUT-018, SCOUT-020, ADR-0007
import { createCounters, type StoredValue, type Strengths } from './counters'
import { ROLES, type Role } from './match'
import { estimateOf, weigh } from './pool'
import { rankValue } from './rank'
import { FEW, type Game } from './stats'
import { FEW_IN_ROLE, TEAM_FIRST, type Answer, type Answered, type Ban, type BanValue, type Both, type ChampionUse, type ComparisonPage, type Lane, type LanePlayer, type OnlyMastery, type PlayedElsewhere, type OurChampion, type TeamAccount, type TheirChampion } from './team'
import { TIE, type Champion, type Rank } from './types'

export interface ComparePlayer {
  id: string
  name: string
  me: boolean
  substitute: boolean
  captain?: boolean
  /** In any order. */
  accounts: TeamAccount[]
  /** The newest first, as `gamesOfSeason` gives them. */
  games: Game[]
  mastery: ReadonlyMap<number, number>
  /** More games are to come. */
  loading: boolean
  /** When Riot was asked for new games, of the account where that is longest ago. Null: not for every account yet. */
  lookedAt: number | null
}

export interface CompareInput {
  lanes: { role: Role; them: ComparePlayer | null; us: ComparePlayer | null; choice: Lane['choice'] }[]
  gone: ReadonlySet<number>
  /** Public numbers for our champions, all roles. */
  values: StoredValue[]
  strength: Strengths
  champions: ReadonlyMap<number, Champion>
  now: number
}

const DAY = 24 * 60 * 60 * 1000
/** Mastery counts as experience: about so many points are one game (ADR-0007). */
export const POINTS_PER_GAME = 600
/**
 * The others of a one-trick lose up to so many points (ADR-0007, ADR-0010). Each limit is gradual, so that a single game never decides:
 * from the first number on it begins to change, at the second it is done.
 */
export const ONE_TRICK = { loses: 3, share: [0.5, 0.7], gamesInRole: [20, 40], otherGames: [15, 25] } as const
/** A champion somebody has to learn: what is missing without any game on it (ADR-0005). */
export const NEW_CHAMPION = 5
/** spec: SCOUT-012.S9 */
const OTP = { share: 0.5, games: 20, mastery: 200_000 }
/** So many points around the value, for a whole share (ADR-0007). */
export const RANGE = { enough: 8, few: 11 }
/** spec: SCOUT-015 — the smallest value of a ban. */
export const WORTH = 2
/** spec: SCOUT-015.S3 — from this share on a champion is named also without a ban. */
export const MUCH = 0.35
/** spec: SCOUT-015.S6 — with less of the games a champion is never more than "probably". */
export const QUARTER = 0.25
/** From this matchup on, our answer is the reason. */
export const GOOD_ANSWER = 1
/** spec: SCOUT-013.S1 */
const BY_MASTERY = 6
/** spec: SCOUT-012.S12, A-123 — from so many points on, a champion without a ranked game is shown. */
export const ONLY_MASTERY = 50_000

/** One decimal, and never "-0". */
export const round = (value: number) => Math.round(value * 10) / 10 + 0
/** 0 up to `from`, 1 from `to` on, and in a straight line between them. */
const ramp = (value: number, [from, to]: readonly [number, number]) => Math.min(1, Math.max(0, (value - from) / (to - from)))

/** One champion of a player in the role, before it is known which side it is on. */
type Use = Omit<ChampionUse, 'both'>

/** "New" looks at the last 14 days. spec: SCOUT-012.S4 */
const RECENT = 14 * DAY

export interface PlayerSide {
  player: ComparePlayer
  role: Role
  stage: LanePlayer['stage']
  /** In percent, over all games. */
  average: number
  gamesInRole: number
  /** The most played first, gone ones at the end. */
  uses: Use[]
  /** Unrounded, by champion. Empty as long as only the mastery is known. */
  estimates: Map<number, number>
  /** So many points a champion loses because the player is a one-trick on another one. */
  loses: (championId: number, games: number) => number
}

/** The most first, then the one played last, then by name. Gone ones at the end. */
const order = (points: (use: Use) => number) => (a: Use, b: Use) =>
  Number(a.gone) - Number(b.gone) || points(b) - points(a) || (b.lastPlayedAt ?? 0) - (a.lastPlayedAt ?? 0) || a.champion.name.localeCompare(b.champion.name)

/** The record of one champion, from its games in the role. */
function record(champion: Champion, games: Game[], player: ComparePlayer, input: Pick<CompareInput, 'gone' | 'now'>): Use {
  const wins = games.filter(({ win }) => win).length
  const last14Days = games.filter(({ startedAt }) => startedAt >= input.now - RECENT).length
  return {
    champion,
    games: games.length,
    wins,
    winRate: games.length > 0 ? round((100 * wins) / games.length) : null,
    lastPlayedAt: games.length > 0 ? Math.max(...games.map(({ startedAt }) => startedAt)) : null,
    last14Days,
    mastery: player.mastery.get(champion.id) ?? null,
    share: 0,
    few: games.length < FEW,
    isNew: false,
    oneTrick: false,
    plays: null,
    gone: input.gone.has(champion.id),
  }
}

/**
 * spec: SCOUT-012.S4 — when only the newest games are loaded, most games on every champion are recent. So it also has to be
 * played more than before, and something has to be known about the time before.
 */
function isNew({ games, last14Days }: Use, inRole: Game[], player: ComparePlayer, now: number): boolean {
  const isOld = ({ startedAt }: Game) => startedAt < now - RECENT
  const before = inRole.filter(isOld).length
  const more = last14Days * before >= 2 * (games - last14Days) * (inRole.length - before)
  return last14Days >= 8 && last14Days >= 0.6 * games && more && player.games.some(isOld)
}

/** Gives every champion that is left its part of all of them. */
function shares(uses: Use[], points: (use: Use) => number): Use[] {
  const left = uses.reduce((sum, use) => sum + (use.gone ? 0 : points(use)), 0)
  return uses.map((use) => ({ ...use, share: use.gone || left === 0 ? 0 : points(use) / left })).sort(order(points))
}

/** spec: SCOUT-012, SCOUT-013 — `penalise`: the one-trick rule counts for the enemy only. */
export function sideOf(player: ComparePlayer, role: Role, input: Pick<CompareInput, 'gone' | 'strength' | 'champions' | 'now'>, penalise: boolean): PlayerSide {
  const all = weigh(player.games, input.now)
  const average = all.games > 0 ? (100 * all.wins) / all.games : 50
  const inRole = player.games.filter((game) => game.role === role)
  const played = new Map<number, Game[]>()
  for (const game of inRole) {
    const games = played.get(game.champion.id)
    if (games) games.push(game)
    else played.set(game.champion.id, [game])
  }
  const base = { player, role, average, gamesInRole: inRole.length }
  const recordOf = (champion: Champion) => {
    const use = record(champion, played.get(champion.id) ?? [], player, input)
    const oneTrick = use.games > 0 && use.games >= OTP.share * inRole.length && (use.games >= OTP.games || (use.mastery ?? 0) >= OTP.mastery)
    return { ...use, oneTrick }
  }

  if (player.loading && player.games.length < TEAM_FIRST) {
    const best = [...player.mastery]
      .flatMap(([id, points]) => {
        const champion = input.champions.get(id)
        return champion ? [{ champion, points }] : []
      })
      .sort((a, b) => b.points - a.points || a.champion.name.localeCompare(b.champion.name))
      .slice(0, BY_MASTERY)
    // The first few games say nothing about what somebody depends on.
    const uses = best.map(({ champion }) => ({ ...recordOf(champion), few: false, oneTrick: false }))
    return { ...base, stage: 'mastery', uses: shares(uses, (use) => use.mastery ?? 0), estimates: new Map(), loses: () => 0 }
  }

  const records = [...played.values()].map((games) => recordOf(games[0]!.champion))
  const uses = shares(records.map((use) => ({ ...use, isNew: isNew(use, inRole, player, input.now) })), (use) => use.games)
  // Gone champions count here: that somebody depends on one does not change when it is taken.
  const most = uses.toSorted((a, b) => b.games - a.games)[0]
  const oneTrick =
    penalise && most ? ONE_TRICK.loses * ramp(most.games / inRole.length, ONE_TRICK.share) * ramp(inRole.length, ONE_TRICK.gamesInRole) : 0
  const loses = (championId: number, games: number) =>
    championId === most?.champion.id ? 0 : oneTrick * (1 - ramp(games, ONE_TRICK.otherGames))
  const estimates = new Map(
    uses.map(({ champion, games, mastery }): [number, number] => {
      const weighted = weigh(played.get(champion.id)!, input.now)
      const experience = Math.max(games, (mastery ?? 0) / POINTS_PER_GAME)
      const strength = (input.strength.of(champion.id, role) ?? 0) - loses(champion.id, games)
      return [champion.id, estimateOf(weighted.wins, weighted.games, average, experience, strength).estimate]
    }),
  )
  // spec: ADR-0009 — how well it is played: the estimate without the average and without the general strength.
  const judged = uses.map((use) => {
    const estimate = estimates.get(use.champion.id)!
    return { ...use, plays: round(estimate - average - (input.strength.of(use.champion.id, role) ?? 0)) }
  })
  return { ...base, stage: inRole.length > 0 ? 'games' : 'nothing', uses: judged, estimates, loses }
}

/** Our champions against one of theirs, the best first and those with few games last (SCOUT-016). */
function answering(us: PlayerSide, input: CompareInput): (enemy: Champion) => Answer[] {
  const members = us.uses.flatMap(({ champion, gone, games }) => {
    const estimate = us.estimates.get(champion.id)
    return gone || estimate === undefined ? [] : [{ champion, role: us.role, games, estimate }]
  })
  const counters = createCounters({
    games: us.player.games,
    average: us.average,
    values: input.values.filter(({ role }) => role === us.role),
    strength: input.strength,
    notes: [],
    champions: input.champions,
    now: input.now,
    results: 'with',
  })
  return (enemy) => {
    const rows = counters.into(members, enemy).map(({ champion, total, lane, parts }) => {
      const games = members.find((member) => member.champion.id === champion.id)!.games
      const own = round(parts.average + parts.champion!)
      const matchup = lane === null && parts.own === null ? null : round((lane ?? 0) + (parts.own ?? 0))
      const known = parts.matchup !== null || parts.own !== null
      // Only without the public numbers a row can be without it.
      return { champion, games, few: games < FEW, own, matchup, known, total: total!, tie: false }
    })
    rows.sort((a, b) => Number(a.few) - Number(b.few))
    return rows.map((row, i) => ({ ...row, tie: i > 0 && !row.few && round(rows[0]!.total - row.total) < TIE }))
  }
}

/** The mean, each entry weighted with its games. */
export const mean = <T extends { games: number }>(list: T[], of: (item: T) => number) =>
  list.reduce((sum, item) => sum + of(item) * item.games, 0) / list.reduce((sum, item) => sum + item.games, 0)

/** The words follow the whole numbers that are shown. `quarter`: the champion has that much of somebody's games. */
const verdictOf = (value: number, low: number, quarter: boolean): BanValue['verdict'] =>
  Math.round(value) < WORTH ? 'little' : Math.round(low) > 0 && quarter ? 'worth' : 'probably'

/** The value of a champion for one player of the enemy. */
interface Valued {
  /** Without what others add, which is only known when all lanes are done. */
  ban: Omit<BanValue, 'shared'>
  /** Half of the range, not rounded. */
  half: number
  share: number
}

/** How strong their champion is in general is in their estimate already, so the answer is taken without it. spec: ADR-0007 */
export const withoutStrength = (total: number, theirStrength: number | null) => round(total - round(-(theirStrength ?? 0)))

/** spec: SCOUT-014, ADR-0007 — by champion, for those of the enemy that are left and have games enough. */
function banValues(them: PlayerSide, us: PlayerSide | null, input: CompareInput, answersTo: (enemy: Champion) => Answer[]): Map<number, Valued> {
  if (them.stage !== 'games') return new Map()
  // Without a champion of ours that we know, the average of our player is the answer (SCOUT-014.S3).
  const otherwise = us ? round(us.average) : 0
  const known = us?.uses.flatMap(({ champion, games, gone }) => {
    const estimate = us.estimates.get(champion.id)
    return gone || games < FEW || estimate === undefined ? [] : [round(estimate)]
  })
  const unknownAnswer = known && known.length > 0 ? Math.max(...known) : otherwise
  const rows = them.uses
    .filter(({ gone }) => !gone)
    .map(({ champion, games, share }) => {
      const best = us && answersTo(champion).find(({ few }) => !few)
      const answer = best ? withoutStrength(best.total, input.strength.of(champion.id, them.role)) : otherwise
      return { id: champion.id, games, share, estimate: them.estimates.get(champion.id)!, answer }
    })

  const found = new Map<number, Valued>()
  for (const row of rows.filter(({ games }) => games >= FEW)) {
    const others = rows.filter((other) => other !== row)
    const played = others.reduce((sum, other) => sum + other.games, 0)
    // Hardly another champion: they would have to play something new (SCOUT-014.S2).
    if (played < FEW) {
      const estimate = them.average - NEW_CHAMPION - them.loses(0, 0)
      others.push({ id: 0, games: FEW - played, share: 0, estimate, answer: unknownAnswer })
    }
    const betterOnIt = row.estimate - mean(others, (other) => other.estimate)
    const harderForUs = mean(others, (other) => other.answer) - row.answer
    const value = row.share * (betterOnIt + harderForUs)
    const half = (them.gamesInRole < FEW_IN_ROLE ? RANGE.few : RANGE.enough) * row.share
    const [shown, low] = [round(value), round(value - half)]
    const ban = {
      betterOnIt: round(betterOnIt),
      harderForUs: round(harderForUs),
      value: shown,
      low,
      high: round(value + half),
      verdict: verdictOf(shown, low, row.share >= QUARTER),
    }
    found.set(row.id, { ban, half, share: row.share })
  }
  return found
}

const height = (rank: Rank | null) => (rank ? rankValue(rank) : -1)

/** spec: SCOUT-012.S5 — the most played champion of the other role with the most games, from 5 games on. */
function alsoPlays({ player, role }: PlayerSide): LanePlayer['also'] {
  const elsewhere = ROLES.filter((other) => other !== role).map((other) => ({ role: other, games: player.games.filter((game) => game.role === other) }))
  const most = elsewhere.toSorted((a, b) => b.games.length - a.games.length)[0]!
  if (most.games.length < 5) return null
  const counts = new Map<number, { champion: Champion; games: number }>()
  for (const { champion } of most.games) counts.set(champion.id, { champion, games: (counts.get(champion.id)?.games ?? 0) + 1 })
  const [first] = [...counts.values()].sort((a, b) => b.games - a.games || a.champion.name.localeCompare(b.champion.name))
  return { champion: first!.champion, role: most.role, games: first!.games }
}

/** spec: SCOUT-012.S12 */
function onlyMastery({ player, stage }: PlayerSide, champions: CompareInput['champions'], both: BothOf): OnlyMastery[] {
  if (stage === 'mastery') return []
  const played = new Set(player.games.map(({ champion }) => champion.id))
  return [...player.mastery]
    .flatMap(([id, mastery]) => {
      const champion = champions.get(id)
      return champion && !played.has(id) && mastery >= ONLY_MASTERY ? [{ champion, mastery, both: both(id) }] : []
    })
    .sort(byMastery)
}
const byMastery = <Row extends Pick<PlayedElsewhere, 'champion' | 'mastery'>>(a: Row, b: Row) => (b.mastery ?? 0) - (a.mastery ?? 0) || a.champion.name.localeCompare(b.champion.name)

/** spec: SCOUT-012.S18, SCOUT-012.S19 */
function elsewhere({ player, role, stage }: PlayerSide, champions: CompareInput['champions'], both: BothOf): PlayedElsewhere[] {
  if (stage === 'mastery') return []
  const here = new Set(player.games.flatMap((game) => (game.role === role ? [game.champion.id] : [])))
  return [...new Set([...player.mastery.keys(), ...player.games.map(({ champion }) => champion.id)])]
    .flatMap((id) => {
      const [mastery, games] = [player.mastery.get(id) ?? null, player.games.filter((game) => game.champion.id === id)]
      const champion = champions.get(id) ?? games[0]?.champion
      const isHigh = (mastery ?? 0) >= ONLY_MASTERY
      // Without a game and with so many points it is in `onlyMastery`.
      if (!champion || here.has(id) || (isHigh ? games.length === 0 : both(id) !== 'sure')) return []
      const inRole = (each: Role) => games.filter((game) => game.role === each).length
      const most = ROLES.toSorted((a, b) => inRole(b) - inRole(a))[0]!
      return [{ champion, mastery, games: games.length, role: inRole(most) > 0 ? most : null, both: both(id) }]
    })
    .sort(byMastery)
}

function lanePlayer(side: PlayerSide, champions: CompareInput['champions'], both: BothOf): LanePlayer {
  const { player, stage, gamesInRole } = side
  const { id, name, me, substitute, captain } = player
  return {
    id,
    name,
    me,
    substitute,
    captain,
    accounts: player.accounts.toSorted((a, b) => height(b.rank) - height(a.rank)),
    lookedAt: player.lookedAt,
    games: player.games.length,
    gamesInRole,
    few: stage !== 'mastery' && gamesInRole < FEW_IN_ROLE,
    stage,
    average: round(side.average),
    also: alsoPlays(side),
    onlyMastery: onlyMastery(side, champions, both),
    elsewhere: elsewhere(side, champions, both),
  }
}

/** From more games or more points on, in all roles together, somebody really plays a champion. Chosen by the boss. spec: SCOUT-012.S19, A-437 */
export const REALLY = { games: 10, mastery: 30_000 }
/** By the ID of a champion: whether the player really plays it, or has only touched it. */
type Plays = Map<number, Both>
function playsOf({ player, stage, uses }: PlayerSide): Plays {
  const games = new Map<number, number>()
  // As long as the games are to come, mastery stands for them.
  for (const { champion } of stage === 'mastery' ? uses : player.games) games.set(champion.id, (games.get(champion.id) ?? 0) + 1)
  const isReal = (id: number) => (stage !== 'mastery' && (games.get(id) ?? 0) > REALLY.games) || (player.mastery.get(id) ?? 0) > REALLY.mastery
  const plays: Plays = new Map([...games.keys()].map((id) => [id, 'some']))
  for (const id of [...games.keys(), ...player.mastery.keys()]) if (isReal(id)) plays.set(id, 'sure')
  return plays
}
/** What anybody of a line-up plays. */
function teamPlays(sides: (PlayerSide | null)[]): Plays {
  const all: Plays = new Map()
  for (const side of sides) if (side) for (const [id, plays] of playsOf(side)) if (all.get(id) !== 'sure') all.set(id, plays)
  return all
}
type BothOf = (champion: number) => Both | null
function bothOf(side: PlayerSide, others: Plays): BothOf {
  const mine = playsOf(side)
  return (id) => {
    const [own, theirs] = [mine.get(id), others.get(id)]
    return !own || !theirs ? null : own === 'sure' && theirs === 'sure' ? 'sure' : 'some'
  }
}

/** The value of a champion for one player, and where that player is. */
interface OfPlayer extends Valued {
  role: Role
  gamesInRole: number
}

interface Candidate {
  champion: Champion
  /** The higher value first. */
  roles: Role[]
  value: number
  low: number
  high: number
  verdict: BanValue['verdict']
  /** Of the player with the most, so that it counts as "few games" only if all have few. */
  gamesInRole: number
}

/**
 * spec: SCOUT-015.S5 — one champion is one ban. Only one of two enemies can play it in a game: the values are added,
 * and the half ranges as squares.
 */
function together(champion: Champion, players: OfPlayer[]): Candidate {
  const found = players.toSorted((a, b) => b.ban.value - a.ban.value || ROLES.indexOf(a.role) - ROLES.indexOf(b.role))
  const [first, second] = found
  let { value, low, high, verdict } = first!.ban
  if (second) {
    value = round(found.reduce((sum, { ban }) => sum + ban.value, 0))
    const half = Math.hypot(...found.map((each) => each.half))
    ;[low, high] = [round(value - half), round(value + half)]
    verdict = verdictOf(value, low, found.some(({ share }) => share >= QUARTER))
  }
  return { champion, roles: found.map(({ role }) => role), value, low, high, verdict, gamesInRole: Math.max(...found.map((each) => each.gamesInRole)) }
}

/**
 * spec: SCOUT-015 — the highest first. A player with few games loses every tie. "Less than 2 apart" does not chain,
 * so this is no sorting by comparison: each time the highest left is taken, unless somebody with games enough is
 * less than 2 below it. That keeps every pair in the order of the rule, whatever order they came in.
 */
function banOrder(candidates: Candidate[]): Candidate[] {
  const left = candidates.toSorted(
    (a, b) => b.value - a.value || b.gamesInRole - a.gamesInRole || ROLES.indexOf(a.roles[0]!) - ROLES.indexOf(b.roles[0]!) || a.champion.name.localeCompare(b.champion.name),
  )
  const found: Candidate[] = []
  while (left.length > 0) {
    const top = left[0]!
    const enough = ({ gamesInRole }: Candidate) => gamesInRole >= FEW_IN_ROLE
    const better = enough(top) ? undefined : left.find((each) => enough(each) && round(top.value - each.value) < TIE)
    found.push(...left.splice(left.indexOf(better ?? top), 1))
  }
  return found
}

/** spec: SCOUT-015.S3 */
function reasonOf(champion: TheirChampion): Pick<Answered, 'reason' | 'answer'> {
  if (!champion.ban) return { reason: 'tooFew', answer: null }
  const best = champion.answers[0]
  // A good answer is no reason if it is still harder for us than their other champions.
  if (best && !best.few && best.known && best.matchup! >= GOOD_ANSWER && champion.ban.harderForUs <= 0) return { reason: 'answer', answer: best.champion }
  return { reason: champion.ban.betterOnIt < WORTH ? 'notBetter' : 'little', answer: null }
}

export function compareTeams(all: CompareInput): Pick<ComparisonPage, 'lanes' | 'bans' | 'answered'> {
  // Everything here is about the lane; the other enemies are for the draft tool (ADR-0009).
  const input = { ...all, values: all.values.filter(({ role, opponentRole }) => opponentRole === role) }
  const sides = ROLES.map((role) => {
    const lane = input.lanes.find((each) => each.role === role)
    return {
      role,
      choice: lane?.choice ?? { them: [], us: [] },
      them: lane?.them ? sideOf(lane.them, role, input, true) : null,
      us: lane?.us ? sideOf(lane.us, role, input, false) : null,
    }
  })
  const [theirs, ours] = [teamPlays(sides.map(({ them }) => them)), teamPlays(sides.map(({ us }) => us))]
  const valued = new Map<number, { champion: Champion; players: OfPlayer[] }>()

  const lanes = sides.map(({ role, choice, them, us }): Lane => {
    const answer = us ? answering(us, input) : () => []
    const [theirBoth, ourBoth] = [them ? bothOf(them, ours) : () => null, us ? bothOf(us, theirs) : () => null]
    const answers = new Map(them?.uses.filter(({ gone }) => !gone).map(({ champion }) => [champion.id, answer(champion)]))
    const values = them ? banValues(them, us, input, (enemy) => answers.get(enemy.id)!) : new Map<number, Valued>()
    for (const { champion } of them?.uses ?? []) {
      const found = values.get(champion.id)
      if (!found) continue
      const entry = valued.get(champion.id) ?? { champion, players: [] }
      entry.players.push({ ...found, role, gamesInRole: them!.gamesInRole })
      valued.set(champion.id, entry)
    }

    return {
      role,
      them: them && lanePlayer(them, input.champions, theirBoth),
      us: us && lanePlayer(us, input.champions, ourBoth),
      theirs: (them?.uses ?? []).map((use) => ({
        ...use,
        both: theirBoth(use.champion.id),
        ban: values.has(use.champion.id) ? { ...values.get(use.champion.id)!.ban, shared: null } : null,
        answers: them!.stage === 'mastery' ? [] : (answers.get(use.champion.id) ?? []),
      })),
      ours: (us?.uses ?? []).map((use): OurChampion => {
        const estimate = us!.estimates.get(use.champion.id)
        const against = [...answers].flatMap(([id, rows]) => {
          const row = use.gone ? undefined : rows.find(({ champion }) => champion.id === use.champion.id)
          const enemy = them!.uses.find(({ champion }) => champion.id === id)!.champion
          return row ? [{ champion: enemy, matchup: row.matchup, known: row.known, total: row.total }] : []
        })
        against.sort((a, b) => b.total - a.total || a.champion.name.localeCompare(b.champion.name))
        return { ...use, both: ourBoth(use.champion.id), estimate: estimate === undefined ? null : round(estimate), against }
      }),
      choice,
    }
  })

  const candidates = [...valued.values()].map(({ champion, players }) => together(champion, players))
  // spec: SCOUT-015.S5 — also the details of each player say what the others add, listed or not.
  for (const { champion, roles, value, verdict } of candidates.filter(({ roles }) => roles.length > 1)) {
    for (const lane of lanes.filter(({ role }) => roles.includes(role))) {
      const { ban } = lane.theirs.find((each) => each.champion.id === champion.id)!
      ban!.shared = { value, verdict, roles: roles.filter((role) => role !== lane.role) }
    }
  }
  const listed = candidates.flatMap((each) => (each.verdict === 'little' ? [] : [each]))
  const bans = banOrder(listed).map(({ champion, roles, value, low, high, verdict }): Ban => {
    return { champion, roles, value, low, high, verdict: verdict as Ban['verdict'] }
  })
  const answered = lanes.flatMap(({ role, them, theirs }) =>
    them?.stage !== 'games'
      ? []
      : theirs
          .filter(({ champion, share }) => share >= MUCH && !bans.some((ban) => ban.champion.id === champion.id))
          .map((each): Answered => ({ role, champion: each.champion, ...reasonOf(each) })),
  )
  return { lanes, bans, answered }
}
