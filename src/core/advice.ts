// What the draft tool says about picks and bans. spec: DRAFT-009 to DRAFT-016, DRAFT-018, ADR-0009
import { blindOf, blindWord, type BlindOf } from './blind'
import { NEW_CHAMPION, round, sideOf, type ComparePlayer, type PlayerSide } from './compare'
import { mergeEdges, type StoredValue, type Strengths } from './counters'
import { goneBefore, nextStep, takenIn, type Fixture, type Side } from './fixture'
import { ROLES, type Role } from './match'
import { FEW } from './stats'
import { TIE, type Champion } from './types'

/** Win rate points from which on a champion is ahead (DRAFT-013, ADR-0010). */
export const AHEAD = 2.5
/** Win rate points from which on a ban stands out (DRAFT-014). */
export const WORTH_A_BAN = 2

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
  /** plays + strong + all of against */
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
}

export interface RoleAdvice {
  role: Role
  /** The best one, if it is known and ahead by 2.5 points or more. */
  best: Option | null
  /** Known champions less than 2 points behind the best known one, that one first. */
  close: Option[]
  /** All that are left, the highest value first. */
  options: Option[]
  /** They play the best one too, in a role that is still open (DRAFT-012.S4). */
  contested: boolean
  /** Why nothing can be said (DRAFT-013). Null when there are options. */
  missing: 'player' | 'games' | null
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
  /** While it is open: what the player probably takes, the most likely first (DRAFT-015). */
  likely: { champion: Champion; chance: number }[]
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
  /** Our open roles, in the order of the roles. */
  picks: RoleAdvice[]
  /** Those to pick early first, then those that can answer, then those that wait. Empty with fewer than two open roles. */
  early: EarlyAdvice[]
  /** What we should ban, and what they could take from us, the highest value first. */
  ban: BanAdvice[]
  risk: BanAdvice[]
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
        chance: chances.get(use.champion.id) ?? 0,
        goodInto: picked.filter((enemy) => enemy.value! >= GOOD_INTO).length,
        outOf: picked.length,
        blind: { general: usually, foe: foe.picked ? null : countered(foe.seat.known), games: seen },
      },
    ]
  })
  const games = rows.reduce((sum, row) => sum + row.games, 0)
  const total = rows.reduce((sum, row) => sum + row.games * row.value, 0)
  // A champion to learn: what is missing without a game on it, and what a one-trick loses (ADR-0007).
  const learned = -NEW_CHAMPION - side.loses(0, 0)
  return rows
    .map((row): Option => {
      const played = games - row.games
      const missing = Math.max(0, FEW - played)
      const others = (total - row.games * row.value + missing * learned) / (played + missing)
      return { ...row, others, ahead: row.value - others }
    })
    .sort((a, b) => b.value - a.value || b.games - a.games || a.champion.name.localeCompare(b.champion.name))
}

/** spec: DRAFT-018 — for the open roles of ours. */
function earlyOf(picks: RoleAdvice[], foes: Foe[]): EarlyAdvice[] {
  if (picks.length < 2) return []
  const found = picks.flatMap(({ role, close }): EarlyAdvice[] => {
    const { picked } = foes.find((foe) => foe.role === role)!
    if (picked) return [{ role, when: 'answer', champion: picked, chance: null }]
    const [safest] = close
      .flatMap(({ champion, blind }) => ((blind.foe ?? blind.general) === null ? [] : [{ champion, chance: (blind.foe ?? blind.general)! }]))
      .toSorted((a, b) => a.chance - b.chance)
    const word = safest ? blindWord(safest.chance) : null
    return word ? [{ role, when: word === 'blind' ? 'early' : 'wait', ...safest! }] : []
  })
  const order = ['early', 'answer', 'wait']
  return found.toSorted((a, b) => order.indexOf(a.when) - order.indexOf(b.when) || (a.chance ?? 0) - (b.chance ?? 0))
}

/** The limits count for the numbers as they are shown, with one decimal. */
const atLeast = (value: number, limit: number) => round(value) >= limit

/** spec: DRAFT-012, DRAFT-013 */
function roleAdvice(seat: Seat, options: Option[], theirs: Seat[]): RoleAdvice {
  const known = options.filter((option) => option.known)
  const [top] = known
  const best = top && atLeast(top.ahead, AHEAD) ? top : null
  // Without an advice everything counts as close that is not clearly behind, so that nobody stands there alone.
  const near = best ? TIE : AHEAD
  /** The enemy of the lane has picked, or it is known what they probably take, and there is no number for it. */
  const lacksLane = ({ against }: Option) => against.some(({ role, picked, expected, value }) => role === seat.role && (picked !== null || expected) && value === null)
  return {
    role: seat.role,
    best,
    close: known.filter((option) => round(top!.value - option.value) < near),
    options,
    contested: best !== null && theirs.some(({ likely }) => likely.some(({ champion }) => champion.id === best.champion.id)),
    missing: !seat.side ? 'player' : options.length === 0 ? 'games' : null,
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

/** spec: DRAFT-009 to DRAFT-016, DRAFT-018, ADR-0009 */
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
  /** The open roles of one side, each against the five of the other. */
  const openOf = (own: typeof us, other: typeof us) => {
    const foes = foesOf(other)
    return own.seats.filter(({ role }) => !own.roles.has(role)).map((seat) => ({ seat, options: optionsOf(seat, foes, prepared) }))
  }
  const [ours, theirs] = [openOf(us, them), openOf(them, us)]
  const theirOpen = them.seats.filter(({ role }) => !them.roles.has(role))
  const picks = ours.map(({ seat, options }) => roleAdvice(seat, options, theirOpen))
  const bansOf = (side: 'us' | 'them') => game.log.flatMap((entry) => (entry.kind === 'ban' && entry.side === side ? [entry.champion === null ? null : championOf(entry.champion)] : []))

  return {
    next: nextStep(game),
    after: nextStep(game, 1),
    places: { us: places(us), them: places(them) },
    bans: { us: bansOf('us'), them: bansOf('them') },
    gone: goneBefore(fixture, number).map(championOf),
    picks,
    early: earlyOf(picks, foesOf(them)),
    ban: bansAgainst(theirs, LISTED.ban),
    risk: bansAgainst(ours, LISTED.risk),
    damage: { us: damageOf(us.picked, input.damage), them: damageOf(them.picked, input.damage) },
  }
}

/** The advice before anything is entered, for what is about the match and not about one game (DRAFT-008.S5). */
export function adviseBeforeDraft(input: Omit<AdviceInput, 'fixture' | 'number'>): DraftAdvice {
  const game = { number: 1, first: 'us' as const, result: null, log: [], roles: {}, notes: {} }
  const fixture: Fixture = { id: '', team: { id: null, name: '' }, date: '', league: 'alpine', withDraft: true, fearless: true, lineup: [], games: [game] }
  return adviseDraft({ ...input, fixture, number: 1 })
}
