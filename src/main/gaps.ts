// Which opponents of a lane no own champion is good into, and whose numbers say who would be. spec: POOL-014 to POOL-016
import { createCounters, strengths, turnedRound, type Strengths } from '../core/counters'
import { findGaps, laneNow, LOOKED_UP, ownIn, type GapOpponent, type GapsAnswer } from '../core/gaps'
import type { DatedKit } from '../core/kits'
import type { Role } from '../core/match'
import { poolNumbers } from '../core/pool'
import type { Game } from '../core/stats'
import type { Store } from '../data/store'
import type { Clock } from '../sources/limiter'
import type { CounterLoad, Wanted } from './counterLoad'
import { championLabels } from './labels'
import { generalStrength, publicStateOf, tickedGames, type Service } from './service'

const round = (value: number) => Math.round(value * 10) / 10

/** All numbers of the lane are read at once: every opponent is compared with every champion of it. */
async function gapsIn(store: Store, shipped: DatedKit[], games: Game[], role: Role, strength: Strengths, now: number) {
  const names = new Map((await store.champions()).map((champion) => [champion.id, champion]))
  // A champion of the stored games may be missing in the list of the current patch.
  for (const { champion } of games) if (!names.has(champion.id)) names.set(champion.id, champion)
  const input = { games, entries: await store.poolEntries(), mastery: new Map(), now, strength: generalStrength(strength) }
  const numbers = poolNumbers(input)
  const common = strength.common(role)
  const own = ownIn(role, input, numbers, (id) => common.includes(id))
  const lane = common.flatMap((id) => {
    const [champion, record] = [names.get(id), strength.record(id, role)]
    return champion && record ? [{ champion, share: round(strength.share(id, role)), winRate: round((100 * record.wins) / record.games) }] : []
  })
  const values = await store.valuesIn(role)
  const { into } = createCounters({ games: games.filter((game) => game.role === role), average: numbers.average, values: turnedRound(values, values), strength, notes: [], champions: names, now, results: 'with' })
  return { own, lane, ...findGaps({ role, lane, own, into, labels: await championLabels(store, shipped) }) }
}

/** spec: POOL-016 — the most played ones. */
const lookedUp = (opponents: GapOpponent[]) => opponents.filter(({ state }) => state === 'open').slice(0, LOOKED_UP)

/**
 * Whose numbers in the lane are loaded for the box, the most important first. The own champions that count there stand
 * before the open opponents: the pool asks for each in its main role only (CNTR-001), and this may be another one. spec: POOL-016, A-385
 */
export async function wantedGaps(store: Store, shipped: DatedKit[], role: Role, strength: Strengths, now: number): Promise<Wanted[]> {
  const games = await tickedGames(store)
  if (games.length === 0) return []
  const { own, opponents } = await gapsIn(store, shipped, games, role, strength, now)
  return [...own.filter(({ standing }) => standing === 'counts'), ...lookedUp(opponents)].map(({ champion }) => ({ championId: champion.id, role }))
}

interface Parts {
  store: Store
  counterLoad: Pick<CounterLoad, 'isRunning'>
  /** The games of a page, or why there are none. */
  select: Service['select']
  clock: Clock
  shipped: DatedKit[]
}

export function createGaps({ store, counterLoad, select, clock, shipped }: Parts) {
  return {
    /** Null: the lane played most lately. spec: POOL-014, POOL-015 */
    async getGaps(wanted: Role | null): Promise<GapsAnswer> {
      const found = await select({ period: 'all', queue: null, role: null })
      if (found.kind === 'empty') return found
      const now = clock.now()
      const role = wanted ?? laneNow(found.games, now)
      const { own, lane, ...gaps } = await gapsIn(store, shipped, found.games, role, strengths(await store.championStats()), now)
      const inLane = (list: { champion: { id: number } }[]) => list.map(({ champion }) => ({ champion, role }))
      return {
        ...{ kind: 'gaps', role, ...gaps },
        counting: own.filter(({ standing }) => standing === 'counts').length,
        names: Object.fromEntries((await store.ownLabels()).filter(({ id }) => gaps.typical.includes(id)).map(({ id, name }) => [id, name])),
        public: await publicStateOf(store, counterLoad.isRunning(), inLane(lookedUp(gaps.opponents)), inLane([...own, ...lane])),
      }
    },
  }
}
export type GapService = ReturnType<typeof createGaps>
