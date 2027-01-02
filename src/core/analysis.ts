// One team before the draft, or two of them side by side: what each player can play, and what stands out. spec: SCOUT-025, SCOUT-029, SCOUT-030
import { adviseBeforeDraft, LIKELY, matchupsOf, type DraftAdvice, type MatchupOf, type Option } from './advice'
import { blindOf, blindRates, blindWord, type BlindOf, type BlindRow, type BlindWord } from './blind'
import { compareTeams, round, type CompareInput, type ComparePlayer } from './compare'
import { CLEAR_LANE, playedTogether, pulled, sharedGames, withHeld, type Fact, type PlayedPair } from './draft'
import { factsByQuestion, factsOf, type FactInput, type FactQuestion } from './facts'
import { ROLES, type Role } from './match'
import { heldLast } from './pool'
import { reasonsBefore, type EarlyReason } from './reasons'
import { smurfPlayer, type PlayerSmurf } from './smurf'
import { FEW, type Game } from './stats'
import type { ComparisonPage, Lane, TeamMatch, TeamWait } from './team'
import { between } from './tenPicks'
import type { Champion, Held } from './types'

type Side = 'us' | 'them'

/** A player of one of the teams, for the name with a link. */
export interface Who {
  id: string
  name: string
  role: Role
}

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
  /** Whether the results of the players count in the value of a champion. The facts are about results, so they always have them. spec: SCOUT-034 */
  ownResults: boolean
  /** The champions the player of the app is bad at. They stay in every list, and nothing names them as ours to take. spec: POOL-012.S6 */
  held?: ReadonlyMap<number, Held>
}

/** One champion of a player before the draft. spec: SCOUT-029 */
export interface Playable {
  champion: Champion
  games: number
  wins: number
  mastery: number
  /** In points of win rate, with one decimal. Null with few games: nothing can be said (SCOUT-029.S2). */
  value: number | null
  /** 0 to 1: how likely it is countered when it is picked blind, in general and by what the opponent of the role knows (SCOUT-029.S9). */
  blind: Option['blind']
  /** Of the second one, or else of the first one. Null with few games as well. */
  word: BlindWord
  /** What the opponent knows and it is far ahead of, the furthest first. spec: SCOUT-029.S8 */
  answers: Champion[]
  /** At most three. */
  reasons: EarlyReason[]
  /** The player is bad at it: at the end, without a word that recommends it. spec: POOL-012.S6 */
  held?: Held
  /** With `held`: what would stand there without it, so that an empty list can say why it is empty. spec: POOL-012.S7 */
  unheld?: Pick<Playable, 'word' | 'answers'>
}
export interface PlayerPool {
  role: Role
  /** Null: nobody plays this role. */
  player: { id: string; name: string } | null
  /** None of the accounts of the player looks like the main one. spec: SCOUT-036 */
  smurf: PlayerSmurf
  /** Known ones first, the highest value on top, and those with `held` at the end. Empty as long as no game in the role is there. */
  champions: Playable[]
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
  /** Always the five roles from top to support. */
  pool: PlayerPool[]
  /** The known ones of `pool` with the numbers of everybody, by role. spec: SCOUT-035 */
  blind: BlindRow[]
  pairs: TeamPair[]
  /** There would be pairs without what the player of the app is bad at. spec: POOL-012.S7 */
  onlyBadPairs: boolean
}

export interface AnalysedFact extends Fact {
  /** Which of the teams it is about. Null: both. */
  team: 0 | 1 | null
}

export interface Analysis extends Pick<ComparisonPage, 'lanes' | 'bans' | 'answered'> {
  teams: TeamAnalysis[]
  /** A question without a fact is left out. */
  facts: { question: FactQuestion; facts: AnalysedFact[] }[]
}

/** A team that can be chosen on SCR-facts. spec: SCOUT-025 */
export interface TeamChoice {
  id: string
  /** Can be empty for the own team. */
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
  /** Null: no match of its players is still to come. */
  loading: TeamLoading | null
  /** Who was chosen to play, here or for the next match: five are the line-up, fewer take the place of starters. spec: IMP-004.S1 */
  lineup: string[]
}

/** How far the games of a team are loaded. spec: SCOUT-033 */
export interface TeamLoading {
  games: number
  /** How many there will be, as far as that is known. */
  expected: number
  doneAt: number | null
  /** Something of it is loaded at this moment. */
  moves: boolean
  /** Why the loader of the teams waits. */
  waiting: TeamWait | null
  /** Since when somebody with a Riot key is asked for it. spec: TEAM-005.S5 */
  waitsSince: number | null
}

/** SCR-facts, and what SCR-player says about somebody in it. */
export interface AnalysisPage extends Omit<Analysis, 'teams'>, Pick<ComparisonPage, 'unplaced' | 'met' | 'public'> {
  teams: AnalysedTeam[]
}

/** spec: SCOUT-030.S1 */
const PAIRS = 6

/** spec: SCOUT-029 — `foe`: the same advice seen from the other team. */
function poolOf({ picks, places }: DraftAdvice, foe: DraftAdvice | null, matchup: MatchupOf, playing: TeamToAnalyse['playing']): PlayerPool[] {
  return picks.map(({ role, options }) => {
    const theirs = foe?.picks.find((each) => each.role === role)?.options ?? []
    // What the opponent does not want is no answer of theirs either. spec: POOL-012.S6
    const unwanted = new Set(theirs.flatMap(({ champion, held }) => (held ? [champion.id] : [])))
    const knows = theirs.filter(({ known, held }) => known && !held).map(({ champion }) => champion)
    const likely = places.them.find((place) => place.role === role)!.likely.filter(({ champion, chance }) => chance >= LIKELY && !unwanted.has(champion.id))
    const champions = options.map((option): Playable => {
      const { champion, games, wins, mastery, known, held } = option
      const points = matchup(champion.id, role)
      // Once we take it, they cannot.
      const foes = likely.filter((foe) => foe.champion.id !== champion.id).map((foe) => ({ champion: foe.champion, points: points(foe.champion.id, role) }))
      const numbers = foes.flatMap(({ champion, points }) => (points === null ? [] : [{ champion, points }]))
      const answers = known
        ? knows.flatMap((foe) => ({ champion: foe, points: foe.id === champion.id ? null : points(foe.id, role) })).filter((foe) => foe.points !== null && round(foe.points) >= CLEAR_LANE)
        : []
      const unheld = {
        word: known ? blindWord(option.blind.foe ?? option.blind.general) : null,
        answers: answers.toSorted((a, b) => b.points! - a.points!).map(({ champion }) => champion),
      }
      return {
        ...{ champion, games, wins, mastery },
        value: known ? round(option.value) : null,
        blind: option.blind,
        ...(held ? { word: null, answers: [], held, unheld } : unheld),
        reasons: reasonsBefore(option, numbers),
      }
    })
    champions.sort((a, b) => Number(a.value === null) - Number(b.value === null) || (b.value === null ? b.games - a.games : b.value - a.value!))
    const accounts = playing.find((each) => each.role === role)?.player?.accounts ?? []
    return { role, player: places.us.find((place) => place.role === role)!.player, smurf: smurfPlayer(accounts), champions: heldLast(champions) }
  })
}

/** spec: SCOUT-035 — `foe`: what the other team can play. */
function blindRowsOf(pool: Pick<PlayerPool, 'role' | 'player' | 'champions'>[], foe: PlayerPool[] | undefined, blind: BlindOf, strength: AnalysisInput['strength']): BlindRow[] {
  const knownOf = (one: Pick<PlayerPool, 'champions'> | undefined) => (one?.champions ?? []).filter(({ value }) => value !== null)
  return pool.flatMap(({ role, player, champions }) => {
    const opponents = knownOf(foe?.find((each) => each.role === role)).map(({ champion }) => champion.id)
    return knownOf({ champions }).map(({ champion, blind: chance, held }): BlindRow => {
      const found = blind(champion.id, role)
      return { champion, role, player: player?.name ?? null, games: found.games, chance: chance.foe ?? chance.general, rates: blindRates(strength.of(champion.id, role), found, opponents), held }
    })
  })
}

/** spec: SCOUT-030 — of the five who play. `held`: what the player of the app would bring in no pair (POOL-012.S6). */
function pairsOf({ playing }: TeamToAnalyse, held: NonNullable<AnalysisInput['held']>): TeamPair[] {
  const five = playing.flatMap(({ role, player }) => (player ? [{ role, player }] : []))
  const isHeld = ({ player: { me } }: { player: ComparePlayer }, { champion }: Game) => me && held.has(champion.id)
  const found = new Map<string, TeamPair>()
  for (const [i, a] of five.entries()) {
    for (const b of five.slice(i + 1)) {
      for (const [one, two] of sharedGames(a.player.games, b.player.games)) {
        if (isHeld(a, one) || isHeld(b, two)) continue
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

/** What factsOf asks of the advice, when there is no team of ours it could be about. */
const NO_ADVICE: FactInput['advice'] = { picks: [], places: { us: [], them: [] }, risk: [] }

export function analyse({ teams, ownResults, held = new Map(), ...known }: AnalysisInput): Analysis {
  const [first, second] = teams as [TeamToAnalyse, TeamToAnalyse | undefined]
  const matchup = matchupsOf(known.values)
  const blind = blindOf(known.values)
  const playerOf = (team: TeamToAnalyse | undefined, role: Role) => team?.playing.find((each) => each.role === role)
  const lanesOf = (us: TeamToAnalyse | undefined, them: TeamToAnalyse | undefined): CompareInput['lanes'] =>
    ROLES.map((role) => {
      const [ours, theirs] = [playerOf(us, role), playerOf(them, role)]
      return { role, us: ours?.player ?? null, them: theirs?.player ?? null, choice: { us: ours?.choice ?? [], them: theirs?.choice ?? [] } }
    })
  /** Each team seen from itself, so that the same number means the same for both. */
  const adviceFor = (us: TeamToAnalyse, them: TeamToAnalyse | undefined, ownResults: boolean) =>
    adviseBeforeDraft({ ...known, lanes: lanesOf(us, them), damage: new Map(), matchup, blind, ownResults, held })

  const sides: Side[] = second ? ['us', 'them'] : [first.own ? 'us' : 'them']
  const advices = teams.map((team, i) => adviceFor(team, teams[1 - i], ownResults))
  const pools = advices.map((advice, i) => poolOf(advice, advices[1 - i] ?? null, matchup, teams[i]!.playing))
  const playing = second || first.own ? lanesOf(first, second) : lanesOf(undefined, first)
  const found = compareTeams({ ...known, lanes: playing, gone: new Set() })
  const compared = { ...found, lanes: withHeld(found.lanes, held) }

  /** With `first` as "us", also when that is an enemy. */
  const both = () => {
    const advice = ownResults ? advices[0]! : adviceFor(first, second, true)
    return factsOf({ ...compared, playing, bench: second?.bench ?? [], pairs: playedTogether(playing), advice, now: known.now })
  }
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

  return {
    lanes: compared.lanes,
    bans: compared.bans,
    answered: compared.answered,
    teams: teams.map((team, i) => {
      const pairs = pairsOf(team, held)
      return {
        ...{ own: team.own, side: sides[i]!, pool: pools[i]!, pairs, blind: blindRowsOf(pools[i]!, pools[1 - i], blind, known.strength) },
        onlyBadPairs: pairs.length === 0 && held.size > 0 && pairsOf(team, new Map()).length > 0,
        known: [...team.playing, ...team.bench].some(({ player }) => player !== null && player.games.length > 0),
      }
    }),
    facts: factsByQuestion(facts, first.own && !second, first.own ? undefined : ({ team }) => team),
  }
}
