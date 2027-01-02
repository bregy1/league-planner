// The guests: who they are, what is loaded of them, and when they go. spec: LOOK
import { isOver, stayOf, type Guest, type GuestInfo, type GuestLoad, type GuestProblem, type GuestResult, type GuestsPage } from '../core/guest'
import { RANK_QUEUES, ROLES, sameRiotId } from '../core/match'
import { rankValue } from '../core/rank'
import { regionOf, type RegionId } from '../core/regions'
import type { Ranks } from '../core/types'
import type { StoredGuest } from '../data/guests'
import type { AccountRow, Store } from '../data/store'
import type { Clock } from '../sources/limiter'
import type { Riot } from '../sources/riot'
import { COURSES_KEPT } from './courseLoad'
import { isOwnShown, outstanding, withSolo, type RecordedAccount } from './roster'
import { createLookUp, whileStill, type FoundAccount } from './service'
import type { TeamLoad, TeamLoadState } from './teamLoad'

const CHAMPIONS = 3
const MINUTE = 60_000

interface Parts {
  store: Store
  riot: Riot
  /** Stood still while something is written that it writes as well. */
  teamLoad: Pick<TeamLoad, 'start' | 'stop' | 'goOn' | 'state' | 'isRunning'>
  clock: Clock
  changed(): void
}

/** Of several accounts the best rank in each queue. */
function bestRanks(accounts: AccountRow[]): Ranks {
  const best: Ranks = {}
  for (const queue of RANK_QUEUES) {
    const [first] = accounts.flatMap(({ ranks }) => ranks[queue] ?? []).toSorted((a, b) => rankValue(b) - rankValue(a))
    if (first) best[queue] = first
  }
  return best
}

const lookedAtOf = (accounts: AccountRow[]) => {
  const looked = accounts.flatMap(({ notFound, checkedAt }) => (notFound ? [] : [checkedAt]))
  return looked.length > 0 && looked.every((at) => at !== null) ? Math.min(...looked) : null
}

export function createGuests({ store, riot, teamLoad, clock, changed }: Parts) {
  // Never the others: they do not learn of a guest. spec: LOOK-003.S4
  const lookUp = createLookUp({ store, riot, clock, changed })
  /** Whose profile is open. Nobody is deleted while somebody looks at them. */
  let open: string[] = []

  const guestOf = async (id: string): Promise<StoredGuest> => {
    const found = (await store.guests.list()).find((guest) => guest.id === id)
    if (!found) throw new Error('Unknown guest')
    return found
  }

  async function loadOf(accounts: RecordedAccount[], { guests, accounts: loads }: TeamLoadState): Promise<GuestLoad | null> {
    const { open, unlisted, left } = await outstanding(store, { accounts, reachBack: new Set() }, loads)
    if (!left) return null
    const ends = accounts.flatMap(({ id }) => loads.get(id)?.doneAt ?? [])
    return { loaded: accounts.reduce((sum, { id }) => sum + (loads.get(id)?.loaded ?? 0), 0), open, unlisted, doneAt: ends.length > 0 ? Math.max(...ends) : null, waiting: guests.waiting }
  }

  /** An own account is no guest. Otherwise who it is, as Riot describes them. */
  async function find(region: RegionId, input: string): Promise<FoundAccount | Extract<GuestResult, { ok: false }>> {
    const found = await lookUp(region, input)
    if ('ok' in found) return found as GuestProblem
    const mine = (await store.accounts())
      .filter(isOwnShown)
      .find((row) => (row.puuid !== null && row.puuid === found.puuid) || (row.region === region && sameRiotId(`${row.name}#${row.tag}`, `${found.name}#${found.tag}`)))
    return mine ? { ok: false, reason: 'mine', name: mine.name } : found
  }

  async function toGuest({ id, accounts: rows, openedAt, ...guest }: StoredGuest, load: TeamLoadState): Promise<Guest> {
    const accounts = await withSolo(store, rows)
    const games = await store.games(rows.map(({ id }) => id))
    const counts = ROLES.map((role) => ({ role, n: games.filter((game) => game.role === role).length })).toSorted((a, b) => b.n - a.n)
    const withRole = counts.reduce((sum, { n }) => sum + n, 0)
    const played = new Map<number, Guest['champions'][number]>()
    for (const { champion } of games) {
      const known = played.get(champion.id)
      if (known) known.games++
      else played.set(champion.id, { champion, games: 1 })
    }
    return {
      ...{ id, name: rows[0]!.name, openedAt, lookedAt: lookedAtOf(rows), stay: stayOf(guest, clock.now()) },
      accounts: rows.map(({ id, name, tag, region, notFound }) => ({ id, name, tag, region, notFound })),
      icon: accounts.find(({ icon }) => icon !== null)?.icon ?? null,
      ranks: bestRanks(rows),
      role: withRole > 0 ? { role: counts[0]!.role, share: counts[0]!.n / withRole } : null,
      champions: [...played.values()].toSorted((a, b) => b.games - a.games).slice(0, CHAMPIONS),
      games: games.length,
      wins: games.filter(({ win }) => win).length,
      lastGame: games[0]?.startedAt ?? null,
      load: await loadOf(accounts, load),
    }
  }

  return {
    async getGuests(): Promise<GuestsPage> {
      const [guests, gone] = [await store.guests.list(), await store.guests.gone()]
      if (guests.length === 0) return { guests: [], gone }
      const load = await teamLoad.state()
      const shown: Guest[] = []
      for (const guest of guests) shown.push(await toGuest(guest, load))
      return { guests: shown, gone }
    },

    /** spec: LOOK-001 */
    async lookUpGuest(input: string, region: RegionId, kept: boolean): Promise<GuestResult> {
      const found = await find(region, input)
      if ('ok' in found) return found
      const { id, existed } = await whileStill(teamLoad, () => store.guests.add(found, region, kept, clock.now()))
      // Whoever asks to keep somebody who is here already gets that.
      if (existed && kept && !(await guestOf(id)).kept) await store.guests.keep(id, true, clock.now())
      for (const gone of await store.guests.gone()) {
        if (gone.region === region && sameRiotId(`${gone.name}#${gone.tag}`, `${found.name}#${found.tag}`)) await store.guests.forgetGone(gone.id)
      }
      changed()
      return { ok: true, id, name: (await guestOf(id)).accounts[0]!.name, existed }
    },

    /** spec: LOOK-006.S1 */
    async addGuestAccount(id: string, input: string, region: RegionId): Promise<GuestResult> {
      const { accounts } = await guestOf(id)
      const found = await find(region, input)
      if ('ok' in found) return found
      const added = await whileStill(teamLoad, () => store.guests.addAccount(id, found, region, clock.now()))
      changed()
      return added === null ? { ok: false, reason: 'existed' } : { ok: true, id, name: accounts[0]!.name, existed: false }
    },

    /** spec: LOOK-006.S2 */
    async removeGuestAccount(id: string, accountId: string): Promise<void> {
      await whileStill(teamLoad, () => store.guests.removeAccount(id, accountId, clock.now()))
      changed()
    },

    /** spec: LOOK-004.S1 */
    async keepGuest(id: string, kept: boolean): Promise<void> {
      await store.guests.keep(id, kept, clock.now())
      changed()
      // Who is kept from now on is looked at regularly.
      teamLoad.goOn()
    },

    /** spec: LOOK-004.S5 */
    async removeGuest(id: string): Promise<void> {
      await whileStill(teamLoad, () => store.guests.remove(id, clock.now()))
      changed()
    },

    /** spec: LOOK-005.S3 */
    async updateGuests(): Promise<void> {
      await store.guests.renew(clock.now())
      teamLoad.start()
      changed()
    },

    /** Asks Riot for the gold at 15 minutes that is missing, or stops that. What is loaded stays. spec: LOOK-002.S4 */
    async loadGuestGold(id: string, wanted: boolean): Promise<void> {
      await store.guests.wantCourses(id, wanted, clock.now())
      if (wanted) teamLoad.start()
      changed()
    },

    /** The player has read who is gone. spec: LOOK-004.S3 */
    async closeGone(): Promise<void> {
      await store.guests.forgetGone(null)
      changed()
    },

    /** Null: this is no guest. */
    async infoOf(id: string): Promise<GuestInfo | null> {
      const guest = (await store.guests.list()).find((each) => each.id === id)
      if (!guest) return null
      const ids = guest.accounts.map(({ id }) => id)
      const missing = await store.guests.openCourses(ids, clock.now() - COURSES_KEPT)
      const { cluster } = regionOf(guest.accounts[0]!.region)
      return {
        stay: stayOf(guest, clock.now()),
        load: await loadOf(await withSolo(store, guest.accounts), await teamLoad.state()),
        gold: { open: missing.length, loading: guest.courses && teamLoad.isRunning(), seconds: Math.ceil(riot.timeFor(cluster, missing.length, 'team') / 1_000) },
      }
    },

    /** The profiles that are open now, whose days begin anew. Returns their accounts that the teams load. spec: LOOK-004.S2 */
    async noteOpened(playerIds: string[]): Promise<string[]> {
      const guests = (await store.guests.list()).filter(({ id }) => playerIds.includes(id))
      open = guests.map(({ id }) => id)
      const before = guests.filter(({ openedAt }) => Math.abs(clock.now() - openedAt) >= MINUTE)
      for (const { id } of before) await store.guests.opened(id, clock.now())
      if (before.length > 0) changed()
      return guests.flatMap(({ accounts }) => accounts.filter((each) => !isOwnShown(each)).map(({ id }) => id))
    },

    /** Deletes who was not opened for long enough. spec: LOOK-004 */
    async tidy(): Promise<void> {
      const over = (await store.guests.list()).filter((guest) => isOver(guest, clock.now()) && !open.includes(guest.id))
      if (over.length === 0) return
      await whileStill(teamLoad, () => store.guests.letGo(over.map(({ id }) => id), clock.now()))
      changed()
    },
  }
}

export type Guests = ReturnType<typeof createGuests>
/** What the screens can ask for. */
export type GuestService = Omit<Guests, 'infoOf' | 'noteOpened' | 'tidy'>
