// When the app looks for new games by itself, and which accounts were opened. spec: ACC-008, SCOUT-008, SCOUT-051
import { openedOn } from '../core/refresh'
import { dayOf } from '../core/team'
import type { Store } from '../data/store'
import type { Clock } from '../sources/limiter'
import type { SharedExchange } from './exchange'
import { logError } from './log'
import type { Guests } from './guests'
import type { LeagueLooker } from './leagueLook'
import type { RankLook } from './rankLook'
import { isOwnShown } from './roster'
import type { Sync } from './sync'
import type { TeamLoad } from './teamLoad'

/** How often it checks whether something is due. Most of the time nothing is. */
const CHECK = 60_000

interface Parts {
  store: Store
  sync: Pick<Sync, 'wantsRun' | 'start'>
  teamLoad: Pick<TeamLoad, 'wantsRun' | 'start' | 'show'>
  /** spec: LOOK-004 */
  guests?: Pick<Guests, 'noteOpened' | 'tidy'>
  /** spec: TEAM-011 */
  exchange?: Pick<SharedExchange, 'tick'>
  /** spec: ACC-019 */
  rankLook?: Pick<RankLook, 'tick'>
  /** spec: IMP-009 */
  leagueLook?: Pick<LeagueLooker, 'tick'>
  clock: Clock
}

export function createRefresh({ store, sync, teamLoad, guests, exchange, rankLook, leagueLook, clock }: Parts) {
  let timer: NodeJS.Timeout | undefined
  let ticking: Promise<void> = Promise.resolve()
  /** How often the pages said what they show. Only the latest counts. */
  let shows = 0
  /** What the pages show now, and the day for which it was noted as opened. */
  let last = { teamIds: [] as string[], playerIds: [] as string[], day: '' }

  /** Notes the accounts of these pages as opened today, and returns them. */
  async function noteOpened(teamIds: string[], playerIds: string[]): Promise<string[]> {
    const day = dayOf(clock.now())
    last = { teamIds, playerIds, day }
    const teams = await store.teams.list()
    const players = teams.flatMap((team) =>
      team.players.filter(({ id }) => teamIds.includes(team.id) || playerIds.includes(id)),
    )
    const accounts = new Map(
      players.flatMap(({ me, accounts }) => (me ? [] : accounts.filter((each) => !isOwnShown(each)))).map((each) => [each.id, each]),
    )
    // spec: SCOUT-051.S4 — the own team is kept fresh anyway.
    const own = new Set(
      teams.filter(({ kind }) => kind === 'own').flatMap(({ players }) => players.flatMap(({ accounts }) => accounts.map(({ id }) => id))),
    )
    for (const account of accounts.values()) {
      if (own.has(account.id)) continue
      const next = openedOn(account, day)
      if (next.openedOn === account.openedOn && next.followedUntil === account.followedUntil) continue
      await store.noteOpened(account.id, next)
    }
    // A guest is opened as well, and whether it is followed for some days is not asked there: the player has chosen. spec: LOOK-005.S3
    return [...new Set([...accounts.keys(), ...((await guests?.noteOpened(playerIds)) ?? [])])]
  }

  /** Own accounts come first: the teams wait while they are looked at. spec: SCOUT-008.S5 */
  async function tick(): Promise<void> {
    const { teamIds, playerIds, day } = last
    // spec: SCOUT-051.S1 — a page that stays open over midnight is opened on the new day as well.
    if (day !== dayOf(clock.now()) && teamIds.length + playerIds.length > 0) await noteOpened(teamIds, playerIds)
    await guests?.tidy()
    exchange?.tick()
    if (await sync.wantsRun()) sync.start()
    if (await teamLoad.wantsRun()) teamLoad.start()
    rankLook?.tick()
    leagueLook?.tick()
  }

  return {
    tick,

    /** Every minute, so also soon after the PC slept, until `stop`. spec: ACC-008.S6 */
    watch(): void {
      // Whose days were over while the app was closed goes now. spec: LOOK-004.S3
      if (guests && !timer) ticking = guests.tidy().catch((error: unknown) => logError('app', error))
      timer ??= setInterval(() => {
        ticking = tick().catch((error: unknown) => logError('app', error))
      }, CHECK)
    },

    async stop(): Promise<void> {
      clearInterval(timer)
      await ticking
    },

    /**
     * The teams and players whose pages are open now. Their accounts count as opened today, and what was looked at too
     * long ago is loaded. Nobody waits for that. spec: SCOUT-008.S1, SCOUT-008.S7, SCOUT-051, A-344
     */
    async show(teamIds: string[], playerIds: string[]): Promise<void> {
      const request = ++shows
      const accountIds = await noteOpened(teamIds, playerIds)
      if (request === shows) await teamLoad.show(accountIds)
    },
  }
}

export type Refresh = ReturnType<typeof createRefresh>
