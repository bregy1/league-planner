// What the draft tool says about picks and bans. spec: DRAFT-009 to DRAFT-016, DRAFT-018 to DRAFT-021, ADR-0009
import { blindOf, blindWord, needsProtection, type BlindOf } from './blind'
import { NEW_CHAMPION, round, sideOf, type ComparePlayer, type PlayerSide } from './compare'
import { mergeEdges, PULL_PUBLIC, type StoredValue, type Strengths } from './counters'
import { goneBefore, nextStep, takenIn, type Fixture, type Side } from './fixture'
import { ROLES, type Role } from './match'
import { FEW } from './stats'
import { ruleMet, type AnswerRule, type PairPoints } from './synergy'
import { CHECK_LABELS, checkTeam, type Checked, type TeamCheck } from './teamCheck'
import { TIE, type Champion, type Held } from './types'

/** Win rate points from which on a champion is ahead (DRAFT-013, ADR-0010). */
export const AHEAD = 2.5
/** Win rate points from which on a ban stands out (DRAFT-014). */
export const WORTH_A_BAN = 2
/** So much win rate in percent makes a champion strong in this patch, and so many are listed (DRAFT-019, A-174). */
export const STRONG = { winRate: 52, most: 5 }
/** So many of our picks need a public number before a champion counts as good into them (DRAFT-021.S2). */
export const INTO_NUMBERS = 3
/** A pair of our champions, or of theirs, is worth at most so many points. spec: SYN-010 */
export const PAIR_PART = 1
/** So far the best one for them has to be ahead of their other likely champions. spec: SYN-011.S4 */
export const FITS_AHEAD = 1

/** A check of SYN-007 that a champion can fill; the one kind of damage cannot be filled by one pick. */
export type Gap = Exclude<TeamCheck, 'damage'>

/** The points with one other champion of the same team. spec: SYN-010.S4 */
export interface PairPart {
  champion: Champion
  role: Role
  /** In points, at most PAIR_PART either way. */
  value: number
  /** Nothing is loaded about the pair: it is what pairs with these labels do. spec: SYN-010.S6 */
  byLabels: boolean
}

/** What the draft needs to know about champions of one team. spec: SYN-010, SYN-011 */
export interface DraftSynergy {
  pair: PairPoints
  labels(championId: number): ReadonlySet<string>
  /** Checks that are switched off (SYN-007.S3). */
  off: ReadonlySet<TeamCheck>
  rules: AnswerRule[]
}

/** How well a champion of theirs would fit. spec: SYN-011 */
export interface Fit {
  /** With their picks. Null: nothing is known. */
  with: number | null
  /** The single matchups into our picks, added up. Null: no public numbers. */
  into: number | null
  byLabels: boolean
}

/** One enemy in the sum of a pick. */
export interface Against {
  role: Role
  /** The champion they picked, or null while the role is open. */
  picked: Champion | null
  /** While the role is open: what they probably take, the most likely first. Empty as well when nothing stands out. */
  probably: Champion[]
  /** While the role is open: something is known about what the player takes. */
  expected: boolean
  /** Null: no public number is known. */
  value: number | null
}

/** One champion of a player that is left. All values in win rate points, not rounded. */
export interface Option {
  champion: Champion
  games: number
  wins: number
  mastery: number
  /** 10 games or more in the role, or 3 games and 100,000 mastery points. */
  known: boolean
  /** How well the player plays it: around their own average. Null: the own results do not count (SCOUT-034). */
  plays: number | null
  /** How strong it is in general. */
  strong: number
  against: Against[]
  /** With each of our picks. spec: SYN-010.S4 */
  together: PairPart[]
  /** What it would bring that our picks lack, and the label rules it would meet. spec: SYN-010 */
  gaps: Gap[]
  rules: AnswerRule[]
  /** `ahead` without the points of the pairs. spec: SYN-010.S5 */
  aheadWithout: number
  /** plays + strong + all of against and of together */
  value: number
  /** The average value of the player's other champions, and how far this one is ahead of it. */
  others: number
  ahead: number
  /** 0 to 1: how likely the player takes it. */
  chance: number
  /** Picked enemies it is good against, out of those with a known number. */
  goodInto: number
  outOf: number
  /** 0 to 1: how likely it is countered when it is picked blind (SCOUT-029.S9). `foe`: by what the opponent of the role knows, as long as they have not picked. `games`: of everybody, behind it. */
  blind: { general: number | null; foe: number | null; games: number }
  /** The player of the app does not want it, so nothing names it as advice. spec: DRAFT-022 */
  held?: Held
}

export interface RoleAdvice {
  role: Role
  /** The best one, if it is known and ahead by 2.5 points or more. */
  best: Option | null
  /** Known champions close behind the highest known one, in the order of `options`. */
  close: Option[]
  /** All that are left, the highest value first; while none is named, among close ones the one that fills a gap or meets a rule. Those with `held` at the end. */
  options: Option[]
  /** A champion that would fill gaps the first one does not: any while one is named, else one clearly behind. spec: SYN-010.S2, SYN-010.S7 */
  behind: { champion: Champion; gaps: Gap[]; by: number } | null
  /** They play the best one too, in a role that is still open (DRAFT-012.S4). */
  contested: boolean
  /** Why nothing can be said (DRAFT-013). `held`: of those with enough games, only what the player does not want is left (DRAFT-022). Null when there are options. */
  missing: 'player' | 'games' | 'held' | null
  /** No public number against the enemy of the same role: for the best one, or without a best one for any of them (DRAFT-013.S3). */
  noNumbers: boolean
}

/** When a role of ours should pick. spec: DRAFT-018 */
export interface EarlyAdvice {
  role: Role
  /** `answer`: the opponent has picked. */
  when: 'early' | 'wait' | 'answer'
  /** Ours with the smallest chance of being countered, or what the opponent has picked. */
  champion: Champion
  chance: number | null
}

/** A champion one side would miss, for a ban of the other side. */
export interface BanAdvice {
  champion: Champion
  role: Role
  player: { id: string; name: string }
  /** chance × ahead */
  value: number
  chance: number
  games: number
  wins: number
  /** The next best known one of the same player. */
  planB: Champion | null
}

/**
 * Why a champion is worth one of the bans: it is against one player, strong in this patch, counters our first pick, or is
 * good into what we picked. In the order of importance. spec: DRAFT-014.S4, DRAFT-021.S2
 */
export type BanKind = 'target' | 'op' | 'protect' | 'comp'

/** A champion that wins much over everybody in this patch. spec: DRAFT-019 */
export interface StrongPick {
  champion: Champion
  /** The role it is strongest in. */
  role: Role
  /** In percent, pulled to 50 like everything with few games. */
  winRate: number
  games: number
  /** The players that know it, theirs first. spec: DRAFT-019.S2 */
  knownBy: { side: Side; role: Role; player: { id: string; name: string } }[]
}

/** A role of ours that can be picked before its opponent, and what a ban can do for it. spec: DRAFT-020, DRAFT-021 */
export interface BlindLane {
  role: Role
  /** As in DRAFT-018: our close champion that is countered least often. */
  safest: { champion: Champion; chance: number } | null
  /** Our best champion there without the open opposing lane, which the bans protect. */
  best: Champion | null
  /** 0 to 1: how likely `best` is countered. */
  chance: number | null
  /** A ban is worth it for this role (DRAFT-021.S5). */
  protect: boolean
  /** What their player of the role knows that is 2 points or more ahead of `best`, the furthest first. */
  bans: { champion: Champion; player: { id: string; name: string }; chance: number; ahead: number }[]
}

export interface BlindAdvice {
  /** Our open roles whose opponent is open too, in the order of the roles. */
  lanes: BlindLane[]
  /** `only`: there is no choice. `early`: jungle or bot go first. Null: no number says which. */
  proposed: { role: Role; why: 'only' | 'early' | 'safest' } | null
  /** Our open roles whose opponent has picked. */
  answers: { role: Role; champion: Champion }[]
}

/** A champion of theirs that is good into our picks together. spec: DRAFT-021.S2 */
export interface CompBan {
  champion: Champion
  role: Role
  player: { id: string; name: string }
  chance: number
  /** Our picks it is good against, the best first. */
  into: { role: Role; champion: Champion }[]
}

export interface Step {
  kind: 'ban' | 'pick'
  side: Side
  /** 1 to 5 */
  number: number
}

/** A place of the five of one side. */
export interface Place {
  role: Role
  player: { id: string; name: string } | null
  champion: Champion | null
  /** Which pick it was, 1 to 5. */
  pick: number | null
  /** The role was set by hand. */
  fixed: boolean
  /** Another way to give out the roles is nearly as likely (DRAFT-010.S3). */
  unsure: boolean
  /** While it is open: what the player probably takes, the most likely first (DRAFT-015). `fit`: of theirs, once a champion is picked (SYN-011). */
  likely: { champion: Champion; chance: number; fit?: Fit }[]
}

/** Shares of the damage of the picks, 0 to 1 (DRAFT-016). */
export interface Damage {
  physical: number
  magic: number
  real: number
}

export interface DraftAdvice {
  /** Null when all twenty are entered. */
  next: Step | null
  after: Step | null
  places: Record<Side, Place[]>
  bans: Record<Side, (Champion | null)[]>
  /** Picked in an earlier game of the match, while fearless is on. */
  gone: Champion[]
  /** What our picks lack of what a team should have, without points. Empty before our first pick. spec: SYN-007 */
  lacks: Checked[]
  /** Our open roles, in the order of the roles. */
  picks: RoleAdvice[]
  /** Those to pick early first, then those that can answer, then those that wait. Empty with fewer than two open roles. */
  early: EarlyAdvice[]
  /** What we should ban, and what they could take from us, the highest value first. */
  ban: (BanAdvice & { kinds: BanKind[] })[]
  risk: BanAdvice[]
  /** Strong in this patch and still left, the strongest first. Empty without public numbers. */
  strong: StrongPick[]
  /** Null with fewer than two open roles of ours, or when each of them can answer. */
  blind: BlindAdvice | null
  /** The one that adds up to most first. */
  comp: CompBan[]
  /** Null with fewer than two picks. */
  damage: Record<Side, Damage | null>
}

/** The constants of ADR-0009, in one place. */
export const MATCHUP_PULL = { lane: 1_000, botSupport: 1_600, jungle: 2_600, other: 3_500 } as const
/** A game counts half after so many days when the next pick is guessed. */
export const HALF_LIFE = 30 * 24 * 60 * 60 * 1000
/** "Something else" counts like so many games. */
export const ELSE = 5
/** The chance of a champion somebody never played, so that every way to give out the roles stays possible. */
const FLOOR = { usualRole: 0.05, elsewhere: 0.002 }
export const KNOWN = { games: 10, fewGames: 3, mastery: 100_000 }
const SURE = 0.7
/** Two weights that differ by less are the same. */
const SAME = 1e-9
const GOOD_INTO = 0.3
/** From so much on a champion is in the list of bans, and of what they could take from us. */
export const LISTED = { ban: 1, risk: 0.5 }
/** So many of the most likely champions are named for an open role in the sum of a pick. */
const PROBABLY = 3
/** A champion that is less likely is not worth a word: it could be any other as well. spec: DRAFT-015.S3 */
export const LIKELY = 0.1
/** From so much on the damage of a team is of one kind (DRAFT-016.S1). */
export const ONE_KIND = 0.8

export function pullOf(role: Role, opponentRole: Role): number {
  if (role === opponentRole) return MATCHUP_PULL.lane
  const is = (one: Role, two: Role) => role === one && opponentRole === two
  if (is('BOTTOM', 'UTILITY') || is('UTILITY', 'BOTTOM')) return MATCHUP_PULL.botSupport
  return role === 'JUNGLE' || opponentRole === 'JUNGLE' ? MATCHUP_PULL.jungle : MATCHUP_PULL.other
}

export function oneKind({ physical, magic }: Damage): 'physical' | 'magic' | null {
  return physical >= ONE_KIND ? 'physical' : magic >= ONE_KIND ? 'magic' : null
}

export interface AdviceInput {
  fixture: Fixture
  /** Of the game. */
  number: number
  /** Who plays, after the line-up of the match. */
  lanes: { role: Role; us: ComparePlayer | null; them: ComparePlayer | null }[]
  values: StoredValue[]
  strength: Strengths
  champions: ReadonlyMap<number, Champion>
  damage: ReadonlyMap<number, Damage>
  now: number
  /** Whether the results of the players count in the value of a champion (SCOUT-034). */
  ownResults: boolean
  /** `values`, prepared. For whoever asks more than once with the same ones. */
  matchup?: MatchupOf
  blind?: BlindOf
  /** Without it, pairs count nothing. spec: SYN-010 */
  synergy?: DraftSynergy
  /** What the player of the app has set to "Parked" or "Bad at it". It counts for nobody else. spec: DRAFT-022 */
  held?: ReadonlyMap<number, Held>
}

/** A matchup in points, seen from the first champion. Null when nothing is known. */
export type MatchupOf = (championId: number, role: Role) => (opponentId: number, opponentRole: Role) => number | null

/** By the other champion and its role: the numbers of the sources, and once asked for, the merged one. */
type Row = (StoredValue | StoredValue[] | number | undefined)[]
/** Room for the champion ids there are. A list, because this is looked up far more often than anything else. */
const KEYS = 6_000

/** Merges the sources only for the pairs that are asked for, and each pair once. Asked in two steps, champion first. */
export function matchupsOf(values: StoredValue[]): MatchupOf {
  const index = Object.fromEntries(ROLES.map((role, i) => [role, i])) as Record<Role, number>
  // Small whole numbers in two steps, because this is asked many thousand times.
  const keyOf = (championId: number, role: Role) => championId * 5 + index[role]
  const rows: (Row | undefined)[] = []
  // The rows of one champion usually come one after the other.
  let last = -1
  let row: Row = []
  for (const value of values) {
    const own = keyOf(value.championId, value.role)
    const other = keyOf(value.opponentId, value.opponentRole)
    if (own !== last) {
      last = own
      row = rows[own] ??= new Array<undefined>(KEYS)
    }
    const found = row[other] as StoredValue | StoredValue[] | undefined
    if (!found) row[other] = value
    else if (Array.isArray(found)) found.push(value)
    else row[other] = [found, value]
  }
  function merge(row: Row, other: number, found: StoredValue | StoredValue[], role: Role, opponentRole: Role): number | null {
    const merged = mergeEdges(Array.isArray(found) ? found : [found], pullOf(role, opponentRole))
    // Null only for rows without a single game, which then stay as they are.
    if (merged !== null) row[other] = merged
    return merged
  }
  return (championId, role) => {
    const one = keyOf(championId, role)
    const own = rows[one]
    return (opponentId, opponentRole) => {
      const two = keyOf(opponentId, opponentRole)
      if (own) {
        const found = own[two]
        if (typeof found === 'number') return found
        if (found !== undefined) return merge(own, two, found, role, opponentRole)
      }
      // The page of the other champion says the same, seen from there.
      const theirs = rows[two]
      const found = theirs?.[one]
      if (found === undefined) return null
      const other = typeof found === 'number' ? found : merge(theirs!, one, found, opponentRole, role)
      return other === null ? null : -other
    }
  }
}

/** What the player of a role takes: games of a champion, newer ones count more. */
interface Picks {
  player: ComparePlayer
  /** By champion. Mastery points while the games are missing. */
  weights: Map<number, number>
  total: number
  /** "Something else". Nothing while only the mastery is known: its shares are of everything. */
  extra: number
}

function picksOf(player: ComparePlayer, role: Role, side: PlayerSide, now: number): Picks {
  const weights = new Map<number, number>()
  if (side.stage === 'mastery') {
    for (const [id, points] of player.mastery) weights.set(id, points)
  } else {
    for (const game of player.games) {
      if (game.role === role) weights.set(game.champion.id, (weights.get(game.champion.id) ?? 0) + 0.5 ** ((now - game.startedAt) / HALF_LIFE))
    }
  }
  const total = [...weights.values()].reduce((sum, weight) => sum + weight, 0)
  return { player, weights, total, extra: side.stage === 'mastery' ? 0 : ELSE }
}

interface Likely {
  champion: Champion
  weight: number
  chance: number
}

/** One side of one role. */
interface Seat {
  role: Role
  side: PlayerSide | null
  picks: Picks | null
  /** What is left to take, the most likely first. */
  likely: Likely[]
  /** The sum of the weights of what is left. */
  left: number
  /** What the player knows, of what is left. */
  known: number[]
}

/** spec: DRAFT-013.S1 */
export const isKnown = ({ games, mastery }: { games: number; mastery: number | null }) => games >= KNOWN.games || (games >= KNOWN.fewGames && (mastery ?? 0) >= KNOWN.mastery)

function seatOf(player: ComparePlayer | null, role: Role, penalise: boolean, taken: ReadonlySet<number>, input: AdviceInput): Seat {
  if (!player) return { role, side: null, picks: null, likely: [], left: 0, known: [] }
  const side = sideOf(player, role, { ...input, gone: taken }, penalise)
  const picks = picksOf(player, role, side, input.now)
  const rows = [...picks.weights].flatMap(([id, weight]) => {
    const champion = input.champions.get(id) ?? side.uses.find((use) => use.champion.id === id)?.champion
    return champion && !taken.has(id) && weight > 0 ? [{ champion, weight }] : []
  })
  const left = rows.reduce((sum, { weight }) => sum + weight, 0)
  const likely = rows
    .map((row) => ({ ...row, chance: row.weight / (left + picks.extra) }))
    .sort((a, b) => b.weight - a.weight || a.champion.name.localeCompare(b.champion.name))
  const known = side.uses.filter((use) => !use.gone && isKnown(use)).map(({ champion }) => champion.id)
  return { role, side, picks, likely, left, known }
}

/** The 120 ways, and fewer with fewer picks: who gets which role, in the order of the picks. */
function waysFor(count: number, fixed: (Role | undefined)[]): Role[][] {
  let ways: Role[][] = [[]]
  for (let i = 0; i < count; i++) {
    ways = ways.flatMap((way) => ROLES.filter((role) => !way.includes(role) && (!fixed[i] || role === fixed[i])).map((role) => [...way, role]))
  }
  return ways
}

/** spec: DRAFT-010 — the most likely way to give the picked champions their roles. */
function rolesOf(picked: number[], seats: Seat[], hand: Record<number, Role>, strength: Strengths) {
  // Two champions cannot be set to one role; then the later one counts as not set.
  const fixed = picked.map((id, i) => (picked.slice(0, i).some((other) => hand[other] === hand[id]) ? undefined : hand[id]))
  const chances = picked.map((id) => {
    const usual = strength.usualRole(id)
    return new Map(
      seats.map(({ role, picks }): [Role, number] => {
        const floor = ELSE * (usual === role ? FLOOR.usualRole : FLOOR.elsewhere)
        // Mastery points are turned into games, so that they can stand beside games.
        const scale = picks && picks.extra === 0 && picks.total > 0 ? ELSE / picks.total : 1
        const weight = (picks?.weights.get(id) ?? 0) * scale
        const total = (picks?.total ?? 0) * scale
        return [role, (weight + floor) / (total + ELSE)]
      }),
    )
  })
  const ways = waysFor(picked.length, fixed).map((way) => ({ way, weight: way.reduce((product, role, i) => product * chances[i]!.get(role)!, 1) }))
  const sum = ways.reduce((sum, { weight }) => sum + weight, 0)
  // Of ways that are as likely it is always the first: they differ by rounding, and that by the time of day. spec: DRAFT-010.S4
  const best = ways.reduce((best, each) => (each.weight > best.weight * (1 + SAME) ? each : best)).way
  return new Map(
    best.map((role, i) => {
      // All the ways in which this champion plays this role, whatever the others do.
      const same = ways.reduce((sum, { way, weight }) => (way[i] === role ? sum + weight : sum), 0)
      return [role, { champion: picked[i]!, pick: i + 1, fixed: fixed[i] !== undefined, unsure: fixed[i] === undefined && same / sum < SURE }]
    }),
  )
}

/** One champion of the enemy of a role: picked, or probably taken. */
interface Foe {
  role: Role
  picked: Champion | null
  seat: Seat
}

/** spec: ADR-0009 point 2 and 3 — what one enemy changes about a champion. */
function against(champion: Champion, role: Role, foe: Foe, matchup: MatchupOf): Against {
  if (foe.picked) return { role: foe.role, picked: foe.picked, probably: [], expected: false, value: matchup(champion.id, role)(foe.picked.id, foe.role) }
  const { likely, left, picks } = foe.seat
  // Once we take it, they cannot, and the rest become more likely.
  const own = likely.find((each) => each.champion.id === champion.id)?.weight ?? 0
  const all = left - own + (picks?.extra ?? 0)
  const probably: Champion[] = []
  const pointsAgainst = matchup(champion.id, role)
  let value: number | null = null
  let expected = false
  for (const each of likely) {
    if (each.champion.id === champion.id) continue
    expected = true
    if (probably.length < PROBABLY && each.weight / all >= LIKELY) probably.push(each.champion)
    const points = pointsAgainst(each.champion.id, foe.role)
    if (points !== null) value = (value ?? 0) + (each.weight / all) * points
  }
  return { role: foe.role, picked: null, probably, expected, value }
}

/** spec: DRAFT-012, ADR-0009 point 1 and 4 — every champion of a player that is left, the highest value first. */
function optionsOf(seat: Seat, foes: Foe[], { matchup, blind, strength, ownResults }: Pick<AdviceInput, 'strength' | 'ownResults'> & Prepared): Option[] {
  const { role, side } = seat
  if (!side) return []
  const foe = foes.find((each) => each.role === role)!
  const chances = new Map(seat.likely.map((each) => [each.champion.id, each.chance]))
  const rows = side.uses.flatMap((use) => {
    const estimate = side.estimates.get(use.champion.id)
    if (use.gone || estimate === undefined) return []
    const general = strength.of(use.champion.id, role) ?? 0
    const enemies = foes.map((foe) => against(use.champion, role, foe, matchup))
    // Without the average: it is what every champion of the player is measured against.
    const plays = ownResults ? estimate - side.average - general : null
    const value = (plays ?? 0) + general + enemies.reduce((sum, enemy) => sum + (enemy.value ?? 0), 0)
    const picked = enemies.filter((enemy) => enemy.picked && enemy.value !== null)
    const { general: usually, against: countered, games: seen } = blind(use.champion.id, role)
    return [
      {
        ...{ champion: use.champion, games: use.games, wins: use.wins, mastery: use.mastery ?? 0 },
        known: isKnown(use),
        ...{ plays, strong: general, against: enemies, value },
        ...{ together: [], gaps: [], rules: [], aheadWithout: 0 },
        chance: chances.get(use.champion.id) ?? 0,
        goodInto: picked.filter((enemy) => enemy.value! >= GOOD_INTO).length,
        outOf: picked.length,
        blind: { general: usually, foe: foe.picked ? null : countered(foe.seat.known), games: seen },
      },
    ]
  })
  // A champion to learn: what is missing without a game on it, and what a one-trick loses (ADR-0007).
  return ranked(rows, -NEW_CHAMPION - side.loses(0, 0)).map((option) => ({ ...option, aheadWithout: option.ahead }))
}

type Rated = Pick<Option, 'champion' | 'games' | 'value'>
const highestFirst = (a: Rated, b: Rated) => b.value - a.value || b.games - a.games || a.champion.name.localeCompare(b.champion.name)

/** Each against the average of the others, and the highest value first. */
function ranked<T extends Rated>(rows: T[], learned: number): (T & Pick<Option, 'others' | 'ahead'>)[] {
  const games = rows.reduce((sum, row) => sum + row.games, 0)
  const total = rows.reduce((sum, row) => sum + row.games * row.value, 0)
  return rows
    .map((row) => {
      const played = games - row.games
      const missing = Math.max(0, FEW - played)
      const others = (total - row.games * row.value + missing * learned) / (played + missing)
      return { ...row, others, ahead: row.value - others }
    })
    .sort(highestFirst)
}

/** The champions picked by one side, with their roles. */
type Picked = { role: Role; champion: Champion }[]

/** The limits count for the numbers as they are shown, with one decimal. */
const atLeast = (value: number, limit: number) => round(value) >= limit

/** Enough ahead to be named, with the points of the pairs and without them. spec: DRAFT-013, SYN-010.S5 */
const isClear = ({ ahead, aheadWithout }: Option) => atLeast(ahead, AHEAD) && atLeast(aheadWithout, AHEAD)

/** The points of a champion with each of the others. spec: SYN-010.S4, SYN-010.S6 */
const partsWith = (champion: Champion, role: Role, others: Picked, { pair }: DraftSynergy): PairPart[] =>
  others.flatMap((other) => {
    const found = pair(champion.id, role, other.champion.id, other.role)
    if (!found) return []
    // Rounded, so that the parts that are shown add up to the same everywhere.
    return [{ ...other, value: round(Math.max(-PAIR_PART, Math.min(PAIR_PART, found.points))), byLabels: found.byLabels }]
  })

/**
 * spec: SYN-010 — the options of one of our roles with our picks counted in. While none is clear enough to be named,
 * those that fill a gap or meet a rule come first among the known ones within TIE of the highest. Bans keep the
 * numbers without this.
 */
function besidePicks(options: Option[], side: PlayerSide, role: Role, ours: Picked, theirs: Picked, synergy: DraftSynergy): Option[] {
  const labels = ({ champion }: { champion: Champion }) => synergy.labels(champion.id)
  const [we, they] = [ours.map(labels), theirs.map(labels)]
  // Before our first pick nothing is missing "yet".
  const missing =
    ours.length === 0
      ? []
      : checkTeam(ours.map((each) => ({ champion: each.champion.id, labels: labels(each) })), [], synergy.off).flatMap(({ check, ok }) => (ok || check === 'damage' ? [] : [check]))
  const open = synergy.rules.filter((rule) => !ruleMet(rule, they, we))
  const added = options.map((option) => {
    const own = labels(option)
    const together = partsWith(option.champion, role, ours, synergy)
    return {
      ...option,
      together,
      gaps: missing.filter((check) => own.has(CHECK_LABELS[check])),
      rules: open.filter((rule) => ruleMet(rule, they, [...we, own])),
      value: option.value + together.reduce((sum, part) => sum + part.value, 0),
    }
  })
  const sorted = ranked(added, -NEW_CHAMPION - side.loses(0, 0))
  const first = sorted.find(({ known }) => known)
  if (!first || isClear(first)) return sorted
  const near = sorted.filter(({ known, value }) => known && round(first.value - value) < TIE)
  const reasons = ({ gaps, rules }: Option) => gaps.length + rules.length
  const preferred = near.toSorted((a, b) => reasons(b) - reasons(a))
  return sorted.map((option) => (near.includes(option) ? preferred.shift()! : option))
}

/** The close champion that is countered least often when it is picked blind. */
function safestOf({ close }: RoleAdvice): { champion: Champion; chance: number } | null {
  const [safest] = close
    .flatMap(({ champion, blind }) => ((blind.foe ?? blind.general) === null ? [] : [{ champion, chance: (blind.foe ?? blind.general)! }]))
    .toSorted((a, b) => a.chance - b.chance)
  return safest ?? null
}

/** spec: DRAFT-018 — for the open roles of ours. */
function earlyOf(picks: RoleAdvice[], foes: Foe[]): EarlyAdvice[] {
  if (picks.length < 2) return []
  const found = picks.flatMap((row): EarlyAdvice[] => {
    const { role } = row
    const { picked } = foes.find((foe) => foe.role === role)!
    if (picked) return [{ role, when: 'answer', champion: picked, chance: null }]
    const safest = safestOf(row)
    const word = safest ? blindWord(safest.chance) : null
    return word ? [{ role, when: word === 'blind' ? 'early' : 'wait', ...safest! }] : []
  })
  const order = ['early', 'answer', 'wait']
  return found.toSorted((a, b) => order.indexOf(a.when) - order.indexOf(b.when) || (a.chance ?? 0) - (b.chance ?? 0))
}

/** `held`: left out of everything that is said, and listed at the end. spec: DRAFT-012, DRAFT-013, DRAFT-022.S1 */
function roleAdvice(seat: Seat, options: Option[], theirs: Seat[], held: Option[] = []): RoleAdvice {
  const known = options.filter((option) => option.known)
  const [top] = known
  // The first one can stand there for a gap, but that never makes it the pick. spec: SYN-010.S5, SYN-010.S8
  const [highest] = known.toSorted(highestFirst)
  const best = highest && isClear(highest) ? highest : null
  const gapsBeside = ({ gaps }: Option) => gaps.filter((gap) => !top!.gaps.includes(gap))
  // spec: SYN-010.S2, SYN-010.S7
  const behind = known.find((option) => gapsBeside(option).length > 0 && (best !== null || round(highest!.value - option.value) >= TIE))
  // Without an advice everything counts as close that is not clearly behind, so that nobody stands there alone.
  const near = best ? TIE : AHEAD
  /** The enemy of the lane has picked, or it is known what they probably take, and there is no number for it. */
  const lacksLane = ({ against }: Option) => against.some(({ role, picked, expected, value }) => role === seat.role && (picked !== null || expected) && value === null)
  return {
    role: seat.role,
    best,
    close: known.filter((option) => round(highest!.value - option.value) < near),
    options: [...options, ...held],
    behind: behind ? { champion: behind.champion, gaps: gapsBeside(behind), by: round(highest!.value - behind.value) } : null,
    contested: best !== null && theirs.some(({ likely }) => likely.some(({ champion }) => champion.id === best.champion.id)),
    missing: !seat.side ? 'player' : known.length === 0 && held.some((option) => option.known) ? 'held' : options.length === 0 ? 'games' : null,
    noNumbers: best ? lacksLane(best) : options.length > 0 && options.every(lacksLane),
  }
}

/** spec: DRAFT-014, DRAFT-015.S2, DRAFT-006 — what a ban would take from the players of the open roles. */
function bansAgainst(open: { seat: Seat; options: Option[] }[], from: number): BanAdvice[] {
  const found = open.flatMap(({ seat, options }) => {
    const known = options.filter((option) => option.known)
    return known.map((option): BanAdvice => {
      const { id, name } = seat.side!.player
      return {
        ...{ champion: option.champion, role: seat.role, player: { id, name } },
        value: option.chance * option.ahead,
        ...{ chance: option.chance, games: option.games, wins: option.wins },
        planB: known.find((other) => other !== option)?.champion ?? null,
      }
    })
  })
  // One champion is one ban: only one of two players can take it, so the values are added (ADR-0007).
  const byChampion = new Map<number, BanAdvice[]>()
  for (const ban of found) byChampion.set(ban.champion.id, [...(byChampion.get(ban.champion.id) ?? []), ban])
  return [...byChampion.values()]
    .map((bans) => {
      const [most] = bans.toSorted((a, b) => b.value - a.value)
      return { ...most!, value: bans.reduce((sum, ban) => sum + ban.value, 0) }
    })
    .filter(({ value }) => atLeast(value, from))
    .sort((a, b) => b.value - a.value || ROLES.indexOf(a.role) - ROLES.indexOf(b.role) || a.champion.name.localeCompare(b.champion.name))
}

/** spec: DRAFT-019 — of everybody, in the role in which each champion is strongest. */
function strongOf({ strength }: AdviceInput, taken: ReadonlySet<number>, championOf: (id: number) => Champion, sides: { side: Side; seats: Seat[] }[]): StrongPick[] {
  const found = ROLES.flatMap((role) =>
    strength.common(role).flatMap((id) => {
      const record = taken.has(id) ? null : strength.record(id, role)
      if (!record) return []
      const { games, wins } = record
      const winRate = 50 + (100 * wins / games - 50) * (games / (games + PULL_PUBLIC))
      return atLeast(winRate, STRONG.winRate) ? [{ id, role, winRate, games }] : []
    }),
  ).sort((a, b) => b.winRate - a.winRate || b.games - a.games)
  return found
    .filter(({ id }, i) => found.findIndex((each) => each.id === id) === i)
    .slice(0, STRONG.most)
    .map(({ id, ...row }) => ({
      champion: championOf(id),
      ...row,
      knownBy: sides.flatMap(({ side, seats }) =>
        seats.flatMap(({ role, side: player, known }) => (player && known.includes(id) ? [{ side, role, player: { id: player.player.id, name: player.player.name } }] : [])),
      ),
    }))
}

/** spec: DRAFT-021.S1, DRAFT-021.S4, DRAFT-021.S5 — a role of ours that is open on both sides. */
function blindLane(row: RoleAdvice, theirs: Seat, championOf: (id: number) => Champion, matchup: MatchupOf): BlindLane {
  const { role } = row
  // Without what they probably take here: a champion they counter hard would not be best, and its ban not be named.
  const rank = ({ plays, strong, against }: Option) => (plays ?? 0) + strong + against.reduce((sum, enemy) => sum + (enemy.picked ? (enemy.value ?? 0) : 0), 0)
  const [best] = row.options.filter((option) => option.known).toSorted((a, b) => rank(b) - rank(a) || b.games - a.games || a.champion.name.localeCompare(b.champion.name))
  const chance = best ? (best.blind.foe ?? best.blind.general) : null
  const protect = best !== undefined && needsProtection(role, chance)
  const bans = !protect
    ? []
    : theirs.known
        .flatMap((id) => {
          const ahead = id === best.champion.id ? null : matchup(id, role)(best.champion.id, role)
          if (ahead === null || !atLeast(ahead, WORTH_A_BAN)) return []
          const { id: player, name } = theirs.side!.player
          return [{ champion: championOf(id), player: { id: player, name }, chance: theirs.likely.find(({ champion }) => champion.id === id)?.chance ?? 0, ahead }]
        })
        .sort((a, b) => b.ahead - a.ahead || b.chance - a.chance)
  return { role, safest: safestOf(row), best: best?.champion ?? null, chance, protect, bans }
}

/** spec: DRAFT-020 — the boss: jungle and bot are picked early, unless they are countered far too often. */
function proposedOf(lanes: BlindLane[]): BlindAdvice['proposed'] {
  if (lanes.length === 1) return { role: lanes[0]!.role, why: 'only' }
  const chance = ({ safest }: BlindLane) => safest?.chance ?? Infinity
  const least = (list: BlindLane[]) => list.toSorted((a, b) => chance(a) - chance(b))[0]!
  const early = lanes.filter((lane) => (lane.role === 'JUNGLE' || lane.role === 'BOTTOM') && blindWord(lane.safest?.chance ?? null) !== 'wait')
  // S5: only where top or mid is open beside them.
  if (early.length > 0 && lanes.some(({ role }) => role === 'TOP' || role === 'MIDDLE')) return { role: least(early).role, why: 'early' }
  const safest = least(lanes)
  return safest.safest ? { role: safest.role, why: 'safest' } : null
}

/** spec: DRAFT-021.S2 — what a player of theirs takes and what, added up, is good into our picks. */
function compOf(seats: Seat[], ours: { role: Role; champion: Champion }[], matchup: MatchupOf): CompBan[] {
  const found = seats.flatMap(({ role, side, likely }) =>
    likely.flatMap(({ champion, chance }) => {
      if (Math.round(100 * chance) < 100 * LIKELY) return []
      const against = matchup(champion.id, role)
      const points = ours.flatMap((pick) => {
        const value = against(pick.champion.id, pick.role)
        return value === null ? [] : [{ ...pick, value }]
      })
      const sum = points.reduce((all, { value }) => all + value, 0)
      if (points.length < INTO_NUMBERS || !atLeast(sum, WORTH_A_BAN)) return []
      const into = points.filter(({ value }) => value >= GOOD_INTO).sort((a, b) => b.value - a.value)
      const { id, name } = side!.player
      return [{ sum, champion, role, player: { id, name }, chance, into: into.map(({ role, champion }) => ({ role, champion })) }]
    }),
  ).sort((a, b) => b.sum - a.sum || b.chance - a.chance)
  // One champion is one ban.
  return found.filter(({ champion }, i) => found.findIndex((each) => each.champion.id === champion.id) === i).map(({ sum: _, ...ban }) => ban)
}

/** spec: DRAFT-016 — the mean of the shares of the picks. */
function damageOf(picked: number[], damage: ReadonlyMap<number, Damage>): Damage | null {
  const known = picked.flatMap((id) => damage.get(id) ?? [])
  if (known.length < 2) return null
  const share = (kind: keyof Damage) => known.reduce((sum, each) => sum + each[kind], 0) / known.length
  return { physical: share('physical'), magic: share('magic'), real: share('real') }
}

interface Prepared {
  matchup: MatchupOf
  blind: BlindOf
}

/** spec: DRAFT-009 to DRAFT-016, DRAFT-018, DRAFT-022, ADR-0009 */
export function adviseDraft(input: AdviceInput): DraftAdvice {
  const { fixture, number, strength, champions } = input
  const game = fixture.games.find((each) => each.number === number)
  if (!game) throw new Error('no such game')
  const taken = takenIn(fixture, number)
  const prepared = { ...input, matchup: input.matchup ?? matchupsOf(input.values), blind: input.blind ?? blindOf(input.values) }

  const names = new Map(champions)
  // A champion of the stored games may be missing in the list of the current patch.
  for (const { us, them } of input.lanes) for (const player of [us, them]) for (const { champion } of player?.games ?? []) if (!names.has(champion.id)) names.set(champion.id, champion)
  const championOf = (id: number): Champion => names.get(id) ?? { id, name: String(id) }

  const sides = (['us', 'them'] as const).map((side) => {
    const seats = ROLES.map((role) => seatOf(input.lanes.find((lane) => lane.role === role)?.[side] ?? null, role, side === 'them', taken, input))
    const picked = game.log.flatMap((entry) => (entry.kind === 'pick' && entry.side === side && entry.champion !== null ? [entry.champion] : []))
    return { side, seats, picked, roles: rolesOf(picked, seats, game.roles, strength) }
  })
  const [us, them] = sides as [(typeof sides)[number], (typeof sides)[number]]

  const places = ({ seats, roles }: typeof us): Place[] =>
    seats.map(({ role, side, likely }) => {
      const taken = roles.get(role)
      return {
        role,
        player: side ? { id: side.player.id, name: side.player.name } : null,
        champion: taken ? championOf(taken.champion) : null,
        pick: taken?.pick ?? null,
        fixed: taken?.fixed ?? false,
        unsure: taken?.unsure ?? false,
        likely: taken ? [] : likely.map(({ champion, chance }) => ({ champion, chance })),
      }
    })

  const foesOf = ({ seats, roles }: typeof us) =>
    seats.map((seat): Foe => {
      const taken = roles.get(seat.role)
      return { role: seat.role, picked: taken ? championOf(taken.champion) : null, seat }
    })
  const { held = new Map<number, Held>() } = input
  /**
   * What the player of the app has left as if the champions they do not want did not exist. Whatever is said to them comes
   * from here. The seat itself stays as it is: what they take all the same, and what the enemy is measured against, does
   * not change. spec: DRAFT-022
   */
  const wantedOf = (seat: Seat): Seat =>
    seat.side?.player.me && held.size > 0 ? seatOf(seat.side.player, seat.role, false, new Set([...taken, ...held.keys()]), input) : seat
  /** The open roles of one side, each against the five of the other. */
  const openOf = (own: typeof us, other: typeof us) => {
    const foes = foesOf(other)
    return own.seats
      .filter(({ role }) => !own.roles.has(role))
      .map((all) => {
        const seat = wantedOf(all)
        return { seat, options: optionsOf(seat, foes, prepared), all: seat === all ? [] : optionsOf(all, foes, prepared) }
      })
  }
  const [ours, theirs] = [openOf(us, them), openOf(them, us)]
  const theirOpen = them.seats.filter(({ role }) => !them.roles.has(role))
  const pickedOf = ({ roles }: typeof us): Picked => [...roles].map(([role, { champion }]) => ({ role, champion: championOf(champion) }))
  const [ourPicks, theirPicks] = [pickedOf(us), pickedOf(them)]
  const { synergy } = input
  const picks = ours.map(({ seat, options, all }) => {
    const beside = (list: Option[]) => (synergy && seat.side ? besidePicks(list, seat.side, seat.role, ourPicks, theirPicks, synergy) : list)
    const unwanted = beside(all).flatMap((option) => (held.has(option.champion.id) ? [{ ...option, held: held.get(option.champion.id) }] : []))
    return roleAdvice(seat, beside(options), theirOpen, unwanted.toSorted(highestFirst))
  })
  /** spec: SYN-011.S1, SYN-011.S3 — the chances stay as they are (SYN-011.S2). */
  const fitted = (place: Place): Place => {
    if (!synergy || (ourPicks.length === 0 && theirPicks.length === 0)) return place
    const likely = place.likely.map((each) => {
      const parts = partsWith(each.champion, place.role, theirPicks.filter(({ role }) => role !== place.role), synergy)
      const against = prepared.matchup(each.champion.id, place.role)
      const into = ourPicks.flatMap((pick) => against(pick.champion.id, pick.role) ?? [])
      const sum = (list: number[]) => (list.length === 0 ? null : list.reduce((all, value) => all + value, 0))
      return { ...each, fit: { with: sum(parts.map(({ value }) => value)), into: sum(into), byLabels: parts.some(({ byLabels }) => byLabels) } }
    })
    return { ...place, likely }
  }
  const strong = strongOf(input, taken, championOf, [them, { side: 'us', seats: us.seats.map(wantedOf) }])
  // When to pick blind counts no points of the pairs, as the bans. spec: A-280
  const alone = ours.map(({ seat, options }) => roleAdvice(seat, options, theirOpen))
  const lanes = alone.flatMap((row) => (them.roles.has(row.role) ? [] : [blindLane(row, them.seats.find(({ role }) => role === row.role)!, championOf, prepared.matchup)]))
  const answers = picks.flatMap(({ role }) => {
    const taken = them.roles.get(role)
    return taken ? [{ role, champion: championOf(taken.champion) }] : []
  })
  const blind = picks.length < 2 || lanes.length === 0 ? null : { lanes, proposed: proposedOf(lanes), answers }
  const comp = compOf(theirOpen, ourPicks, prepared.matchup)

  const ban = bansAgainst(theirs, LISTED.ban).map((row) => {
    const best = lanes.find(({ role }) => role === row.role)
    const counters = best?.protect && best.best!.id !== row.champion.id ? prepared.matchup(row.champion.id, row.role)(best.best!.id, row.role) : null
    const kinds: [BanKind, boolean][] = [
      ['target', atLeast(row.value, WORTH_A_BAN)],
      ['op', strong.some(({ champion }) => champion.id === row.champion.id)],
      ['protect', counters !== null && atLeast(counters, WORTH_A_BAN)],
      ['comp', comp.some(({ champion }) => champion.id === row.champion.id)],
    ]
    return { ...row, kinds: kinds.flatMap(([kind, is]) => (is ? [kind] : [])) }
  })

  const bansOf = (side: 'us' | 'them') => game.log.flatMap((entry) => (entry.kind === 'ban' && entry.side === side ? [entry.champion === null ? null : championOf(entry.champion)] : []))

  return {
    next: nextStep(game),
    after: nextStep(game, 1),
    places: { us: places(us), them: places(them).map(fitted) },
    bans: { us: bansOf('us'), them: bansOf('them') },
    gone: goneBefore(fixture, number).map(championOf),
    picks,
    early: earlyOf(alone, foesOf(them)),
    lacks:
      synergy && ourPicks.length > 0
        ? checkTeam(
            ourPicks.map(({ champion }) => ({ champion: champion.id, labels: synergy.labels(champion.id) })),
            ours.map(({ seat }) => seat.role),
            synergy.off,
          ).filter(({ ok }) => !ok)
        : [],
    ban,
    strong,
    blind,
    comp,
    risk: bansAgainst(ours, LISTED.risk),
    damage: { us: damageOf(us.picked, input.damage), them: damageOf(them.picked, input.damage) },
  }
}

/**
 * The champion of the listed ones that is best for them: with their picks and into ours together at least FITS_AHEAD
 * above every other. Null while they have picked nothing, or nothing is known about one of them. spec: SYN-011.S1, SYN-011.S4
 */
export function bestForThem(listed: { champion: Champion; fit?: Fit }[], theyPicked: boolean): number | null {
  if (!theyPicked || listed.length < 2) return null
  if (listed.some(({ fit }) => !fit || (fit.with === null && fit.into === null))) return null
  const [first, second] = listed.map(({ champion, fit }) => ({ id: champion.id, sum: (fit!.with ?? 0) + (fit!.into ?? 0) })).toSorted((a, b) => b.sum - a.sum)
  return atLeast(first!.sum - second!.sum, FITS_AHEAD) ? first!.id : null
}

/** The advice before anything is entered, for what is about the match and not about one game (DRAFT-008.S5). */
export function adviseBeforeDraft(input: Omit<AdviceInput, 'fixture' | 'number'>): DraftAdvice {
  const game = { number: 1, first: 'us' as const, result: null, log: [], roles: {}, notes: {} }
  const fixture: Fixture = { id: '', team: { id: null, name: '' }, date: '', league: 'alpine', withDraft: true, fearless: true, lineup: [], games: [game] }
  return adviseDraft({ ...input, fixture, number: 1 })
}
