// What no table of a game has, for an AI: lanes, swings, objectives, bans and every kill. spec: ASK-010.S1
import { hasLanes, opponentOf, type GameDetail, type GamePlayer } from './game'
import { lanesOfGame, type LaneLead } from './lanesOfGame'
import { LANES } from './laning'
import { OBJECTIVES, type Kill, type Objective, type Taken } from './match'
import { leadOver, minuteOf, readings, type Minutes } from './minutes'
import { decidingMoments, happenedIn } from './moments'
import { placeOf, type Place } from './places'

const OBJECTIVE_WORDS: Record<Objective, string> = { baron: 'barons', dragon: 'drakes', riftHerald: 'heralds', horde: 'voidgrubs', tower: 'towers', inhibitor: 'inhibitors' }

export interface TeamOfGame {
  side: number
  /** Names of champions. */
  bans: string[]
  objectives: Partial<Record<Objective, { count: number; first: boolean }>>
}
/** As far as it is stored. */
export interface MoreOfGame {
  teams: TeamOfGame[]
  /** Null: not known. */
  kills: Kill[] | null
  /** With their times, as far as they are known and checked. */
  taken: Taken[]
}

/** In words, from the view of a side: what is `ours` lies on its half. */
export function placeName(point: { x: number; y: number }, side: number, words: readonly [ours: string, theirs: string]): string {
  return wordsOf(placeOf(point, side), words)
}
function wordsOf(place: Place, [ours, theirs]: readonly [string, string]): string {
  const PLACE: Record<Place, string> = {
    ...{ baronPit: 'Baron pit', drakePit: 'drake pit', ourBase: `${ours} base`, theirBase: `${theirs} base`, mid: 'mid', top: 'top', bot: 'bot' },
    ...{ riverTop: 'river top side', riverBot: 'river bot side', ourJungleTop: `${ours} jungle top side`, ourJungleBot: `${ours} jungle bot side` },
    ...{ theirJungleTop: `${theirs} jungle top side`, theirJungleBot: `${theirs} jungle bot side` },
  }
  return PLACE[place]
}
const KIND_WORDS: Record<NonNullable<Taken['kind']>, string> = { AIR: 'cloud', EARTH: 'mountain', FIRE: 'infernal', WATER: 'ocean', HEXTECH: 'hextech', CHEMTECH: 'chemtech', ELDER: 'elder', TOP: 'top', MID: 'mid', BOT: 'bot' }
/** One of them. */
const TAKEN_WORDS: Record<Objective, string> = { baron: 'Baron', dragon: 'drake', riftHerald: 'herald', horde: 'voidgrub', tower: 'tower', inhibitor: 'inhibitor' }

const clockOf = (at: number) => `${Math.floor(at / 60_000)}:${String(Math.floor(at / 1_000) % 60).padStart(2, '0')}`
const LANE_WORDS: Record<(typeof LANES)[number], string> = { TOP: 'top', JUNGLE: 'jungle', MIDDLE: 'mid', BOTTOM: 'bot and support' }
const LEAD_WORDS: Record<LaneLead, string> = { farAhead: 'far ahead', ahead: 'ahead', even: 'even', behind: 'behind', farBehind: 'far behind' }

/** `words`: how both teams are called. Without anything known there is nothing. */
export function gameFacts(game: GameDetail, me: GamePlayer, minutes: Minutes | null, more: MoreOfGame | null, words: readonly [ours: string, theirs: string]): [name: string, value: unknown][] {
  const course = minutes?.state === 'stored' ? minutes.course : null
  const lanes = course && lanesOfGame(game, me, course)
  const over = (value: 'gold' | 'cs' | 'xp') => (course && opponentOf(game, me) ? readings(leadOver(game, me, course, value, 'lane')) : [])
  const [gold, cs, xp] = [over('gold'), over('cs'), over('xp')]
  const deciding = course && hasLanes(game) ? decidingMoments(leadOver(game, me, course, 'gold', 'teams')) : []
  const teamOf = (own: boolean) => more?.teams.find(({ side }) => (side === me.side) === own)
  const both = <Value>(value: (team: TeamOfGame) => Value | null) => {
    const [mine, theirs] = [teamOf(true), teamOf(false)].map((team) => (team ? value(team) : null))
    return mine && theirs ? { [words[0]]: mine, [words[1]]: theirs } : null
  }
  const objectives = both(({ objectives }) => {
    const known = OBJECTIVES.filter((name) => objectives[name])
    if (known.length === 0) return null
    const first = known.filter((name) => objectives[name]!.first).map((name) => OBJECTIVE_WORDS[name])
    return { ...Object.fromEntries(known.map((name) => [OBJECTIVE_WORDS[name], objectives[name]!.count])), 'first of': first }
  })
  const bans = both((team) => (team.bans.length > 0 ? team.bans : null))
  const called = (number: number) => {
    const player = game.players.find((each) => each.number === number)
    return player ? `${player.side === me.side ? words[0] : words[1]} ${player.champion.name}` : 'somebody'
  }
  const kills = (more?.kills ?? []).map(({ at, x, y, killer, victim, helpers }) => {
    const by = killer === null ? 'no champion' : [killer, ...helpers].map(called).join(' + ')
    return `${clockOf(at)} ${by} > ${called(victim)}, ${placeName({ x, y }, me.side, words)}`
  })
  const nameTaken = ({ what, side, kind }: Taken) => [side === me.side ? words[0] : words[1], kind && KIND_WORDS[kind], TAKEN_WORDS[what]].filter(Boolean).join(' ')
  const taken = more?.taken ?? []
  const percent = (chance: number) => `${Math.round(100 * chance)}%`
  const moments = deciding.map((moment) => {
    const { mine, theirs, place, ...fell } = happenedIn(moment, more?.kills ?? [], taken, game.players, me.side)
    return {
      ...{ 'from minute': Math.floor(moment.start / 60_000), 'to minute': moment.toEnd ? 'end of the game' : Math.floor(moment.end / 60_000), 'team gold': moment.gold, 'lead after it': moment.lead },
      ...{ 'chance to win before': percent(moment.before), after: percent(moment.after) },
      ...(more?.kills && { kills: { [words[0]]: mine, [words[1]]: theirs } }),
      ...(place && { where: wordsOf(place, words) }),
      ...(fell.taken.length > 0 && { took: fell.taken.map(nameTaken) }),
    }
  })
  const facts: [string, unknown][] = [
    [
      'lanes',
      lanes && {
        'at minute': lanes.minute,
        ...Object.fromEntries(lanes.lanes.map(({ lane, gold, cs, xp, lead }) => [LANE_WORDS[lane], { gold, cs, xp, we: LEAD_WORDS[lead] }])),
      },
    ],
    ['own lane by minute', gold.length > 0 ? gold.map((moment, i) => ({ minute: minuteOf(moment), gold: moment.lead, cs: cs[i]?.lead, xp: xp[i]?.lead })) : null],
    ['moments that changed the chance to win most, worked out from team gold', moments.length > 0 ? moments : null],
    ['objectives', objectives],
    ['objectives by time', taken.length > 0 ? taken.map((each) => `${clockOf(each.at)} ${nameTaken(each)}`) : null],
    ['bans', bans],
    ['kills', kills.length > 0 ? kills : null],
  ]
  return facts.filter(([, value]) => value !== null)
}
