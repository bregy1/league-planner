// Where on Summoner's Rift something happened, from the view of a team. spec: ASK-010.S1, GAME-010.S2

/** Riot's map of Summoner's Rift, in the unit of its places. */
const MAP = { x: 14_870, y: 14_980 }
const PITS = [
  { name: 'baronPit', right: 0.337, up: 0.699 },
  { name: 'drakePit', right: 0.663, up: 0.295 },
] as const
const NEAR_PIT = 0.11
const BASE = 0.33
const LANE_WIDTH = 0.17
const MID_WIDTH = 0.09
const BLUE = 100

export const PLACES = ['baronPit', 'drakePit', 'ourBase', 'theirBase', 'mid', 'top', 'bot', 'riverTop', 'riverBot', 'ourJungleTop', 'ourJungleBot', 'theirJungleTop', 'theirJungleBot'] as const
export type Place = (typeof PLACES)[number]

/** What is `our` lies on the half of this side. */
export function placeOf({ x, y }: { x: number; y: number }, side: number): Place {
  const [right, up] = [x / MAP.x, y / MAP.y]
  const whose = (blue: boolean) => (blue === (side === BLUE) ? 'our' : 'their')
  const pit = PITS.find((each) => Math.hypot(right - each.right, up - each.up) < NEAR_PIT)
  if (pit) return pit.name
  if (Math.hypot(right, up) < BASE) return `${whose(true)}Base`
  if (Math.hypot(1 - right, 1 - up) < BASE) return `${whose(false)}Base`
  if (Math.abs(right - up) < MID_WIDTH) return 'mid'
  const isTop = up > right
  if (isTop ? right < LANE_WIDTH || up > 1 - LANE_WIDTH : up < LANE_WIDTH || right > 1 - LANE_WIDTH) return isTop ? 'top' : 'bot'
  if (Math.abs(right + up - 1) < MID_WIDTH) return isTop ? 'riverTop' : 'riverBot'
  return `${whose(right + up < 1)}Jungle${isTop ? 'Top' : 'Bot'}`
}
