// One team before the draft, or two of them side by side: what they bring, how they win, and what each player can play. spec: SCOUT-025 to SCOUT-030
import { adviseBeforeDraft, LIKELY, matchupsOf, type DraftAdvice, type MatchupOf, type Option } from './advice'
import { compareTeams, round, type CompareInput, type ComparePlayer } from './compare'
import { CLEAR_LANE, playedTogether, pulled, sharedGames, type Fact, type PlayedPair } from './draft'
import { factsByQuestion, factsOf, type FactInput, type FactQuestion } from './facts'
import { ROLES, type Role } from './match'
import { LANE_AHEAD, LEADS, planOf, type Ahead, type FoundPlan, type PlanSide, type Who } from './plan'
import { reasonsBefore, type EarlyReason } from './reasons'
import { FEW } from './stats'
import type { ComparisonPage, Lane, TeamMatch } from './team'
import { BRINGS, type Brings, type Trait, type Traits } from './traits'
import type { Champion } from './types'

type Side = 'us' | 'them'

/** A chosen team with everybody in their place. */
export interface TeamToAnalyse {
  own: boolean
  /** The five roles, and who could play them. */
  playing: { role: Role; player: ComparePlayer | null; choice: { id: string; name: string }[] }[]
  /** Everybody else: substitutes, and those whose role is not known yet. */
  bench: FactInput['bench']
}

export interface AnalysisInput extends Pick<CompareInput, 'values' | 'strength' | 'champions' | 'now'> {
  /** One or two, in the order in which they are shown (SCOUT-025.S3). */
  teams: TeamToAnalyse[]
  /** Null: nothing is known about what champions can do (SCOUT-028.S4). */
  traits: Traits | null
}

/** One champion of a player before the draft. spec: SCOUT-029 */
export interface Playable {
  champion: Champion
  games: number
  wins: number
  mastery: number
  /** In points of win rate, with one decimal. Null with few games: nothing can be said (SCOUT-029.S2). */
  value: number | null
  /** `first`: safe before the opponent has picked. Null: nobody can say (SCOUT-029.S3). */
  pick: 'first' | 'late' | null
  /** At most three. */
  reasons: EarlyReason[]
}
export interface PlayerPool {
  role: Role
  /** Null: nobody plays this role. */
  player: { id: string; name: string } | null
  /** Known ones first, the highest value on top. Empty as long as no game in the role is there. */
  champions: Playable[]
  /** Each of the known ones loses clearly to something the opponent takes. False when nobody can say it of one of them. spec: SCOUT-029.S5 */
  noneIsSafe: boolean
}

export interface TeamPair extends PlayedPair {
  /** In the order of the champions. */
  players: [Who, Who]
}

export interface TeamAnalysis {
  own: boolean
  /** Where its players stand in `lanes`, and in `who` of a fact. An enemy is "them", and the first of two enemies takes the place of "us". */
  side: Side
  /** At least one game of somebody is there. */
  known: boolean
  /** Enough to say what the team brings and what it lacks. False while nothing is known about champions. spec: SCOUT-028.S5 */
  enough: boolean
  /** Always the five roles from top to support. */
  pool: PlayerPool[]
  pairs: TeamPair[]
}

/** A lane of both teams, seen from the first one. spec: SCOUT-027 */
export interface LaneEdge {
  role: Role
  /** By how many points the first team is ahead. Null: too little is known. */
  points: number | null
  word: 'even' | 'ahead' | 'behind' | null
  /** What to do there: only for the best and the worst lane. */
  advice: 'play' | 'hold' | null
  /** The best known champion of each player, the first team first. */
  best: [Champion | null, Champion | null]
}

/** spec: SCOUT-028 */
export interface BringsRow {
  trait: Brings
  /** For each team who usually plays such champions. */
  who: Who[][]
  /** Which team leads by two players or more. Then something follows from it (SCOUT-028.S3). Null when too little is known about one of them. */
  leads: 0 | 1 | null
}

export type TheirPlan =
  | ({ kind: 'plan' } & FoundPlan)
  /** Somebody who plays one champion: that is the plan, and a ban stops it (SCOUT-026.S6). */
  | { kind: 'champion'; who: Who; champion: Champion; share: number; games: number; wins: number; next: Pick<Playable, 'champion' | 'games' | 'wins'> | null }
export type Plans =
  | { kind: 'plans'; first: FoundPlan; second: TheirPlan }
  /** Fewer than three players with 10 games in their role, in these teams (SCOUT-026.S4). */
  | { kind: 'few'; teams: (0 | 1)[] }
  /** Nothing is known about what champions can do. */
  | { kind: 'unknown' }

/** What a team is without another one beside it. spec: SCOUT-026.S7 */
export interface Alone {
  /** What three players or more bring. Null, like `nobody`, while too little is known. */
  most: { trait: Brings; who: Who[] }[] | null
  nobody: Brings[] | null
  /** Players with fewer than three known champions. */
  thin: { who: Who; known: number }[]
}

export interface AnalysedFact extends Fact {
  /** Which of the teams it is about. Null: both. */
  team: 0 | 1 | null
}

export interface Analysis extends Pick<ComparisonPage, 'lanes' | 'bans' | 'answered'> {
  teams: TeamAnalysis[]
  /** Null while nothing is known about champions. */
  brings: BringsRow[] | null
  /** All three are null with one team, and `alone` with two. */
  edges: LaneEdge[] | null
  plans: Plans | null
  alone: Alone | null
  /** A question without a fact is left out. */
  facts: { question: FactQuestion; facts: AnalysedFact[] }[]
}

/** A team that can be chosen on SCR-facts. spec: SCOUT-025 */
export interface TeamChoice {
  id: string
  /** Empty for the own team. */
  name: string
  own: boolean
  /** The next match against it, or the last one. */
  match: TeamMatch | null
  archived: boolean
}
/** Stands for the own team in what is asked for, whether there is one or not. */
export const OWN_TEAM = 'own'

export interface TeamChoices {
  /** The own team first, then the others in the order of SCR-teams, those of the archive at the end. */
  teams: TeamChoice[]
  /** The team of the next match. */
  next: string | null
}

export interface AnalysedTeam extends TeamAnalysis, Pick<TeamChoice, 'id' | 'name' | 'match'> {
  /** When every player was looked at the last time. Null before that. */
  loadedAt: number | null
  /** Matches of its players are still to come. */
  loading: boolean
}

/** SCR-facts, and what SCR-player says about somebody in it. */
export interface AnalysisPage extends Omit<Analysis, 'teams'>, Pick<ComparisonPage, 'unplaced' | 'met' | 'public'> {
  teams: AnalysedTeam[]
  /** What champions can do: not loaded yet, or the source cannot be reached and nothing is stored (SCOUT-028.S4). */
  abilities: 'known' | 'loading' | 'missing'
}

/** spec: SCOUT-028.S1 — the share of the games from which on a player usually plays such champions. */
const USUALLY = 0.25
/** So many players have to be known before a team is judged. spec: SCOUT-026.S4, SCOUT-028.S5 */
const ENOUGH = 3
/** spec: SCOUT-026.S7 */
const ALONE = { most: 3, known: 3 }
/** spec: SCOUT-030.S1 */
const PAIRS = 6

/** spec: SCOUT-029 — `foes`: what the opponent of the role takes with 10% or more. */
function poolOf({ picks, places }: DraftAdvice, matchup: MatchupOf): PlayerPool[] {
  return picks.map(({ role, options }) => {
    const likely = places.them.find((place) => place.role === role)!.likely.filter(({ chance }) => chance >= LIKELY)
    const champions = options.map((option): Playable => {
      const { champion, games, wins, mastery, known } = option
      const points = matchup(champion.id, role)
      // Once we take it, they cannot.
      const foes = likely.filter((foe) => foe.champion.id !== champion.id).map((foe) => ({ champion: foe.champion, points: points(foe.champion.id, role) }))
      const numbers = foes.flatMap(({ champion, points }) => (points === null ? [] : [{ champion, points }]))
      const isHard = numbers.some(({ points }) => round(points) <= -CLEAR_LANE)
      // One that nobody has a number for could be the one that beats it.
      const isSafe = numbers.length > 0 && numbers.length === foes.length
      return {
        ...{ champion, games, wins, mastery },
        value: known ? round(option.value) : null,
        pick: !known ? null : isHard ? 'late' : isSafe ? 'first' : null,
        reasons: reasonsBefore(option, numbers),
      }
    })
    champions.sort((a, b) => Number(a.value === null) - Number(b.value === null) || (b.value === null ? b.games - a.games : b.value - a.value!))
    const known = champions.filter(({ value }) => value !== null)
    return { role, player: places.us.find((place) => place.role === role)!.player, champions, noneIsSafe: known.length > 0 && known.every(({ pick }) => pick === 'late') }
  })
}

/** spec: SCOUT-030 — of the five who play. */
function pairsOf({ playing }: TeamToAnalyse): TeamPair[] {
  const five = playing.flatMap(({ role, player }) => (player ? [{ role, player }] : []))
  const found = new Map<string, TeamPair>()
  for (const [i, a] of five.entries()) {
    for (const b of five.slice(i + 1)) {
      for (const [one, two] of sharedGames(a.player.games, b.player.games)) {
        const key = `${a.role} ${one.champion.id} ${b.role} ${two.champion.id}`
        const players = [a, b].map(({ role, player: { id, name } }) => ({ id, name, role })) as [Who, Who]
        const pair = found.get(key) ?? { champions: [one.champion, two.champion], players, games: 0, wins: 0 }
        found.set(key, { ...pair, games: pair.games + 1, wins: pair.wins + Number(one.win) })
      }
    }
  }
  return [...found.values()]
    .filter(({ games }) => games >= FEW)
    .sort((a, b) => pulled(b) - pulled(a) || b.games - a.games)
    .slice(0, PAIRS)
}

interface Abilities {
  can(trait: Trait): Who[]
  /** Enough players to judge the team, also by their mastery while the games are missing. spec: SCOUT-028.S5 */
  enough: boolean
  /** Enough of them by their games, as a plan needs it. spec: SCOUT-026.S4 */
  forPlan: boolean
}

/** spec: SCOUT-028.S1, S2, S5 — while the games are missing, the mastery stands for them (SCOUT-013). */
function abilitiesOf(lanes: Lane[], side: Side, traits: Traits): Abilities {
  const players = lanes.flatMap((lane) => {
    const player = lane[side]
    if (!player) return []
    const uses = side === 'us' ? lane.ours : lane.theirs
    const played = uses.flatMap(({ champion, games, mastery }) => {
      const can = traits.get(champion.id)
      return can ? [{ can, games, count: player.stage === 'mastery' ? (mastery ?? 0) : games }] : []
    })
    const all = played.reduce((sum, { count }) => sum + count, 0)
    const byGames = played.reduce((sum, { games }) => sum + games, 0) >= FEW
    const known = byGames || (player.stage === 'mastery' && all > 0)
    return [{ who: { id: player.id, name: player.name, role: lane.role }, played, all, byGames, known }]
  })
  return {
    can: (trait) =>
      players
        .filter(({ played, all }) => all > 0 && played.reduce((sum, { can, count }) => sum + (can.has(trait) ? count : 0), 0) >= USUALLY * all)
        .map(({ who }) => who),
    enough: players.filter(({ known }) => known).length >= ENOUGH,
    forPlan: players.filter(({ byGames }) => byGames).length >= ENOUGH,
  }
}

/** How far one best champion is ahead of the other, each with its value of the advice. */
function aheadBy(a: Option, b: Option, role: Role, matchup: MatchupOf): number {
  // In the values the lane is about all that the other one probably takes. Here it is about these two champions.
  const [mine, theirs] = [a, b].map(({ value, against }) => value - (against.find((enemy) => enemy.role === role)!.value ?? 0)) as [number, number]
  const [there, back] = [matchup(a.champion.id, role)(b.champion.id, role), matchup(b.champion.id, role)(a.champion.id, role)]
  // Both sources of the same number, so that it does not matter which team stands first.
  const between = [there, back === null ? null : -back].flatMap((points) => points ?? [])
  return mine - theirs + (between.length > 0 ? between.reduce((sum, points) => sum + points, 0) / between.length : 0)
}

/** spec: SCOUT-027 */
function edgesOf([first, second]: [DraftAdvice, DraftAdvice], matchup: MatchupOf): LaneEdge[] {
  const bestOf = ({ picks }: DraftAdvice, role: Role) => picks.find((each) => each.role === role)!.options.find(({ known }) => known)
  const lanes = ROLES.map((role): LaneEdge => {
    const [a, b] = [bestOf(first, role), bestOf(second, role)]
    const points = a && b ? round(aheadBy(a, b, role, matchup)) : null
    const word = points === null ? null : Math.abs(points) < LANE_AHEAD ? 'even' : points > 0 ? 'ahead' : 'behind'
    return { role, points, word, advice: null, best: [a?.champion ?? null, b?.champion ?? null] }
  })
  const byPoints = lanes.filter(({ points }) => points !== null).toSorted((a, b) => b.points! - a.points!)
  const [best, worst] = [byPoints[0], byPoints.at(-1)]
  if (best?.word === 'ahead') best.advice = 'play'
  if (worst?.word === 'behind') worst.advice = 'hold'
  return lanes
}

/** The lanes as a plan sees them, from the side of one team. */
function aheadOf(edges: LaneEdge[], pool: PlayerPool[], team: 0 | 1): Ahead[] {
  return edges.flatMap(({ role, points, best }) => {
    const player = pool.find((each) => each.role === role)!.player
    // Never "-0", which would be shown with a sign.
    return points !== null && player ? [{ who: { ...player, role }, champion: best[team]!, points: team === 0 ? points : 0 - points }] : []
  })
}

/** spec: SCOUT-026.S6 — `one`: the fact about them, if there is one. */
function championPlan(one: Fact | undefined, lanes: Lane[], pool: PlayerPool[]): Extract<TheirPlan, { kind: 'champion' }> | null {
  const [champion] = one?.champions ?? []
  if (!one?.who || !champion) return null
  const { role } = one.who
  const { them, theirs } = lanes.find((lane) => lane.role === role)!
  const { games, wins, share } = theirs.find((use) => use.champion.id === champion.id)!
  const next = pool.find((each) => each.role === role)!.champions.find((each) => each.value !== null && each.champion.id !== champion.id)
  return {
    ...{ kind: 'champion', who: { id: them!.id, name: them!.name, role }, champion, share, games, wins },
    next: next ? { champion: next.champion, games: next.games, wins: next.wins } : null,
  }
}

/** spec: SCOUT-026.S7 */
function aloneOf(abilities: Abilities | null, lanes: Lane[], side: Side, pool: PlayerPool[]): Alone {
  const rows = abilities?.enough ? BRINGS.map((trait) => ({ trait, who: abilities.can(trait) })) : null
  return {
    most: rows && rows.filter(({ who }) => who.length >= ALONE.most),
    nobody: rows && rows.filter(({ who }) => who.length === 0).map(({ trait }) => trait),
    thin: pool.flatMap(({ role, player, champions }) => {
      const known = champions.filter(({ value }) => value !== null).length
      const isLoaded = lanes.find((lane) => lane.role === role)![side]?.stage !== 'mastery'
      return player && isLoaded && known < ALONE.known ? [{ who: { ...player, role }, known }] : []
    }),
  }
}

/** What factsOf asks of the advice, when there is no team of ours it could be about. */
const NO_ADVICE: FactInput['advice'] = { picks: [], places: { us: [], them: [] }, risk: [] }

export function analyse({ teams, traits, ...known }: AnalysisInput): Analysis {
  const [first, second] = teams as [TeamToAnalyse, TeamToAnalyse | undefined]
  const matchup = matchupsOf(known.values)
  const playerOf = (team: TeamToAnalyse | undefined, role: Role) => team?.playing.find((each) => each.role === role)
  const lanesOf = (us: TeamToAnalyse | undefined, them: TeamToAnalyse | undefined): CompareInput['lanes'] =>
    ROLES.map((role) => {
      const [ours, theirs] = [playerOf(us, role), playerOf(them, role)]
      return { role, us: ours?.player ?? null, them: theirs?.player ?? null, choice: { us: ours?.choice ?? [], them: theirs?.choice ?? [] } }
    })
  /** Each team seen from itself, so that the same number means the same for both. */
  const adviceFor = (us: TeamToAnalyse, them: TeamToAnalyse | undefined) => adviseBeforeDraft({ ...known, lanes: lanesOf(us, them), damage: new Map(), matchup })

  const sides: Side[] = second ? ['us', 'them'] : [first.own ? 'us' : 'them']
  const advices = teams.map((team, i) => adviceFor(team, teams[1 - i]))
  const pools = advices.map((advice) => poolOf(advice, matchup))
  const playing = second || first.own ? lanesOf(first, second) : lanesOf(undefined, first)
  const compared = compareTeams({ ...known, lanes: playing, gone: new Set() })
  const abilities = traits && sides.map((side) => abilitiesOf(compared.lanes, side, traits))

  /** With `first` as "us", also when that is an enemy. */
  const both = () => factsOf({ ...compared, playing, bench: second?.bench ?? [], pairs: playedTogether(playing), advice: advices[0]!, now: known.now })
  /** About an enemy, without anybody who could have an answer. */
  function aboutEnemy(team: TeamToAnalyse) {
    const lanes = lanesOf(undefined, team)
    const found = second ? compareTeams({ ...known, lanes, gone: new Set() }) : compared
    return factsOf({ ...found, playing: lanes, bench: team.bench, pairs: playedTogether(lanes), advice: NO_ADVICE, now: known.now })
  }
  function allFacts(): AnalysedFact[] {
    if (first.own) {
      const teamOf = { us: 0, them: 1, both: null } as const
      return both().map((fact) => ({ ...fact, team: teamOf[fact.about] }))
    }
    const alone = teams.flatMap((team, i) =>
      aboutEnemy(team).map((fact): AnalysedFact => {
        const means = fact.means === 'ban' || fact.means === 'maybeBan' ? fact.means : null
        return { ...fact, means, team: i as 0 | 1, who: fact.who && { ...fact.who, side: sides[i]! } }
      }),
    )
    const shared = second ? both().filter(({ kind }) => kind === 'shared') : []
    return [...alone, ...shared.map((fact): AnalysedFact => ({ ...fact, team: null }))]
  }
  const facts = allFacts()

  const edges = second ? edgesOf([advices[0]!, advices[1]!], matchup) : null
  function plans(): Plans | null {
    if (!second || !edges) return null
    if (!abilities) return { kind: 'unknown' }
    // On champions that are known, because else "nobody of theirs can do it" would be a guess.
    const few = ([0, 1] as const).filter((i) => !abilities[i]!.forPlan)
    if (few.length > 0) return { kind: 'few', teams: few }
    const [mine, theirs] = ([0, 1] as const).map((i): PlanSide => ({ can: abilities[i]!.can, lanes: aheadOf(edges, pools[i]!, i) })) as [PlanSide, PlanSide]
    const one = facts.find(({ kind, team }) => kind === 'one' && team === 1)
    return { kind: 'plans', first: planOf(mine, theirs, true), second: championPlan(one, compared.lanes, pools[1]!) ?? { kind: 'plan', ...planOf(theirs, mine, false) } }
  }

  return {
    lanes: compared.lanes,
    bans: compared.bans,
    answered: compared.answered,
    teams: teams.map((team, i) => ({
      ...{ own: team.own, side: sides[i]!, pool: pools[i]!, pairs: pairsOf(team) },
      enough: abilities?.[i]!.enough ?? false,
      known: [...team.playing, ...team.bench].some(({ player }) => player !== null && player.games.length > 0),
    })),
    brings:
      abilities &&
      BRINGS.map((trait): BringsRow => {
        const who = abilities.map(({ can }) => can(trait))
        const lead = second && abilities.every(({ enough }) => enough) ? who[0]!.length - who[1]!.length : 0
        return { trait, who, leads: lead >= LEADS ? 0 : lead <= -LEADS ? 1 : null }
      }),
    edges,
    plans: plans(),
    alone: second ? null : aloneOf(abilities?.[0] ?? null, compared.lanes, sides[0]!, pools[0]!),
    facts: factsByQuestion(facts, first.own && !second, first.own ? undefined : ({ team }) => team),
  }
}
