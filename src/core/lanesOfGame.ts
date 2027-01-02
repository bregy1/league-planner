// Who was ahead in which lane at 15 minutes of one game. spec: GAME-008
import { hasLanes, type NumbersOfGame, type PlayerOfGame } from './game'
import { LANES, rolesOf, type Lane } from './laning'
import { MINUTE_15, type Course } from './match'

/**
 * Gold from which on a lane is ahead, and far ahead. Bot is two players. In 879 stored games about a third of the lanes are even by
 * this, about a third far ahead, and from there on the side with the lead won 66 to 82% of the games.
 */
export const LEAD: Record<Lane, { ahead: number; far: number }> = {
  TOP: { ahead: 500, far: 1_500 },
  JUNGLE: { ahead: 500, far: 1_500 },
  MIDDLE: { ahead: 500, far: 1_500 },
  BOTTOM: { ahead: 1_000, far: 2_500 },
}
export type LaneLead = 'farAhead' | 'ahead' | 'even' | 'behind' | 'farBehind'

export interface LaneOfGame<Player extends PlayerOfGame = PlayerOfGame> {
  lane: Lane
  mine: Player[]
  theirs: Player[]
  /** From the view of my team. */
  gold: number
  cs: number
  xp: number
  lead: LaneLead
}

export function leadIn(lane: Lane, gold: number): LaneLead {
  const { ahead, far } = LEAD[lane]
  if (Math.abs(gold) < ahead) return 'even'
  if (gold > 0) return gold >= far ? 'farAhead' : 'ahead'
  return -gold >= far ? 'farBehind' : 'behind'
}

/** At 15 minutes, or at the last moment of a shorter game. Null without lanes, or when somebody is not in the course. */
export function lanesOfGame<Player extends PlayerOfGame>(
  game: NumbersOfGame<Player>,
  me: PlayerOfGame,
  { times, players }: Pick<Course, 'times' | 'players'>,
): { minute: number; lanes: LaneOfGame<Player>[] } | null {
  const last = times.length - 1
  if (!hasLanes(game) || last < 0 || game.players.some(({ number }) => !players.some((player) => player.number === number))) return null
  const far = (i: number) => Math.abs(times[i]! - MINUTE_15 * 1_000)
  const at = times.reduce((best, _, i) => (far(i) < far(best) ? i : best), last)
  const lanes = LANES.map((lane): LaneOfGame<Player> => {
    const side = (own: boolean) => rolesOf(lane).flatMap((role) => game.players.filter((player) => player.role === role && (player.side === me.side) === own))
    const [mine, theirs] = [side(true), side(false)]
    const sum = (some: Player[], value: 'gold' | 'cs' | 'xp') => some.reduce((all, { number }) => all + players.find((player) => player.number === number)![value][at]!, 0)
    const lead = (value: 'gold' | 'cs' | 'xp') => sum(mine, value) - sum(theirs, value)
    return { lane, mine, theirs, gold: lead('gold'), cs: lead('cs'), xp: lead('xp'), lead: leadIn(lane, lead('gold')) }
  })
  return { minute: Math.floor(times[at]! / 60_000), lanes }
}
