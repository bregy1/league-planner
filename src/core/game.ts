// One game in detail: what each value of the ten players is, and what is usual for me. spec: GAME
import { ROLES, type Mode, type Outcome, type QueueName, type Role } from './match'
import type { Champion } from './types'

/** Straight from Riot's answer. Null: the stored copy does not have it. */
export const GAME_NUMBERS = [
  ...(['gold', 'cs', 'csLead', 'damage', 'kills', 'deaths', 'assists', 'soloKills', 'dead', 'turrets', 'epics'] as const),
  ...(['taken', 'blocked', 'control', 'vision', 'wards', 'cleared', 'controlWards', 'help'] as const),
] as const
export type GameNumber = (typeof GAME_NUMBERS)[number]

export type GameValue = GameNumber | 'perGold' | 'kp'
export const GAME_GROUPS = ['farm', 'fights', 'objectives', 'front', 'vision'] as const

interface ValueRule {
  group: (typeof GAME_GROUPS)[number]
  /** The players of a team can be added up, so there is a sum, a share and a number per minute. spec: GAME-003.S2 */
  adds: boolean
  /** Not a whole number, a part of a hundred, or a time in seconds. */
  as?: 'decimal' | 'percent' | 'time'
}

/** In the order of the page. spec: GAME-003 */
export const GAME_VALUES: Record<GameValue, ValueRule> = {
  gold: { group: 'farm', adds: true },
  cs: { group: 'farm', adds: true },
  csLead: { group: 'farm', adds: false },
  damage: { group: 'fights', adds: true },
  perGold: { group: 'fights', adds: false, as: 'decimal' },
  kp: { group: 'fights', adds: false, as: 'percent' },
  kills: { group: 'fights', adds: true },
  deaths: { group: 'fights', adds: true },
  assists: { group: 'fights', adds: true },
  soloKills: { group: 'fights', adds: true },
  dead: { group: 'fights', adds: false, as: 'time' },
  turrets: { group: 'objectives', adds: true },
  epics: { group: 'objectives', adds: true },
  taken: { group: 'front', adds: true },
  blocked: { group: 'front', adds: true },
  control: { group: 'front', adds: false, as: 'time' },
  vision: { group: 'vision', adds: true },
  wards: { group: 'vision', adds: true },
  cleared: { group: 'vision', adds: true },
  controlWards: { group: 'vision', adds: true },
  help: { group: 'vision', adds: true },
}
export const GAME_VALUE_NAMES = Object.keys(GAME_VALUES) as GameValue[]

export const GAME_FORMS = ['total', 'minute', 'share'] as const
export type GameForm = (typeof GAME_FORMS)[number]
export const formsOf = (value: GameValue): readonly GameForm[] => (GAME_VALUES[value].adds ? GAME_FORMS : ['total'])

/** What the calculation needs of a player. */
export interface PlayerOfGame {
  /** Riot's number in this game. */
  number: number
  side: number
  role: Role | null
  numbers: Record<GameNumber, number | null>
}

export interface GamePlayer extends PlayerOfGame {
  champion: Champion
  /** Without the part after "#". Null: the stored copy has no names. spec: GAME-002.S3 */
  name: string | null
}

export interface NumbersOfGame<Player extends PlayerOfGame = PlayerOfGame> {
  seconds: number
  players: Player[]
}

const sumOf = (numbers: (number | null)[]): number | null =>
  numbers.reduce<number | null>((sum, each) => (sum === null || each === null ? null : sum + each), 0)
const teamOf = ({ players }: NumbersOfGame, { side }: PlayerOfGame) => players.filter((player) => player.side === side)

/** Null when a part of it is not known. spec: GAME-002.S4 */
export function valueOf(game: NumbersOfGame, player: PlayerOfGame, value: GameValue, form: GameForm = 'total'): number | null {
  const { numbers } = player
  if (value === 'perGold') return numbers.damage === null || !numbers.gold ? null : numbers.damage / numbers.gold
  if (value === 'kp') {
    const [mine, team] = [sumOf([numbers.kills, numbers.assists]), sumOf(teamOf(game, player).map((each) => each.numbers.kills))]
    // Without a kill of the team nobody missed one, and nobody was in one.
    return mine === null || team === null ? null : team === 0 ? 0 : (100 * mine) / team
  }
  const total = numbers[value]
  if (total === null || form === 'total') return total
  if (form === 'minute') return game.seconds > 0 ? (60 * total) / game.seconds : null
  const team = sumOf(teamOf(game, player).map((each) => each.numbers[value]))
  return team === null || team === 0 ? null : (100 * total) / team
}

/** 1 is the highest number. Equal ones share a place. spec: GAME-003.S1 */
export function placeOf(game: NumbersOfGame, me: PlayerOfGame, value: GameValue): number | null {
  const mine = valueOf(game, me, value)
  if (mine === null) return null
  const all = game.players.map((player) => valueOf(game, player, value))
  return all.includes(null) ? null : 1 + all.filter((each) => each! > mine).length
}

/** spec: GAME-003.S3 */
export const opponentOf = <Player extends PlayerOfGame>({ players }: NumbersOfGame<Player>, { side, role }: PlayerOfGame): Player | null =>
  (role && players.find((player) => player.side !== side && player.role === role)) || null

/** Two teams that both have each lane once. */
export const hasLanes = ({ players }: NumbersOfGame): boolean =>
  players.length === 2 * ROLES.length &&
  ROLES.every((role) => {
    const [one, other, ...more] = players.filter((player) => player.role === role)
    return one !== undefined && other !== undefined && more.length === 0 && one.side !== other.side
  })

/** From so many games on a value is called usual, and so many are read. spec: GAME-004 */
export const USUAL = { from: 5, games: 20 }

export interface Usual {
  /** In how many of the games the value is known. */
  games: number
  /** Null: too few games. spec: GAME-004.S2 */
  value: number | null
}
export type UsualNumbers = Record<GameValue, Partial<Record<GameForm, Usual>>>

/** The average over other games of mine. Each game is brought into the form first. spec: GAME-004.S3 */
export function usualNumbers(games: { game: NumbersOfGame; number: number }[]): UsualNumbers {
  const played = games.flatMap(({ game, number }) => {
    const me = game.players.find((player) => player.number === number)
    return me ? [{ game, me }] : []
  })
  const usual = (value: GameValue, form: GameForm): Usual => {
    const known = played.map(({ game, me }) => valueOf(game, me, value, form)).filter((each) => each !== null)
    return { games: known.length, value: known.length < USUAL.from ? null : known.reduce((sum, each) => sum + each, 0) / known.length }
  }
  return Object.fromEntries(
    GAME_VALUE_NAMES.map((value) => [value, Object.fromEntries(formsOf(value).map((form) => [form, usual(value, form)]))]),
  ) as UsualNumbers
}

/** What SCR-game shows. */
export interface GameDetail extends NumbersOfGame<GamePlayer> {
  startedAt: number
  queue: QueueName | Mode
  outcome: Outcome
  /** My number, and the side that won. */
  me: number
  won: number | null
  /** Null for a game that does not count. spec: GAME-004.S4 */
  usual: UsualNumbers | null
}
