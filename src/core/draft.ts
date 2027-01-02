// The questions of a draft, answered from both teams side by side. spec: DRAFT, ADR-0007
import type { DraftAdvice } from './advice'
import { GOOD_ANSWER, round, type ComparePlayer } from './compare'
import type { Role } from './match'
import { heldLast } from './pool'
import { FEW, type Game } from './stats'
import type { Answer, ComparisonPage, Lane, OurChampion, TheirChampion } from './team'
import { TIE, type Champion, type Held } from './types'

/** spec: DRAFT-001.S1 — in the order in which they are offered. */
export const QUESTIONS = ['ban', 'pair', 'counter', 'first', 'thin', 'lose', 'left'] as const
export type Question = (typeof QUESTIONS)[number]

/** spec: DRAFT-002 */
export const PAIRS = { bot: ['BOTTOM', 'UTILITY'], mid: ['JUNGLE', 'MIDDLE'], top: ['TOP', 'JUNGLE'] } as const satisfies Record<string, readonly [Role, Role]>
export type PairId = keyof typeof PAIRS
export const PAIR_IDS = Object.keys(PAIRS) as PairId[]

/** From so many matchup points on a lane is good, and from the opposite on hard. */
export const CLEAR_LANE = 2

/** Who plays a role, with all games of the player. */
export interface Playing {
  role: Role
  them: ComparePlayer | null
  us: ComparePlayer | null
}

/** Two champions that two players had on one side. */
export interface PlayedPair {
  champions: [Champion, Champion]
  games: number
  wins: number
}

/** The win rate by which pairs are ordered: with few games it is pulled towards one half. spec: SCOUT-030.S1, DRAFT-008 */
export const pulled = ({ games, wins }: Pick<PlayedPair, 'games' | 'wins'>) => (wins + FEW) / (games + 2 * FEW)

export const FACT_KINDS = [
  ...(['one', 'unknown', 'fresh', 'offRole', 'noAnswer', 'duo', 'lose', 'practised', 'strong', 'away', 'wide', 'lost', 'won'] as const),
  ...(['safe', 'shared', 'bench', 'early', 'late'] as const),
] as const
export type FactKind = (typeof FACT_KINDS)[number]

/** Something worth knowing about the match. The screen makes the sentences. spec: DRAFT-008 */
export interface Fact {
  kind: FactKind
  about: 'them' | 'us' | 'both'
  /** The picture. Null when no champion of the player is known. */
  face: Champion | null
  /** All in the order in which the sentences name them. Written as "Name (Role)" (DRAFT-008). */
  players: { name: string; role: Role | null }[]
  champions: Champion[]
  roles: Role[]
  /** From 0 to 1. */
  shares: number[]
  numbers: number[]
  /** Which second sentence, for those that have several. `answer` and `planB` name `ours`. */
  means: 'ban' | 'maybeBan' | 'answer' | 'planB' | 'none' | null
  ours: Champion[]
  /** Whose details open with a click, and with which champion (DRAFT-008.S3). Null: it is about nobody alone, or about somebody without a role. */
  who: { side: 'them' | 'us'; role: Role; player: string; champion: number | null } | null
}

type Lanes = Pick<ComparisonPage, 'lanes'>

/**
 * Marks what the player of the app does not want, in the role they play: their champions, also those known by mastery
 * alone, and the same ones as answers to those of the opponent. No number changes, only which answer is the best and
 * which are close to it.
 * spec: DRAFT-022, POOL-012.S6
 */
export const withHeld = (lanes: Lane[], held: ReadonlyMap<number, Held>): Lane[] =>
  lanes.map((lane) => {
    if (!lane.us?.me) return lane
    const marked = <Use extends { champion: Champion }>(uses: Use[]) => uses.map((use) => ({ ...use, held: held.get(use.champion.id) }))
    const theirs = lane.theirs.map((use) => {
      const answers = marked(use.answers)
      const best = answers.find((answer) => !answer.held)
      return { ...use, answers: answers.map((answer) => ({ ...answer, tie: answer !== best && !answer.few && !answer.held && round(best!.total - answer.total) < TIE })) }
    })
    return { ...lane, us: { ...lane.us, onlyMastery: marked(lane.us.onlyMastery), elsewhere: marked(lane.us.elsewhere) }, ours: marked(lane.ours), theirs }
  })

/** Champions of ours that are left and played enough to be judged. */
export const knownOurs = ({ us, ours }: Lane): (OurChampion & { estimate: number })[] =>
  us?.stage === 'games' ? ours.flatMap((use) => (use.gone || use.few || use.estimate === null ? [] : [{ ...use, estimate: use.estimate }])) : []
/** What they have left, the most played first. Empty until their games are there. */
export const leftOfThem = ({ them, theirs }: Lane): TheirChampion[] => (them?.stage === 'games' ? theirs.filter(({ gone }) => !gone) : [])
/** The answers of the lane that are no guess and that we want, the best first. spec: DRAFT-022.S1, POOL-012.S6 */
const sureAnswers = ({ answers }: TheirChampion) => answers.filter(({ few, held }) => !few && !held)
export const bestAnswer = (use: TheirChampion): Answer | undefined => sureAnswers(use)[0]
/** The best first. The one with the highest total can be another one, because it also counts how well it is played. */
export const goodAnswers = (use: TheirChampion) => sureAnswers(use).filter(({ known, matchup }) => known && matchup! >= GOOD_ANSWER)
/** Everything we can play is hard against it. */
export function isHopeless(use: TheirChampion): boolean {
  const sure = sureAnswers(use)
  return sure.length > 0 && sure.every(({ known, matchup }) => known && matchup! <= -CLEAR_LANE)
}

/** A matchup that nobody knows counts as 0, as in the total. */
const points = ({ matchup }: { matchup: number | null }) => matchup ?? 0
const byName = (a: Champion, b: Champion) => a.name.localeCompare(b.name)

export interface PairRow {
  champions: [Champion, Champion]
  /** Mean of both own estimates, in percent. */
  own: number
  /** Mean of both matchups. */
  lane: number
  /** Something is known about both matchups. */
  known: boolean
  total: number
  /** Less than 2 points behind the best one. */
  tie: boolean
  /** Null when they never played it on one side. */
  together: PlayedPair | null
  /** The player of the app does not want the champion that would be theirs. spec: DRAFT-022 */
  held?: Held
}

export interface PairAnswer {
  roles: readonly [Role, Role]
  /** For each of the two roles: what the opponent has left, and which one counts. Null when nothing is known. */
  against: { choice: Champion[]; foe: Champion | null }[]
  /** The best first. */
  rows: PairRow[]
}

/** spec: DRAFT-002 — `wanted`: the champions chosen for their two players, by role. */
export function pairsOf({ lanes, pairs }: Pick<ComparisonPage, 'lanes' | 'pairs'>, id: PairId, wanted: Partial<Record<Role, number>>): PairAnswer {
  const roles = PAIRS[id]
  const two = roles.map((role) => {
    const lane = lanes.find((each) => each.role === role)!
    const choice = lane.theirs.filter(({ gone }) => !gone).map(({ champion }) => champion)
    return { ours: knownOurs(lane), choice, foe: choice.find((champion) => champion.id === wanted[role]) ?? choice[0] ?? null }
  })
  const taken = new Set(two.map(({ foe }) => foe?.id))
  const rows: PairRow[] = []
  for (const a of two[0]!.ours) {
    for (const b of two[1]!.ours) {
      if (a.champion.id === b.champion.id || taken.has(a.champion.id) || taken.has(b.champion.id)) continue
      const lanesOf = [a, b].map(({ against }, i) => against.find(({ champion }) => champion.id === two[i]!.foe?.id))
      const own = round((a.estimate + b.estimate) / 2)
      const lane = round(lanesOf.reduce((sum, pair) => sum + (pair ? points(pair) : 0), 0) / 2)
      const played = pairs[id].find(({ champions: [x, y] }) => x.id === a.champion.id && y.id === b.champion.id)
      rows.push({
        ...{ champions: [a.champion, b.champion], own, lane, total: round(own + lane), tie: false, together: played ?? null },
        known: lanesOf.every((pair) => pair?.known === true),
        held: a.held ?? b.held,
      })
    }
  }
  rows.sort(
    (a, b) =>
      b.total - a.total ||
      (b.together?.games ?? 0) - (a.together?.games ?? 0) ||
      byName(a.champions[0], b.champions[0]) ||
      byName(a.champions[1], b.champions[1]),
  )
  return {
    roles,
    against: two.map(({ choice, foe }) => ({ choice, foe })),
    // spec: DRAFT-022.S1
    rows: heldLast(rows).map((row, i, [first]) => ({ ...row, tie: i > 0 && !row.held && round(first!.total - row.total) < TIE })),
  }
}

/**
 * Games two players had on one side. A match has one side that wins, so the same result means the same side.
 * `roles` limits it to games in these roles.
 */
export function sharedGames(a: Game[], b: Game[], roles?: readonly [Role, Role]): [Game, Game][] {
  const others = new Map(b.map((game) => [game.matchId, game]))
  return a.flatMap((game): [Game, Game][] => {
    const other = others.get(game.matchId)
    const fits = other && other.win === game.win && (!roles || (game.role === roles[0] && other.role === roles[1]))
    return fits ? [[game, other]] : []
  })
}

/** spec: DRAFT-002.S3 */
export function playedTogether(playing: Pick<Playing, 'role' | 'us'>[]): Record<PairId, PlayedPair[]> {
  const gamesOf = (wanted: Role) => playing.find(({ role }) => role === wanted)?.us?.games ?? []
  const of = (id: PairId) => {
    const roles = PAIRS[id]
    const found = new Map<string, PlayedPair>()
    for (const [a, b] of sharedGames(gamesOf(roles[0]), gamesOf(roles[1]), roles)) {
      const key = `${a.champion.id} ${b.champion.id}`
      const pair = found.get(key) ?? { champions: [a.champion, b.champion], games: 0, wins: 0 }
      found.set(key, { ...pair, games: pair.games + 1, wins: pair.wins + Number(a.win) })
    }
    return [...found.values()].sort((a, b) => b.games - a.games || b.wins - a.wins)
  }
  return Object.fromEntries(PAIR_IDS.map((id) => [id, of(id)])) as Record<PairId, PlayedPair[]>
}

/** A game with this champion on the other side. */
export interface GameAgainst {
  gameId: string
  championId: number
}

/** One of our players on one champion, in games with a champion of theirs on the other side. */
export interface Met {
  role: Role
  player: string
  champion: Champion
  foe: number
  games: number
  wins: number
  /** spec: DRAFT-022 */
  held?: Held
}
/** spec: DRAFT-003.S1 */
const MET = 5

/** spec: DRAFT-003 — `met`: the games with these champions on the other side. */
export function resultsAgainst(playing: Pick<Playing, 'role' | 'us'>[], met: GameAgainst[]): Met[] {
  const played = new Map(
    playing.flatMap(({ role, us }) => (us?.games ?? []).flatMap((game) => (game.role === role ? [[game.id, { role, player: us!.name, game }] as const] : []))),
  )
  const found = new Map<string, Met>()
  for (const { gameId, championId } of met) {
    const one = played.get(gameId)
    if (!one) continue
    const { role, player, game } = one
    const key = `${role} ${game.champion.id} ${championId}`
    const result = found.get(key) ?? { role, player, champion: game.champion, foe: championId, games: 0, wins: 0 }
    found.set(key, { ...result, games: result.games + 1, wins: result.wins + Number(game.win) })
  }
  return [...found.values()].filter(({ games }) => games >= MET)
}

/** spec: DRAFT-003, DRAFT-022.S1 — who else has done well against it, with what is left. Each counts against their own average (ADR-0007). */
export function helpAgainst({ lanes, met }: Pick<ComparisonPage, 'lanes' | 'met'>, role: Role, foe: number): Met[] {
  const useOf = (each: Met) => lanes.find((lane) => lane.role === each.role)?.ours.find(({ champion, gone }) => champion.id === each.champion.id && !gone)
  const value = ({ role, games, wins }: Met) => {
    const usual = lanes.find((lane) => lane.role === role)!.us!.average / 100
    return (wins + FEW * usual) / (games + FEW) - usual
  }
  return heldLast(
    met
      .flatMap((each) => {
        const use = each.foe === foe && each.role !== role ? useOf(each) : undefined
        return use ? [{ ...each, held: use.held }] : []
      })
      .sort((a, b) => value(b) - value(a) || b.games - a.games || byName(a.champion, b.champion)),
  )
}

/** One of our champions before its opponent has picked. All values are those of the advice (ADR-0009). */
export interface FirstPick {
  role: Role
  player: string
  champion: Champion
  games: number
  /** The part of the player: how well it is played, and how strong it is in general. */
  own: number
  /** The part of the matchups, against all five. */
  matchups: number
  value: number
  ahead: number
  /** The worst known one of the lane. Null when no matchup is known. */
  worst: { champion: Champion; matchup: number } | null
  /** So many of their champions are hard for it, out of so many we know something about. */
  hard: number
  of: number
  /** spec: DRAFT-022 */
  held?: Held
}

/**
 * spec: DRAFT-004, DRAFT-022.S1 — the known champions, the furthest ahead first. A role is left out when its opponent has picked,
 * or has no games yet. The worst case comes from the lane, which has what the opponent has left.
 */
export function firstPicks({ picks, places }: Pick<DraftAdvice, 'picks' | 'places'>, { lanes }: Lanes): FirstPick[] {
  const found = picks
    .flatMap(({ role, options }) => {
      const lane = lanes.find((each) => each.role === role)
      const player = places.us.find((place) => place.role === role)?.player
      const theirs = new Set(lane ? leftOfThem(lane).map(({ champion }) => champion.id) : [])
      if (!lane || !player || theirs.size === 0 || places.them.some((place) => place.role === role && place.champion)) return []
      return options
        .filter(({ known }) => known)
        .map(({ champion, games, plays, strong, against, value, ahead, held }): FirstPick => {
          const rows = lane.ours.find((use) => use.champion.id === champion.id)?.against ?? []
          const known = rows
            .filter((pair) => pair.known && theirs.has(pair.champion.id))
            .toSorted((a, b) => points(a) - points(b) || byName(a.champion, b.champion))
          const [worst] = known
          return {
            ...{ role, player: player.name, champion, games, value: round(value), ahead: round(ahead) },
            own: round((plays ?? 0) + strong),
            matchups: round(against.reduce((sum, enemy) => sum + (enemy.value ?? 0), 0)),
            worst: worst ? { champion: worst.champion, matchup: points(worst) } : null,
            hard: known.filter((pair) => points(pair) <= -CLEAR_LANE).length,
            of: known.length,
            held,
          }
        })
    })
    .sort((a, b) => b.ahead - a.ahead || b.value - a.value || byName(a.champion, b.champion))
  return heldLast(found)
}

export interface Thin {
  role: Role
  player: string
  /** The most played champion that is left. Null when none is, or without a game in the role. */
  top: TheirChampion | null
  gamesInRole: number
  /** Champions with 10 games or more. */
  known: number
  /** Part of the games we have a good answer to, from 0 to 1. Null when nothing is known about ours against them. */
  answered: number | null
  /** Little is known about this player. */
  few: boolean
}

/** spec: DRAFT-005 — the one with the least to choose from first. */
export function thinOf({ lanes }: Lanes): Thin[] {
  return lanes
    .flatMap((lane): Thin[] => {
      const { them } = lane
      if (!them || them.stage === 'mastery') return []
      const uses = leftOfThem(lane)
      const isKnown = uses.some(({ answers }) => answers.some(({ few, known }) => !few && known))
      return [
        {
          ...{ role: lane.role, player: them.name, top: uses[0] ?? null, gamesInRole: them.gamesInRole, few: them.few },
          known: uses.filter(({ few }) => !few).length,
          answered: isKnown ? uses.reduce((sum, use) => sum + (goodAnswers(use).length > 0 ? use.share : 0), 0) : null,
        },
      ]
    })
    .sort((a, b) => Number(a.few) - Number(b.few) || a.known - b.known || (b.top?.share ?? 1) - (a.top?.share ?? 1))
}

export interface Left {
  role: Role
  /** `held`: also left, but not wanted by the player of the app, so they do not count. spec: DRAFT-022.S1 */
  us: { player: string; champions: Champion[]; held?: { champion: Champion; held: Held }[] } | null
  them: { player: string; champions: Champion[] } | null
}

/** spec: DRAFT-007 — by role. Null where nobody plays, or the games are still to come. */
export function leftOf({ lanes }: Lanes): Left[] {
  return lanes.map((lane) => {
    const named = (uses: { champion: Champion }[]) => uses.map(({ champion }) => champion)
    const ours = knownOurs(lane)
    const held = ours.flatMap(({ champion, held }) => (held ? [{ champion, held }] : []))
    return {
      role: lane.role,
      us: lane.us && lane.us.stage !== 'mastery' ? { player: lane.us.name, champions: named(ours.filter((use) => !use.held)), ...(held.length > 0 && { held }) } : null,
      them: lane.them && lane.them.stage !== 'mastery' ? { player: lane.them.name, champions: named(leftOfThem(lane).filter(({ few }) => !few)) } : null,
    }
  })
}
/** The one of ours with the fewest left. */
export const fewestLeft = (rows: Left[]) => rows.flatMap(({ us }) => us ?? []).toSorted((a, b) => a.champions.length - b.champions.length)[0]
