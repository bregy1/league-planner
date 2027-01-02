// What the page "Maths" shows: per topic one worked example and the fixed numbers. spec: SET-018, SET-019
// Players and numbers are invented; every result comes from the functions the app itself calculates with.
import { AHEAD, adviseDraft, ELSE, HALF_LIFE as GUESS_HALF_LIFE, INTO_NUMBERS, KNOWN, LIKELY, LISTED, MATCHUP_PULL, matchupsOf, PAIR_PART, STRONG, WORTH_A_BAN, type AdviceInput } from './advice'
import { blindOf, blindRates, blindWord, counterChance, COUNTERED, ENOUGH as BLIND_ENOUGH, HIGHEST_OF_POOL, LIMITS, LUCK, POOL, PROTECT_FROM, spreadOf, USUAL } from './blind'
import { BEHIND, blindPicks } from './blindPick'
import { compareTeams, mean, MUCH, NEW_CHAMPION, ONE_TRICK, POINTS_PER_GAME, QUARTER, RANGE, sideOf, withoutStrength, WORTH, type CompareInput, type ComparePlayer } from './compare'
import { createCounters, edgeOf, mergeEdges, ownBase, POINTS, PULL_OWN, PULL_PUBLIC, SHARE, strengths, type ChampionStat, type StoredValue } from './counters'
import type { Fixture } from './fixture'
import { USUAL as GAME_USUAL, usualNumbers, valueOf, type GameNumber, type NumbersOfGame } from './game'
import { ANSWER, COUNTS_FROM, DAMAGE_PLAYED, DAMAGE_WORTH, EVEN, findGaps, LOOKED_UP, TYPICAL, WEAK, type GapSuggestion } from './gaps'
import { FEW_LANES, mixedLead, OWN_WEIGHT, type OwnLane } from './laneCounters'
import { CALL, ENOUGH as LANE_ENOUGH, laneState, laningOf, PULL as LANE_PULL, SHOVES, VOLATILE, type LaneSum } from './laning'
import type { Role } from './match'
import { leadOver } from './minutes'
import { CHANCE, chanceOf, decidingMoments, HELD, MOMENT, STORY, storyOf } from './moments'
import { arenaOf, arenaSizes, evenPlace, LABEL_GAMES, LAST, modesOf, percent as percentOfAll, type ModeGame } from './modes'
import { LEAD, leadIn } from './lanesOfGame'
import { callOf, ENOUGH_RANKS, guessLanes, LANE_GOLD, laneCall, laneWeight, liveLabels, middleRank, NEW_TO_IT, ONE_TRICK_LIVE, PER_TIER, SMITE, SPELL_LANES, stepsOf, SURE_LANE, TESTED, type LiveNumbers, type Plays, type Standing } from './live'
import { estimateOf, HALF_LIFE, NEW_DEDUCTION, newDeduction, PULL, startOf, weigh, type PoolMember } from './pool'
import { comparisonsOf, createSums, NIGHT, OFTEN, POINTS_A_GAME, resultOf, SWORD, WORTH_A_GUESS, type PlayMode } from './reality'
import { Z, type Game } from './stats'
import { STATEMENT_RULE } from './statements'
import { AGAINST, compareWithOpponents, gamesFor, LATELY, MOST_POINTS, opponentsMet, rounded, STRENGTH_RULE, STRENGTHS, USUAL_PART, workOnFirst, type LaneGame, type Measured } from './strengths'
import { answerTo, DUO_ALONE, FEW_PAIR, LABEL_PAIRS, LABEL_PULL, SURE, sureness, SYNERGY_HALF, workOut, type PairRecord } from './synergy'
import { FEW_IN_ROLE } from './team'
import { CARRY, DECIDES, ENOUGH as GAMES_ENOUGH, HABIT, LENGTH, PALE, percent as percentOf, SPLIT, statsOf, TEAM_LEAD, TOGETHER, USUAL as USUAL_SHARES, WINS_BY, type SideOfGame, type Tally, type TournamentGame } from './tournament'
import { ENOUGH, FEW, RATING_STEPS, TIE, type Champion } from './types'
import { CAN_CARRY, DRAKES, FIRST_DRAKE, LANES_WON } from './winCondition'

export const TOPICS = ['pool', 'counters', 'blind', 'gaps', 'bans', 'pick', 'lanes', 'synergies', 'strengths', 'game', 'moments', 'live', 'tournament', 'modes', 'reality'] as const
export type Topic = (typeof TOPICS)[number]

/**
 * How a number is shown. int: whole. one, two: so many digits. points, fine: in win rate points with a sign, one or two
 * digits. gold: a lead in gold, with a sign. wr: a win rate in percent. chance: 0 to 1, as percent. name: a champion.
 * verdict: the words of a ban. lane: words of the lane map. factor: as short as it is.
 * label: a champion label. sureness: the word for how sure a pair is. measure: what is compared with the lane opponent.
 * strength: whether that is a strength or a weakness. role: a lane. call, liveLabel: words of the live game.
 */
export type As = 'int' | 'one' | 'two' | 'points' | 'fine' | 'gold' | 'wr' | 'chance' | 'name' | 'verdict' | 'source' | 'blindWord' | 'lane' | 'factor' | 'label' | 'sureness' | 'measure' | 'strength' | 'laneLead' | 'role' | 'call' | 'liveLabel'
export interface Num {
  v: number | string
  as: As
}
/** One line of a worked example: what goes in, what comes out. */
export interface Step {
  id: string
  in: Record<string, Num>
  /** Two numbers for a range. */
  out: Num[]
}
export interface Example {
  champion: Champion
  steps: Step[]
}

const num =
  (as: As) =>
  (v: number | string): Num => ({ v, as })
const int = num('int')
const one = num('one')
const two = num('two')
const points = num('points')
const fine = num('fine')
const gold = num('gold')
const wr = num('wr')
const chance = num('chance')
const name = num('name')
const verdict = num('verdict')
const from = num('source')
const blindSaid = num('blindWord')
const lane = num('lane')
const step = (id: string, goes: Step['in'], ...out: Num[]): Step => ({ id, in: goes, out })

/** Fixed, so that the examples are the same on every day. */
const NOW = Date.UTC(2026, 11, 31)
const DAY = 24 * 60 * 60 * 1000
const ROLE: Role = 'MIDDLE'

const champion = (id: number, name: string): Champion => ({ id, name })
const AHRI = champion(103, 'Ahri')
const ORIANNA = champion(61, 'Orianna')
const SYNDRA = champion(134, 'Syndra')
const YASUO = champion(157, 'Yasuo')
const VIKTOR = champion(112, 'Viktor')
const ZED = champion(238, 'Zed')
const SYLAS = champion(517, 'Sylas')
const LEESIN = champion(64, 'Lee Sin')
const JINX = champion(222, 'Jinx')
const CAITLYN = champion(51, 'Caitlyn')
const DARIUS = champion(122, 'Darius')
const KAYLE = champion(10, 'Kayle')
const LULU = champion(117, 'Lulu')
const LEONA = champion(89, 'Leona')
const TRISTANA = champion(18, 'Tristana')
const PANTHEON = champion(80, 'Pantheon')
const VEX = champion(711, 'Vex')
const LISSANDRA = champion(127, 'Lissandra')
const CHAMPIONS = new Map([AHRI, ORIANNA, SYNDRA, YASUO, VIKTOR, ZED, SYLAS, LEESIN, JINX, CAITLYN].map((each) => [each.id, each]))

/** So many games on a champion, the wins first. All are invented. */
function games(of: Champion, count: number, wins: number, { daysAgo = 0, role = ROLE, against = null as Champion | null } = {}): Game[] {
  return Array.from({ length: count }, (_, i): Game => {
    const id = `${of.id}-${daysAgo}-${against?.id ?? 0}-${i}`
    return {
      ...{ id, matchId: id, accountId: 'example', queue: 'solo', patch: '16.24', startedAt: NOW - daysAgo * DAY, seconds: 1_800 },
      ...{ role, champion: of, opponent: against, win: i < wins, kills: 0, deaths: 0, assists: 0, cs: 0, vision: 0, gold: null },
    }
  })
}
const player = (id: string, played: Game[]): ComparePlayer => ({ id, name: id, me: false, substitute: false, accounts: [], games: played, mastery: new Map(), loading: false, lookedAt: NOW })

/** Of everybody: so many games of 200,000 are won. */
const stat = (of: Champion, percent: number, role: Role = ROLE): ChampionStat => ({ role, championId: of.id, games: 200_000, wins: 2_000 * percent })
const STATS = [stat(AHRI, 51), stat(ORIANNA, 50.4), stat(SYNDRA, 49), stat(YASUO, 49.6), stat(VIKTOR, 50.8), stat(LEESIN, 49.2, 'JUNGLE'), stat(JINX, 51.4, 'BOTTOM'), stat(CAITLYN, 49.4, 'BOTTOM')]
const strength = strengths(STATS)

const value = (of: Champion, against: Champion, games: number, edge: number, opponentRole: Role = ROLE): StoredValue => ({
  ...{ source: 'lolalytics', championId: of.id, role: ROLE, opponentId: against.id, opponentRole, games, edge, patch: '16.24' },
})

/** spec: SET-018 — the champion pool. */
function pool(): Example & { estimate: number; average: number } {
  const average = 52
  const played = [...games(AHRI, 20, 13), ...games(AHRI, 10, 4, { daysAgo: HALF_LIFE / DAY })]
  const weighted = weigh(played, NOW)
  const general = strength.of(AHRI.id, ROLE)!
  const start = startOf(average, played.length, general)
  const { estimate, range } = estimateOf(weighted.wins, weighted.games, average, played.length, general)
  const wins = played.filter(({ win }) => win).length
  return {
    champion: AHRI,
    estimate,
    average,
    steps: [
      step('weigh', { games: int(played.length), wins: int(wins), old: int(10), days: int(HALF_LIFE / DAY) }, one(weighted.wins), one(weighted.games)),
      step('strength', { rate: wr(51) }, fine(general)),
      step('new', { games: int(played.length) }, two(newDeduction(played.length))),
      step('start', { average: wr(average), strength: fine(general), new: two(newDeduction(played.length)) }, wr(start)),
      step('estimate', { wins: one(weighted.wins), games: one(weighted.games), pull: int(PULL), start: wr(start) }, wr(estimate)),
      step('range', { plain: wr((100 * wins) / played.length) }, wr(range[0]), wr(range[1])),
    ],
  }
}

/** spec: SET-018 — counters. The champion is that of the pool example, with its estimate. */
function counters(): Example {
  const { estimate, average } = pool()
  const [ours, theirs] = [strength.of(AHRI.id, ROLE)!, strength.of(SYNDRA.id, ROLE)!]
  const records = [
    { source: 'lolalytics' as const, games: 4_000, wins: 2_160 },
    { source: 'opgg' as const, games: 2_500, wins: 1_325 },
  ]
  const values = records.map(({ source, games, wins }): StoredValue => ({ ...value(AHRI, SYNDRA, games, edgeOf(games, wins, ours, theirs)), source }))
  const own = games(AHRI, 8, 6, { against: SYNDRA })
  const counted = createCounters({ games: own, average, values, strength, notes: [], champions: CHAMPIONS, now: NOW, results: 'with' })
  const [row] = counted.into([{ champion: AHRI, role: ROLE, games: 30, estimate }], SYNDRA)
  const { parts, total, share } = row!
  const merged = mergeEdges(values)!
  const larger = Math.max(...records.map(({ games }) => games))
  // spec: CNTR-019 — the tab "Lane", with the same 8 games.
  const lane = { games: 3_000, gold: 120, cs: null, xp: null }
  const mine = own.map((): OwnLane => ({ championId: AHRI.id, gold: 400, cs: null, xp: null }))
  return {
    champion: AHRI,
    steps: [
      ...records.map(({ source, games, wins }, i) => step('source', { source: from(source), wins: int(wins), games: int(games), expected: fine(ours - theirs) }, fine(values[i]!.edge))),
      step('merge', { games: int(larger), pull: int(PULL_PUBLIC) }, fine(mergeEdges(values, 0)!), fine(merged)),
      step('champion', { estimate: wr(estimate), average: wr(average) }, points(parts.champion!)),
      step('opponent', { enemy: name(SYNDRA.name), rate: wr(49) }, points(parts.opponent!)),
      step('own', { wins: int(row!.wins), games: int(own.length), base: wr(ownBase(estimate, theirs, merged)), share: int(share) }, points(parts.own!)),
      step('total', { average: wr(parts.average), champion: points(parts.champion!), opponent: points(parts.opponent!), matchup: points(parts.matchup!), own: points(parts.own!) }, wr(total!)),
      step('lane', { all: gold(lane.gold), games: int(lane.games), mine: gold(400), own: int(mine.length), weight: int(OWN_WEIGHT) }, gold(mixedLead(lane, mine, 'gold')!)),
    ],
  }
}

/** The labels that matter in the example, as the app has them. */
export const GAP_LABELS: Record<string, readonly string[]> = {
  Ahri: ['damage-magic', 'ranged', 'mobile', 'burst'],
  Syndra: ['damage-magic', 'ranged', 'burst', 'afar', 'antidive'],
  Zed: ['damage-physical', 'melee', 'mobile', 'burst', 'snowball'],
  Yasuo: ['damage-physical', 'melee', 'mobile'],
  Viktor: ['damage-magic', 'ranged', 'area'],
  Sylas: ['damage-magic', 'melee'],
  Orianna: ['damage-magic', 'ranged', 'area'],
  Tristana: ['damage-physical', 'ranged', 'snowball'],
  Pantheon: ['damage-physical', 'melee', 'snowball'],
  Vex: ['damage-magic', 'ranged', 'burst', 'antidive'],
  Lissandra: ['damage-magic', 'ranged', 'control-strong', 'antidive'],
}

/** spec: POOL-014, POOL-015 — a pool of Ahri alone, with the estimate of the pool example, and a lane of ten. */
function gaps(): Example {
  const { estimate, average } = pool()
  const shares: [Champion, number][] = [[ZED, 9], [SYNDRA, 9], [YASUO, 8], [VIKTOR, 7], [SYLAS, 6], [ORIANNA, 6], [TRISTANA, 5], [VEX, 4], [PANTHEON, 3], [LISSANDRA, 3]]
  const lane = shares.map(([champion, share]) => ({ champion, share, winRate: 50 }))
  const edges: [Champion, Champion, number][] = [
    ...([[SYNDRA, 0.8], [VIKTOR, 1.6], [ORIANNA, 1.3], [TRISTANA, 2], [VEX, 1.2], [PANTHEON, 1.1], [LISSANDRA, 1.4], [ZED, -1.5], [YASUO, -0.8], [SYLAS, -1.1]] as const).map(([enemy, edge]): [Champion, Champion, number] => [AHRI, enemy, edge]),
    ...[[PANTHEON, ZED, 2.1], [PANTHEON, SYLAS, 1.4], [VEX, ZED, 1.2], [VEX, YASUO, 2.3], [LISSANDRA, YASUO, 1.5]] as [Champion, Champion, number][],
  ]
  // So many games are behind them that they count in full.
  const values = edges.map(([of, against, edge]) => value(of, against, 1e9, edge))
  const own = games(AHRI, 10, 6, { against: SYNDRA })
  const { into } = createCounters({ games: own, average, values, strength, notes: [], champions: CHAMPIONS, now: NOW, results: 'with' })
  const ahri = { champion: AHRI, role: ROLE, games: 30, estimate }
  const labels = new Map([AHRI, ...lane.map(({ champion }) => champion)].map(({ id, name }) => [id, new Set(GAP_LABELS[name])]))
  const labelsOf = (id: number) => labels.get(id)!
  const found = findGaps({ role: ROLE, lane, own: [{ ...ahri, standing: 'counts' }], into, labels: labelsOf })
  const { parts } = into([ahri], SYNDRA)[0]!
  const { best } = found.opponents.find(({ champion }) => champion.id === SYNDRA.id)!
  const [first, next] = found.suggestions as [GapSuggestion, GapSuggestion]
  const [typical] = found.typical
  const open = found.opponents.filter(({ state }) => state === 'open')
  // Each open opponent with each champion of the lane that is good into it.
  const beating = open.flatMap(({ champion }) => into(lane.map((each) => ({ ...ahri, champion: each.champion })), champion).filter(({ parts }) => (parts.matchup ?? 0) >= ANSWER))
  const often = (ids: number[]) => ids.filter((id) => labelsOf(id).has(typical!)).length / ids.length
  const ad = lane.filter(({ champion }) => labelsOf(champion.id).has('damage-physical')).reduce((all, { share }) => all + share, 0)
  return {
    champion: AHRI,
    steps: [
      step('answer', { enemy: name(SYNDRA.name), matchup: points(parts.matchup!), own: points(parts.own!) }, points(best!.edge)),
      step('expect', { even: wr(EVEN) }, wr(best!.total)),
      step('open', { a: name(open[0]!.champion.name), b: name(open[1]!.champion.name), c: name(open[2]!.champion.name) }, wr(found.openShare)),
      step('typical', { pairs: int(beating.length), share: chance(often(beating.map(({ champion }) => champion.id))), lane: chance(often(lane.map(({ champion }) => champion.id))) }, num('label')(typical!)),
      step('damage', { share: wr(ad), limit: int(DAMAGE_PLAYED) }, int(DAMAGE_WORTH)),
      step('first', { who: name(first.champion.name), a: name(first.answers[0]!.champion.name), b: name(first.answers[1]!.champion.name), share: one(first.share), damage: int(DAMAGE_WORTH), labels: one(TYPICAL.worth * first.labels.length) }, one(first.points)),
      step('next', { who: name(next.champion.name), a: name(next.answers[0]!.champion.name), share: one(next.share), labels: one(TYPICAL.worth * next.labels.length) }, one(next.points)),
    ],
  }
}

/** spec: SET-018 — blind picks, as on SCR-blind. */
function blind(): Example {
  const { estimate, average } = pool()
  const lane: [Champion, number, number][] = [
    [SYNDRA, 6_000, 1.6],
    [ZED, 5_000, -2.4],
    [YASUO, 4_000, 0.4],
    [VIKTOR, 3_000, -0.3],
    [ORIANNA, 3_000, 1.4],
    [SYLAS, 2_000, -1.6],
  ]
  const picks = [
    { champion: LEESIN, role: 'JUNGLE' as Role },
    { champion: JINX, role: 'BOTTOM' as Role },
  ]
  const values = [...lane.map(([against, games, edge]) => value(AHRI, against, games, edge)), value(AHRI, LEESIN, 5_000, 0.9, 'JUNGLE'), value(AHRI, JINX, 4_000, -0.4, 'BOTTOM')]
  const found = blindOf(values)(AHRI.id, ROLE)
  const spread = spreadOf(lane.map(([, games, edge]) => ({ games, points: edge })))!
  const general = strength.of(AHRI.id, ROLE)!
  const single = counterChance(spread.mean, spread.variance)
  const member: PoolMember = { champion: AHRI, role: ROLE, games: 30, estimate }
  const [row] = blindPicks({ role: ROLE, picks, champions: [AHRI], pool: [member], average, games: [], strength, blind: blindOf(values), matchup: matchupsOf(values), loaded: new Set([AHRI.id]) }).mine
  const width = Math.sqrt(spread.variance)
  return {
    champion: AHRI,
    steps: [
      step('matchups', { count: int(lane.length), games: int(spread.games), worst: points(Math.min(...lane.map(([, , edge]) => edge))), best: points(Math.max(...lane.map(([, , edge]) => edge))) }, fine(spread.mean)),
      step('seen', { mean: fine(spread.mean) }, two(spread.seen)),
      step('luck', { luck: int(LUCK), count: int(lane.length), games: int(spread.games) }, two(spread.luck)),
      step('spread', { seen: two(spread.seen), luck: two(spread.luck) }, two(width)),
      step('single', { mean: fine(spread.mean), spread: two(width), limit: int(COUNTERED) }, chance(single)),
      step('pool', { single: chance(single), pool: int(POOL) }, chance(found.general!), blindSaid(blindWord(found.general) ?? 'ok')),
      step('picked', { strength: fine(general), mean: fine(spread.mean), factor: two(HIGHEST_OF_POOL), spread: two(width) }, wr(blindRates(general, found, []).blind!)),
      step('you', { estimate: wr(estimate), average: wr(average), strength: fine(general) }, points(row!.own!)),
      step('into', { one: name(LEESIN.name), first: points(row!.into[0]!), two: name(JINX.name), second: points(row!.into[1]!) }, points(row!.sum)),
      step('total', { picked: wr(row!.blind!), own: points(row!.own!), into: points(row!.sum) }, wr(row!.total!)),
    ],
  }
}

/** spec: SET-018 — bans. The first lines are Face-off, the last one is the draft. */
function bans(): Example {
  const them = player('them', [...games(YASUO, 24, 17), ...games(SYNDRA, 10, 5), ...games(VIKTOR, 6, 3)])
  const us = player('us', [...games(AHRI, 20, 11), ...games(ORIANNA, 10, 5)])
  const values = [
    value(AHRI, YASUO, 5_000, -1.8),
    value(ORIANNA, YASUO, 4_000, -0.9),
    value(AHRI, SYNDRA, 6_000, 1.2),
    value(ORIANNA, SYNDRA, 4_000, 0.4),
    value(AHRI, VIKTOR, 3_000, 1.5),
    value(ORIANNA, VIKTOR, 3_000, 0.2),
  ]
  const input: CompareInput = { lanes: [{ role: ROLE, them, us, choice: { them: [], us: [] } }], gone: new Set(), values, strength, champions: CHAMPIONS, now: NOW }
  const lane = compareTeams(input).lanes.find(({ role }) => role === ROLE)!
  const side = sideOf(them, ROLE, input, true)
  const [first, ...rest] = [YASUO, SYNDRA, VIKTOR].map((of) => {
    const theirs = lane.theirs.find(({ champion }) => champion.id === of.id)!
    const best = theirs.answers.find(({ few }) => !few)!
    return { ...theirs, estimate: side.estimates.get(of.id)!, best, answer: withoutStrength(best.total, strength.of(of.id, ROLE)) }
  })
  const ban = first!.ban!
  const [others, otherAnswers] = [mean(rest, (each) => each.estimate), mean(rest, (each) => each.answer)]
  const fixture: Fixture = {
    ...{ id: '', team: { id: null, name: '' }, date: '2026-12-31', league: 'alpine', withDraft: true, fearless: false, lineup: [] },
    games: [{ number: 1, first: 'us', result: null, log: [], roles: {} }],
  }
  const draft = adviseDraft({ ...input, ...advised(fixture), lanes: [{ role: ROLE, us, them }] }).ban.find(({ champion }) => champion.id === YASUO.id)!
  return {
    champion: YASUO,
    steps: [
      step('theirs', { wins: int(first!.wins), games: int(first!.games) }, wr(first!.estimate)),
      step('trick', { share: chance(first!.games / side.gamesInRole), games: int(side.gamesInRole) }, points(-side.loses(SYNDRA.id, rest[0]!.games))),
      step('others', { one: name(SYNDRA.name), first: wr(rest[0]!.estimate), two: name(VIKTOR.name), second: wr(rest[1]!.estimate) }, wr(others)),
      step('better', { theirs: wr(first!.estimate), others: wr(others) }, points(ban.betterOnIt)),
      step('answer', { ours: name(first!.best.champion.name), total: wr(first!.best.total) }, wr(first!.answer)),
      step('harder', { others: wr(otherAnswers), answer: wr(first!.answer) }, points(ban.harderForUs)),
      step('value', { share: chance(first!.share), better: points(ban.betterOnIt), harder: points(ban.harderForUs) }, points(ban.value)),
      step('word', { low: points(ban.low), high: points(ban.high), share: chance(first!.share) }, verdict(ban.verdict)),
      step('draft', { chance: chance(draft.chance), ahead: points(draft.value / draft.chance) }, points(draft.value)),
    ],
  }
}

/** What the draft needs besides the players and the numbers. */
const advised = (fixture: Fixture): Omit<AdviceInput, 'lanes' | 'values' | 'strength' | 'champions' | 'now'> => ({ fixture, number: 1, damage: new Map(), ownResults: true })

/** spec: SET-018 — the advice for a pick. */
function pick(): Example {
  const us = player('us', [...games(AHRI, 30, 19), ...games(ORIANNA, 20, 9), ...games(SYNDRA, 12, 5)])
  const bot = player('them', [...games(JINX, 18, 10, { role: 'BOTTOM' }), ...games(CAITLYN, 9, 4, { role: 'BOTTOM' })])
  const values = [
    ...[[AHRI, 1.4, 0.9, 0.5, -0.2], [ORIANNA, -0.6, 0.3, -0.4, 0.1], [SYNDRA, 0.2, -0.5, -0.3, 0.2]].flatMap(([of, ...edges]) => {
      const [yasuo, leesin, jinx, caitlyn] = edges as number[]
      const own = of as Champion
      return [value(own, YASUO, 5_000, yasuo!), value(own, LEESIN, 6_000, leesin!, 'JUNGLE'), value(own, JINX, 7_000, jinx!, 'BOTTOM'), value(own, CAITLYN, 7_000, caitlyn!, 'BOTTOM')]
    }),
  ]
  const fixture: Fixture = {
    ...{ id: '', team: { id: null, name: '' }, date: '2026-12-31', league: 'alpine', withDraft: true, fearless: false, lineup: [] },
    games: [
      {
        ...{ number: 1, first: 'them', result: null },
        // Two picks of theirs, and one of ours that the candidates go more or less well with.
        log: [
          ...[YASUO, LEESIN].map(({ id }) => ({ kind: 'pick' as const, side: 'them' as const, champion: id })),
          { kind: 'pick' as const, side: 'us' as const, champion: SYLAS.id },
        ],
        roles: { [YASUO.id]: ROLE, [LEESIN.id]: 'JUNGLE', [SYLAS.id]: 'JUNGLE' },
      },
    ],
  }
  const paired: Record<number, number> = { [AHRI.id]: 0.4, [SYNDRA.id]: -0.2 }
  const synergy = { pair: (of: number) => (of in paired ? { points: paired[of]!, byLabels: false } : null), labels: () => new Set<string>(), off: new Set<never>(), rules: [] }
  const advice = adviseDraft({ ...advised(fixture), synergy, lanes: [{ role: ROLE, us, them: null }, { role: 'BOTTOM', us: null, them: bot }], values, strength, champions: CHAMPIONS, now: NOW })
  const role = advice.picks.find((each) => each.role === ROLE)!
  const option = role.options.find(({ champion }) => champion.id === AHRI.id)!
  const against = (of: Role) => option.against.find(({ role }) => role === of)!.value!
  const likely = advice.places.them.find((place) => place.role === 'BOTTOM')!.likely
  return {
    champion: AHRI,
    steps: [
      step('plays', { wins: int(option.wins), games: int(option.games) }, points(option.plays!)),
      step('strong', { rate: wr(51) }, points(option.strong)),
      step('lane', { enemy: name(YASUO.name) }, points(against(ROLE))),
      step('jungle', { enemy: name(LEESIN.name) }, points(against('JUNGLE'))),
      step('open', { one: name(likely[0]!.champion.name), first: chance(likely[0]!.chance), two: name(likely[1]!.champion.name), second: chance(likely[1]!.chance) }, points(against('BOTTOM'))),
      step('pair', { ally: name(SYLAS.name) }, points(option.together[0]!.value)),
      step('value', { plays: points(option.plays!), strong: points(option.strong), lane: points(against(ROLE)), jungle: points(against('JUNGLE')), bot: points(against('BOTTOM')), pair: points(option.together[0]!.value) }, points(option.value)),
      step('others', {}, points(option.others)),
      step('ahead', { value: points(option.value), others: points(option.others) }, points(option.ahead)),
      step('call', { ahead: points(option.ahead), needed: one(AHEAD) }, name(role.best?.champion.name ?? '')),
    ],
  }
}

/** spec: SET-018.S6 — one lane of the map in the draft, and what it is worth. */
function lanes(): Example {
  const [ours, theirs] = [
    { championId: DARIUS.id, role: 'TOP', games: 80, won: 34, lost: 16, ahead: 250 },
    { championId: KAYLE.id, role: 'TOP', games: 60, won: 8, lost: 24, ahead: -240 },
  ] satisfies [LaneSum, LaneSum]
  // All tops of 4,000 matches. Every lane that is won clearly is lost clearly by somebody.
  const all = { games: 8_000, won: 1_440, lost: 1_440, ahead: 0 }
  const rest = (key: keyof typeof all) => all[key] - ours[key] - theirs[key]
  const sums: LaneSum[] = [ours, theirs, { championId: 0, role: 'TOP', games: rest('games'), won: rest('won'), lost: rest('lost'), ahead: rest('ahead') }]
  const laning = laningOf(sums, new Map([[KAYLE.id, new Set(['scales'] as const)]]))
  const found = laneState(laning, 'TOP', { TOP: DARIUS.id }, { TOP: KAYLE.id })
  const [mine, other] = [ours, theirs].map(({ championId }) => laning.value(championId, 'TOP')) as [ReturnType<typeof laning.value>, ReturnType<typeof laning.value>]
  const chances = found.chance!
  const seen = (id: string, of: Champion, sum: LaneSum, value: number) =>
    step(id, { champion: name(of.name), won: int(sum.won), lost: int(sum.lost), games: int(sum.games), pull: int(LANE_PULL.won) }, points((100 * (sum.won - sum.lost)) / sum.games), points(100 * value))
  return {
    champion: DARIUS,
    steps: [
      seen('value', DARIUS, ours, mine.diff!),
      seen('value', KAYLE, theirs, other.diff!),
      step('difference', { ours: points(100 * mine.diff!), theirs: points(100 * other.diff!) }, points(found.difference!)),
      step('often', { games: int(all.games / 2) }, chance(laning.often.TOP)),
      step('split', { often: chance(laning.often.TOP), difference: points(found.difference!) }, chance(chances.us / 100), chance(chances.them / 100)),
      step('call', { gap: int(chances.us - chances.them), hard: int(CALL.hard) }, lane(`call.${found.call}`)),
      step('prio', { ours: points(mine.ahead!), theirs: points(other.ahead!) }, lane(`shoves.${found.shoves.value}`)),
      step('label', { champion: name(KAYLE.name) }, lane(`outscales.${found.outscales.value}`)),
      step('worth', {}, wr(LANES_WON[0])),
    ],
  }
}

/** spec: SET-018.S7 — one pair of champions, and against another pair. */
function synergies(): Example {
  const labelsOf = new Map([
    [JINX.id, 'late'],
    [LULU.id, 'protect'],
  ])
  const strong = new Map([
    [JINX.id, 1.4],
    [LULU.id, 0.8],
  ])
  const pair = (a: number, b: number, games: number, percent: number): PairRecord => ({ a, b, games, wins: (games * percent) / 100, patch: '' })
  // Three more pairs with the same two labels, of champions that are neither strong nor weak.
  const more = [1, 2, 3].map((id) => pair(id, id, 4_000, 50.6))
  const found = workOut({
    records: [pair(JINX.id, LULU.id, 3_000, 54), ...more],
    lane: ['BOTTOM', 'UTILITY'],
    strength: (id) => strong.get(id) ?? 0,
    labels: (id) => new Set([labelsOf.get(id) ?? '', ...(id <= 3 ? ['late', 'protect'] : [])]),
  })
  const own = found.list.find(({ a }) => a === JINX.id)!
  const into = [
    [0.8, -0.4],
    [1.2, 0.6],
  ] as const
  const answer = answerTo([JINX.id, LULU.id], [CAITLYN.id, LEONA.id], own.together, (_, mine, __, theirs) => into[mine][theirs])
  const won = (100 * own.wins) / own.games
  return {
    champion: JINX,
    steps: [
      step('expected', { one: name(JINX.name), first: points(strong.get(JINX.id)!), two: name(LULU.name), second: points(strong.get(LULU.id)!) }, wr(own.expected)),
      step('seen', { won: wr(won), games: int(own.games), expected: wr(own.expected) }, points(own.seen)),
      step('labels', { pairs: int(more.length + 1), one: num('label')('late'), other: num('label')('protect') }, points(own.byLabels)),
      step('share', { games: int(own.games), half: int(SYNERGY_HALF) }, chance(own.share)),
      step('together', { labels: points(own.byLabels), share: chance(own.share), seen: points(own.seen) }, points(own.together)),
      step('sure', { chance: chance(own.chance) }, num('sureness')(sureness(own.chance, own.games))),
      step('draft', {}, points(Math.min(PAIR_PART, own.together))),
      step('answer', { one: name(CAITLYN.name), other: name(LEONA.name), a: points(into[0][0]), b: points(into[0][1]), c: points(into[1][0]), d: points(into[1][1]) }, points(answer.answer)),
      step('total', { answer: points(answer.answer), together: points(answer.together) }, points(answer.total)),
    ],
  }
}

/** spec: SET-018 — one measure, from a single game to what it is worth, and one opponent. */
function ownStrengths(): Example {
  const nothing: Measured = { laneWon: null, earlyTakedowns: null, cs10: null, soloKills: null, cs: null, vision: null, controlWards: null, wardsCleared: null, deaths: null, killShare: null, dragons: null, voidMonsters: null, barons: null, teamDragons: null, teamEarly: null, teamBarons: null, wardsPlaced: null }
  // 80 games against eight opponents in turn. Of the first one's ten, two are won, and of the others about half.
  const opponents = [ZED, AHRI, ORIANNA, SYNDRA, YASUO, SYLAS, LULU, CAITLYN]
  const swing = (i: number, size: number) => size * [-1, 0.6, -0.3, 0.9, 0, -0.7, 0.5][i % 7]!
  const played = Array.from({ length: 80 }, (_, i): LaneGame => {
    const at = i % opponents.length
    const turn = (i - at) / opponents.length
    return {
      ...{ win: at === 0 ? turn < 2 : (turn + at) % 2 === 0, seconds: 1_800, champion: VIKTOR, opponent: opponents[at]!, gold: null },
      mine: { ...nothing, cs10: Math.round(75 + swing(i, 9)), vision: Math.round(25 + swing(i, 6)) },
      theirs: { ...nothing, cs10: Math.round(80 + swing(i + 3, 9)), vision: Math.round(28 + swing(i + 2, 6)) },
    }
  })
  const of = (some: LaneGame[], measure = 'cs10') => compareWithOpponents(some, ROLE).find((row) => row.measure === measure)!
  const rows = compareWithOpponents(played, ROLE)
  const [cs, vision, single] = [of(played), of(played, 'vision'), of(played.slice(0, 1))]
  const { points: perSwing, spread } = STRENGTHS.cs10
  const first = workOnFirst(rows, played.length, { role: ROLE, all: null, roles: [] })
  const zed = opponentsMet(played).worst.find(({ champion }) => champion.id === ZED.id)!
  return {
    champion: VIKTOR,
    steps: [
      step('game', { mine: int(single.mine!), theirs: int(single.theirs!), spread: one(spread[ROLE]!) }, fine(single.distance!)),
      step('average', { games: int(cs.games), mine: one(cs.mine!), theirs: one(cs.theirs!) }, fine(cs.distance!)),
      step('range', { errors: one(STRENGTH_RULE.errors) }, fine(cs.range![0]), fine(cs.range![1])),
      step('level', { level: two(STRENGTH_RULE.level) }, ...[true, false].map((win) => fine(of(played.filter((game) => game.win === win)).distance!))),
      step('verdict', { games: int(STRENGTH_RULE.games), distance: two(STRENGTH_RULE.distance) }, num('strength')(cs.verdict)),
      step('worth', { distance: fine(cs.distance!), points: one(perSwing) }, points(cs.worth!)),
      step('first', { cs: points(cs.worth!), vision: points(vision.worth!) }, num('measure')(first.kind === 'weaknesses' ? first.measures[0]! : '')),
      step('against', { enemy: name(ZED.name), wins: int(zed.wins), losses: int(zed.losses), pull: int(AGAINST.pull) }, int(zed.points)),
    ],
  }
}

/** spec: SET-018.S9 — the numbers of one game, and what is usual. */
function oneGame(): Example {
  const numbers = (some: Partial<Record<GameNumber, number>>) =>
    ({ gold: 0, cs: 0, csLead: 0, damage: 0, kills: 0, deaths: 0, assists: 0, soloKills: 0, dead: 0, turrets: 0, epics: 0, taken: 0, blocked: 0, control: 0, vision: 0, wards: 0, cleared: 0, controlWards: 0, help: 0, ...some })
  const played = (seconds: number, mine: Partial<Record<GameNumber, number>>, rest: Partial<Record<GameNumber, number>>): NumbersOfGame => ({
    seconds,
    players: [{ number: 1, side: 100, role: ROLE, numbers: numbers(mine) }, { number: 2, side: 100, role: null, numbers: numbers(rest) }],
  })
  const [mine, rest] = [{ gold: 13_200, damage: 25_700, kills: 9, assists: 8 }, { gold: 41_800, kills: 16 }]
  const game = played(1_860, mine, rest)
  const me = game.players[0]!
  const before = [11_900, 10_400, 12_700, 9_800, 13_500, 11_100, 12_200, 10_800]
  const { gold: usual } = usualNumbers(before.map((gold) => ({ game: played(1_800, { gold }, {}), number: 1 })))
  const average = usual.total!.value!
  const others = { number: 3, side: 200, role: null, numbers: numbers({}) }
  const course = { times: [15 * 60_000], players: [5_900, 20_700, 25_400].map((gold, i) => ({ number: i + 1, gold: [gold], xp: [0], cs: [0], level: [0] })) }
  const lane = { mine: 5_900, theirs: 4_700 }
  const at15 = leadOver({ ...game, players: [...game.players, others] }, me, course, 'gold', 'teams')[0]!
  return {
    champion: VIKTOR,
    steps: [
      step('minute', { gold: int(mine.gold), minutes: int(game.seconds / 60) }, int(valueOf(game, me, 'gold', 'minute')!)),
      step('share', { gold: int(mine.gold), team: int(mine.gold + rest.gold) }, chance(valueOf(game, me, 'gold', 'share')! / 100)),
      step('kp', { kills: int(mine.kills), assists: int(mine.assists), team: int(mine.kills + rest.kills) }, chance(valueOf(game, me, 'kp')! / 100)),
      step('perGold', { damage: int(mine.damage), gold: int(mine.gold) }, two(valueOf(game, me, 'perGold')!)),
      step('usual', { games: int(usual.total!.games), low: int(Math.min(...before)), high: int(Math.max(...before)) }, int(average)),
      step('difference', { gold: int(mine.gold), usual: int(average) }, gold(mine.gold - Math.round(average))),
      step('lead', { ours: int(at15.mine), theirs: int(at15.theirs) }, gold(at15.lead)),
      step('lane', { mine: int(lane.mine), theirs: int(lane.theirs), far: int(LEAD.MIDDLE.far) }, num('laneLead')(leadIn('MIDDLE', lane.mine - lane.theirs))),
    ],
  }
}

/** A game that is nearly lost, until one fight at Baron turns it. spec: SET-018.S15 */
function momentsOfGame(): Example {
  const leads = [0, 0, 0, -100, -100, -200, -300, -300, -400, -400, -500, -500, -2_000, -2_100, -3_400, -3_300, -3_200, -3_100, -3_000, -1_500, -1_400, -1_300, -1_200, -1_000, -800, 900, 2_600, 2_700, 2_900, 3_000, 5_200, 5_600, 8_000]
  const game = leads.map((lead, minute) => ({ at: minute * 60_000, mine: lead, theirs: 0, lead }))
  const found = decidingMoments(game)
  const fight = found.find(({ end }) => end === 26 * 60_000)!
  const [from, to] = [fight.start, fight.end].map((at) => at / 60_000) as [number, number]
  const before = fight.lead - fight.gold
  const early = [6, 8] as const
  const story = storyOf(game, found, true)!
  return {
    champion: LEESIN,
    steps: [
      step('before', { lead: gold(before), minute: int(from) }, chance(fight.before)),
      step('after', { lead: gold(fight.lead), minute: int(to) }, chance(fight.after)),
      step('moved', { before: chance(fight.before), after: chance(fight.after), gold: gold(fight.gold) }, points(100 * (fight.after - fight.before))),
      step('early', { gold: gold(fight.gold), from: int(early[0]), to: int(early[1]) }, points(100 * (chanceOf(fight.lead, early[1]) - chanceOf(before, early[0])))),
      step('found', { minutes: int(leads.length - 1), least: int(100 * MOMENT.least) }, int(found.length)),
      step('snowball', { minute: int(story.minute), moment: int(story.snowball! + 1) }, int(story.minute)),
      step('thrown', { minute: int(story.lost!.minute), least: chance(STORY.thrown) }, chance(story.lost!.chance)),
    ],
  }
}

/** Nine games of an invented team, from five of its players to what it is known for. */
function tournamentGames(): Example {
  const roles = ['TOP', 'JUNGLE', 'MIDDLE', 'BOTTOM', 'UTILITY'] as const
  const usual = roles.map((role) => USUAL_SHARES.damage[role])
  const game = (i: number): TournamentGame => {
    const [win, lead, baron, alone] = [i < 6, i < 7, i < 5, i < 6]
    const half = (ours: boolean): SideOfGame => ({
      win: ours === win,
      players: roles.map((role, at) => ({
        ...{ role, championId: ours && role === 'BOTTOM' ? JINX.id : 0, kills: 3, vision: 30 },
        gold: 5_000 + (ours && lead && at > 2 ? 620 : 0),
        damage: 1_000 * (ours ? [20, 13, 24, 35, 8] : usual)[at]!,
        turrets: 100 * (ours ? [44, 8, 18, 25, 5] : [33, 10, 23, 29, 5])[at]!,
        alone: Number(ours && alone && role === 'TOP'),
      })),
      objectives: {
        dragon: { taken: ours ? 1 : 2, first: !ours },
        horde: { taken: 3, first: ours },
        riftHerald: { taken: Number(ours), first: ours },
        tower: { taken: 6, first: ours },
        baron: { taken: Number(ours === baron), first: ours === baron },
        champion: { taken: 15, first: ours },
      },
      bans: [],
    })
    return { riotId: `${i}`, startedAt: i, seconds: 1_900, side: 'blue', us: half(true), them: half(false), minutes: 'stored' }
  }
  const games = Array.from({ length: 9 }, (_, i) => game(i))
  const stats = statsOf(games, (champion) => champion === JINX.id)
  const bot = (side: SideOfGame) => side.players.slice(3).reduce((all, { gold }) => all + gold!, 0)
  const five = (side: SideOfGame) => side.players.reduce((all, { gold }) => all + gold!, 0)
  const { us, them } = games[0]!
  const lane = stats.lanes.find(({ lane }) => lane === 'BOTTOM')!
  const drakes = stats.objectives.find(({ objective }) => objective === 'dragon')!
  const baron = stats.decides.find(({ what }) => what === 'baron')!
  const top = stats.split.rows.find(({ role }) => role === 'TOP')!
  const carry = stats.carry.rows.find(({ role }) => role === 'BOTTOM')!
  const rate = ({ won, games }: Tally) => chance(won / games)
  return {
    champion: JINX,
    steps: [
      step('lane', { mine: int(bot(us)), theirs: int(bot(them)), from: int(LEAD.BOTTOM.ahead) }, num('laneLead')(leadIn('BOTTOM', bot(us) - bot(them)))),
      step('lanes', { ahead: int(lane.ahead), even: int(lane.even), behind: int(lane.behind) }, chance(lane.ahead / stats.known)),
      step('objective', { taken: int(drakes.taken), all: int(drakes.all) }, chance(drakes.taken / drakes.all)),
      step('gold', { ours: int(five(us)), theirs: int(five(them)), from: int(TEAM_LEAD) }, gold(five(us) - five(them))),
      step('baron', { won: int(baron.with.won), games: int(baron.with.games), otherWon: int(baron.without.won), otherGames: int(baron.without.games) }, rate(baron.with), rate(baron.without)),
      step('alone', { games: int(top.games), all: int(stats.split.of), usual: int(USUAL_SHARES.alone.TOP) }, points(percentOf(top.games, stats.split.of) - USUAL_SHARES.alone.TOP)),
      step('turrets', { share: int(Math.round(top.turrets!)), usual: int(USUAL_SHARES.turrets.TOP) }, points(top.turrets! - USUAL_SHARES.turrets.TOP)),
      step('carry', { share: int(Math.round(carry.damage)), usual: int(USUAL_SHARES.damage.BOTTOM), all: int(stats.carry.of) }, int(carry.games)),
    ],
  }
}

/** Syndra with Barrier: mostly played in mid, but the spell says bot. */
function liveGame(): Example {
  const [FLASH, TELEPORT, HEAL, BARRIER] = [4, 12, 7, 21] as const
  const plays: Plays = new Map<number, Partial<Record<Role, number>>>([
    [DARIUS.id, { TOP: 1_000 }],
    [LEESIN.id, { JUNGLE: 1_000 }],
    [YASUO.id, { MIDDLE: 600, BOTTOM: 400 }],
    [SYNDRA.id, { MIDDLE: 900, BOTTOM: 100 }],
    [LEONA.id, { UTILITY: 1_000 }],
  ])
  const syndra = { championId: SYNDRA.id, spells: [BARRIER, FLASH] }
  const team = [{ championId: DARIUS.id, spells: [FLASH, TELEPORT] }, { championId: LEESIN.id, spells: [SMITE, FLASH] }, { championId: YASUO.id, spells: [FLASH, TELEPORT] }, syndra, { championId: LEONA.id, spells: [FLASH, HEAL] }]
  const [mid, bot] = (['MIDDLE', 'BOTTOM'] as const).map((role) => one(laneWeight(syndra, role, plays)))
  const { role, chance: sure } = guessLanes(team, plays)![3]!
  const [matchup, lead] = [-1.2, 180]
  const diamond = (division: string, points: number): Standing => ({ tier: 'DIAMOND', division, points, wins: null, losses: null })
  const master: Standing = { tier: 'CHALLENGER', division: 'I', points: 640, wins: null, losses: null }
  const middle = middleRank([diamond('IV', 20), diamond('III', 75), diamond('II', 0), diamond('I', 30), master])!
  const labelOf = (more: Partial<LiveNumbers>) => num('liveLabel')(liveLabels({ standings: null, level: null, mastery: null, ...more }, 'solo', middle)[0]!.kind)
  const main = { champion: 240_000, all: 400_000 }
  const fresh = { champion: 1_200, all: 400_000 }
  return {
    champion: SYNDRA,
    steps: [
      step('spell', { mid: chance(0.9), bot: chance(0.1), spellMid: int(SPELL_LANES[BARRIER]!.MIDDLE), spellBot: int(SPELL_LANES[BARRIER]!.BOTTOM) }, mid!, bot!),
      step('lane', { ways: int(120) }, num('role')(role), chance(sure)),
      step('call', { matchup: points(matchup), gold: gold(lead), points: one(RATING_STEPS.even), won: int(LANE_GOLD) }, num('call')(callOf(laneCall(matchup, lead)))),
      step('trick', { points: int(main.champion), all: int(main.all), share: chance(main.champion / main.all) }, labelOf({ mastery: main })),
      step('lobby', { lp: int(master.points), steps: one(stepsOf(master) - middle), tier: int(PER_TIER) }, labelOf({ standings: { solo: master } })),
      step('new', { points: int(fresh.champion), limit: int(NEW_TO_IT) }, labelOf({ mastery: fresh })),
    ],
  }
}

/** 15 normals, 12 ARAM and 8 Arena games beside 30 ranked ones. */
function otherModes(): Example {
  const base = (i: number) => ({
    ...{ id: `${i}`, matchId: `${i}`, accountId: 'example', patch: '16.24', startedAt: NOW, role: null, opponent: null },
    ...{ champion: AHRI, win: i % 2 === 0, kills: 6, deaths: 4, assists: 8, cs: 0, vision: 0, gold: null },
  })
  const of = (queue: ModeGame['queue'], i: number, more: Partial<ModeGame> = {}): ModeGame => ({ ...base(i), queue, seconds: 1_200, place: null, teams: 0, partners: [], ...more })
  const places = [1, 2, 2, 3, 4, 4, 5, 6]
  const games = [
    ...Array.from({ length: 15 }, (_, i) => of('normal', i, { seconds: 1_680 })),
    ...Array.from({ length: 12 }, (_, i) => of('aram', 100 + i, { champion: i < 7 ? AHRI : YASUO })),
    ...places.map((place, i) => of('arena', 200 + i, { place, win: place <= 3, teams: 6, partners: [AHRI, YASUO] })),
  ]
  const ranked = Array.from({ length: 30 }, (_, i): Game => ({ ...base(300 + i), queue: 'solo', seconds: 1_800 }))
  const { rows, seconds, ranked: beside, labels, arena } = modesOf(games, ranked, (id) => (id === AHRI.id ? ['ranged'] : []))!
  const hours = (value: number) => one(value / 3_600)
  const size = arenaSizes(arena)[0]!
  const { all } = arenaOf(arena, size, null)
  const [label] = labels
  return {
    champion: AHRI,
    steps: [
      step('time', { normals: hours(rows.normal.seconds), aram: hours(rows.aram.seconds), arena: hours(rows.arena.seconds) }, hours(seconds)),
      step('share', { hours: hours(seconds), ranked: hours(beside!.seconds) }, chance(seconds / (seconds + beside!.seconds))),
      step('label', { games: int(label!.games), won: int(label!.wins) }, wr(percentOfAll(label!.wins, label!.games))),
      step('upper', { games: int(all.games), upper: int(all.upper), to: int(size.teams / 2), teams: int(size.teams) }, chance(all.upper / all.games)),
      step('place', { sum: int(places.reduce((sum, place) => sum + place, 0)), games: int(all.games) }, one(all.place)),
      step('even', { teams: int(size.teams) }, one(evenPlace(size.teams))),
    ],
  }
}

/** 120 ranked games and 80 of ARAM, and mastery points from many more. */
function realityCheck(): Example {
  const sums = createSums()
  const play = (mode: PlayMode, games: number, seconds: number) => {
    for (let i = 0; i < games; i++) sums.add({ id: `${mode}-${i}`, mode, startedAt: NOW - i * DAY, seconds, people: [], players: [{ account: 'example', champion: AHRI, win: true, gold: 10_500 }] })
  }
  play('solo', 120, 1_800)
  play('aram', 80, 1_200)
  const { games, modes, life, numbers } = resultOf(sums.result(NOW, { example: 600_000 })!, ['example'])!
  const sum = (name: 'time' | 'gold') => numbers.find((each) => each.name === name)!.sum
  const [solo, aram] = modes
  const hours = (seconds: number) => one(seconds / 3_600)
  const average = one(sum('time') / games / 60)
  return {
    champion: AHRI,
    steps: [
      step('time', { ranked: int(solo!.games), rankedHours: hours(solo!.seconds), aram: int(aram!.games), aramHours: hours(aram!.seconds) }, hours(sum('time'))),
      step('average', { hours: hours(sum('time')), games: int(games) }, average),
      step('games', { points: int(life!.points), each: int(POINTS_A_GAME) }, int(life!.games)),
      step('life', { games: int(life!.games), minutes: average }, hours(life!.seconds)),
      step('days', { hours: hours(life!.seconds) }, one(life!.seconds / 86_400)),
      step('share', { hours: hours(sum('time')), all: hours(life!.seconds) }, chance(sum('time') / life!.seconds)),
      step('swords', { gold: int(sum('gold')), price: int(SWORD) }, int(comparisonsOf('gold', sum('gold')).swords!)),
    ],
  }
}

export const EXAMPLES: Record<Topic, () => Example> = { pool, counters, blind, gaps, bans, pick, lanes, synergies, strengths: ownStrengths, game: oneGame, moments: momentsOfGame, live: liveGame, tournament: tournamentGames, modes: otherModes, reality: realityCheck }

/** measured: tested with stored matches. study: from a study, ours or another. judgement: chosen. */
export type Sure = 'measured' | 'study' | 'judgement'
export interface Fixed {
  id: string
  /** As the app calculates with them, by the names the text uses. */
  values: Record<string, Num>
  sure: Sure
}
const fix = (id: string, sure: Sure, values: Fixed['values']): Fixed => ({ id, sure, values })
const whole = (values: readonly number[]) => values.map((v) => int(v))
/** By role, as a, b, c and so on. */
const shares = (values: readonly number[]) => Object.fromEntries(values.map((v, i) => ['abcde'[i]!, int(v)]))

const pull = fix('pull', 'measured', { a: int(PULL) })
const age = fix('age', 'judgement', { a: int(HALF_LIFE / DAY) })
const fresh = fix('new', 'study', { a: int(NEW_DEDUCTION.points), b: int(NEW_DEDUCTION.half) })
const listed = fix('listed', 'judgement', { a: two(100 * SHARE) })
const tie = fix('tie', 'judgement', { a: int(TIE) })
const pairs = fix('pairs', 'judgement', { a: int(PAIR_PART) })
const part = USUAL_PART[ROLE]!
const [share1, share2] = whole(ONE_TRICK.share.map((each) => 100 * each))
const [role1, role2] = whole(ONE_TRICK.gamesInRole)
const [other1, other2] = whole(ONE_TRICK.otherGames)

/** spec: SET-019 */
export const FIXED: Record<Topic, Fixed[]> = {
  pool: [pull, age, fresh, fix('range', 'judgement', { a: int(Math.round(100 * (2 * normal(Z) - 1))) })],
  counters: [
    fix('public', 'judgement', { a: int(PULL_PUBLIC) }),
    fix('own', 'judgement', { a: int(PULL_OWN) }),
    pull,
    listed,
    fix('top', 'judgement', { a: int(ENOUGH) }),
    fix('laneOwn', 'judgement', { a: int(OWN_WEIGHT) }),
    fix('laneThin', 'judgement', { a: int(FEW_LANES) }),
    tie,
  ],
  blind: [
    fix('countered', 'judgement', { a: int(-COUNTERED) }),
    fix('seven', 'judgement', { a: int(POOL) }),
    fix('enough', 'judgement', { a: int(BLIND_ENOUGH) }),
    fix('usual', 'judgement', { a: int(USUAL) }),
    fix('words', 'judgement', { a: int(LIMITS.blind), b: int(LIMITS.wait) }),
    fix('behind', 'judgement', { a: int(BEHIND) }),
  ],
  gaps: [
    fix('gapAnswer', 'judgement', { a: points(ANSWER), b: int(EVEN) }),
    fix('gapCounts', 'judgement', { a: int(COUNTS_FROM) }),
    fix('gapPoints', 'judgement', { a: int(DAMAGE_WORTH), b: one(TYPICAL.worth) }),
    fix('gapDamage', 'judgement', { a: int(DAMAGE_PLAYED) }),
    fix('gapTypical', 'judgement', { a: int(TYPICAL.share), b: one(TYPICAL.times), c: int(TYPICAL.pairs), d: int(TYPICAL.most) }),
    fix('gapWeak', 'judgement', { a: int(WEAK) }),
    fix('gapLoaded', 'judgement', { a: int(LOOKED_UP) }),
    listed,
  ],
  bans: [
    fix('trick', 'judgement', { a: int(ONE_TRICK.loses) }),
    fix('ramps', 'judgement', { a: share1!, b: share2!, c: role1!, d: role2!, e: other1!, f: other2! }),
    fix('mastery', 'study', { a: int(POINTS_PER_GAME) }),
    fix('learn', 'study', { a: int(NEW_CHAMPION), b: int(FEW) }),
    fix('spread', 'judgement', { a: int(RANGE.enough), b: int(RANGE.few), c: int(FEW_IN_ROLE) }),
    fix('verdict', 'judgement', { a: int(WORTH), b: int(100 * QUARTER), c: int(100 * MUCH) }),
    fix('banList', 'judgement', { a: int(LISTED.ban), b: int(WORTH_A_BAN) }),
    fix('chance', 'measured', { a: int(GUESS_HALF_LIFE / DAY), b: int(ELSE) }),
    fix('op', 'judgement', { a: int(STRONG.winRate), b: int(STRONG.most), c: int(PULL_PUBLIC) }),
    fix('protect', 'judgement', { a: int(WORTH_A_BAN), b: int(PROTECT_FROM.JUNGLE), c: int(PROTECT_FROM.UTILITY) }),
    fix('comp', 'measured', { a: int(WORTH_A_BAN), b: int(INTO_NUMBERS), c: int(100 * LIKELY) }),
  ],
  pick: [
    fix('ahead', 'measured', { a: one(AHEAD) }),
    tie,
    fix('known', 'judgement', { a: int(KNOWN.games), b: int(KNOWN.fewGames), c: int(KNOWN.mastery) }),
    pairs,
    fix('matchups', 'study', { a: int(MATCHUP_PULL.lane), b: int(MATCHUP_PULL.botSupport), c: int(MATCHUP_PULL.jungle), d: int(MATCHUP_PULL.other) }),
    fix('chance', 'measured', { a: int(GUESS_HALF_LIFE / DAY), b: int(ELSE) }),
    pull,
  ],
  lanes: [
    fix('lanePull', 'measured', { a: int(LANE_PULL.won) }),
    fix('laneFew', 'judgement', { a: int(LANE_ENOUGH) }),
    fix('laneCall', 'judgement', { a: int(CALL.winning), b: int(CALL.hard) }),
    fix('shoves', 'measured', { a: int(SHOVES) }),
    fix('volatile', 'measured', { a: num('factor')(VOLATILE.TOP!), b: num('factor')(VOLATILE.BOTTOM!) }),
    fix('lanesWon', 'measured', { a: int(LANES_WON[0]), b: int(LANES_WON[1]), c: int(LANES_WON[2]) }),
    fix('drakes', 'measured', { a: int(DRAKES[2]), b: int(DRAKES[3]), c: int(DRAKES[4]) }),
    fix('firstDrake', 'measured', { a: num('factor')(FIRST_DRAKE.weights.BOTTOM), b: num('factor')(FIRST_DRAKE.weights.JUNGLE), c: num('factor')(FIRST_DRAKE.weights.MIDDLE) }),
    fix('carry', 'judgement', { a: int(CAN_CARRY) }),
  ],
  synergies: [
    fix('synHalf', 'study', { a: int(SYNERGY_HALF) }),
    fix('synFour', 'measured', { a: num('factor')(0.5) }),
    fix('synLabels', 'judgement', { a: int(LABEL_PAIRS), b: int(LABEL_PULL) }),
    fix('synSure', 'judgement', { a: chance(SURE.solid), b: chance(SURE.leaning) }),
    fix('synFew', 'judgement', { a: int(FEW_PAIR) }),
    pairs,
    fix('synDuo', 'judgement', { a: int(DUO_ALONE) }),
  ],
  strengths: [
    fix('strRule', 'measured', { a: int(STRENGTH_RULE.games), b: two(STRENGTH_RULE.distance), c: two(STRENGTH_RULE.level) }),
    fix('strSolo', 'measured', { a: int(gamesFor('soloKills')) }),
    fix('strWords', 'measured', { a: int(STATEMENT_RULE.games), b: num('factor')(STATEMENT_RULE.errors) }),
    fix('strProbably', 'measured', { a: int(STATEMENT_RULE.probably.games), b: num('factor')(STATEMENT_RULE.probably.errors) }),
    fix('strPart', 'measured', { a: one(rounded(100 * part.dragons, 1)), b: one(rounded(100 * part.early, 1)), c: one(rounded(100 * part.barons, 1)) }),
    fix('strRange', 'measured', { a: num('factor')(STRENGTH_RULE.errors) }),
    fix('strSwing', 'measured', { a: one(STRENGTHS.cs10.spread[ROLE]!) }),
    fix('strPoints', 'measured', { a: one(STRENGTHS.cs10.points) }),
    fix('strMost', 'judgement', { a: int(MOST_POINTS) }),
    fix('strLately', 'judgement', { a: int(LATELY.games), b: num('factor')(LATELY.errors) }),
    fix('strMet', 'judgement', { a: int(AGAINST.games), b: int(AGAINST.pull), c: int(AGAINST.gold) }),
  ],
  game: [
    fix('gameUsual', 'judgement', { a: int(GAME_USUAL.games), b: int(GAME_USUAL.from) }),
    fix('gameLane', 'judgement', { a: int(LEAD.MIDDLE.ahead), b: int(LEAD.MIDDLE.far), c: int(LEAD.BOTTOM.ahead), d: int(LEAD.BOTTOM.far) }),
  ],
  moments: [
    fix('dmChance', 'measured', { a: one(CHANCE.steep), b: int(CHANCE.early) }),
    fix('dmHeld', 'measured', { a: chance(HELD.given[2]!), b: chance(HELD.won[2]!), c: chance(HELD.given[4]!), d: chance(HELD.won[4]!) }),
    fix('dmMoment', 'judgement', { a: int(100 * MOMENT.least), b: int(MOMENT.longest), c: int(MOMENT.most), d: chance(MOMENT.edge) }),
    fix('dmStart', 'judgement', { a: int(MOMENT.from), b: int(STORY.start) }),
    fix('dmThrown', 'judgement', { a: chance(STORY.thrown) }),
  ],
  live: [
    fix('lvTested', 'measured', { a: int(TESTED.lanes), b: int(TESTED.teams) }),
    fix('lvSpell', 'measured', { a: int(SPELL_LANES[21]!.BOTTOM), b: int(SPELL_LANES[12]!.MIDDLE), c: int(SPELL_LANES[12]!.TOP) }),
    fix('lvSure', 'judgement', { a: chance(SURE_LANE) }),
    fix('lvMatchup', 'judgement', { a: one(RATING_STEPS.even) }),
    fix('lvGold', 'judgement', { a: int(LANE_GOLD) }),
    fix('lvTrick', 'judgement', { a: chance(ONE_TRICK_LIVE.share), b: int(ONE_TRICK_LIVE.points) }),
    fix('lvLobby', 'judgement', { a: int(PER_TIER), b: int(ENOUGH_RANKS) }),
    fix('lvNew', 'judgement', { a: int(NEW_TO_IT) }),
  ],
  tournament: [
    fix('tnTogether', 'judgement', { a: int(TOGETHER) }),
    fix('tnEnough', 'judgement', { a: int(GAMES_ENOUGH), b: int(PALE) }),
    fix('tnHabit', 'judgement', { a: int(HABIT.often), b: int(HABIT.seldom), c: int(HABIT.over) }),
    fix('tnGold', 'judgement', { a: int(LEAD.MIDDLE.ahead), b: int(LEAD.BOTTOM.ahead), c: int(TEAM_LEAD) }),
    fix('tnLength', 'judgement', { a: int(LENGTH.short / 60), b: int(LENGTH.long / 60) }),
    fix('tnWins', 'judgement', { a: int(WINS_BY.ahead), b: int(WINS_BY.behind), c: int(WINS_BY.gap), d: int(WINS_BY.comeback) }),
    fix('tnDecides', 'judgement', { a: int(DECIDES.with), b: int(DECIDES.without), c: int(DECIDES.anyway) }),
    fix('tnDamage', 'measured', shares(Object.values(USUAL_SHARES.damage))),
    fix('tnTurrets', 'measured', shares(Object.values(USUAL_SHARES.turrets))),
    fix('tnAlone', 'measured', shares(Object.values(USUAL_SHARES.alone))),
    fix('tnSplit', 'judgement', { a: int(SPLIT.alone), b: int(SPLIT.turrets) }),
    fix('tnCarry', 'judgement', { a: int(CARRY.above), b: int(CARRY.often), c: int(CARRY.seldom) }),
  ],
  modes: [
    fix('moLabel', 'judgement', { a: int(LABEL_GAMES) }),
    fix('moLast', 'judgement', { a: int(LAST) }),
  ],
  reality: [
    fix('rcPoints', 'study', { a: int(POINTS_A_GAME) }),
    fix('rcGuess', 'judgement', { a: int(Math.round(100 * (WORTH_A_GUESS - 1))) }),
    fix('rcNight', 'judgement', { a: int(NIGHT) }),
    fix('rcOften', 'judgement', { a: int(OFTEN) }),
    fix('rcSword', 'judgement', { a: int(SWORD) }),
  ],
}

/** The numbers that follow from the maths itself and are no choice. */
export const BY_MATHS = { points: POINTS, luck: LUCK, highest: HIGHEST_OF_POOL }

/** The share of a normal distribution below z. */
function normal(z: number): number {
  const t = 1 / (1 + 0.2316419 * z)
  const tail = Math.exp((-z * z) / 2) * 0.3989423 * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))))
  return 1 - tail
}
