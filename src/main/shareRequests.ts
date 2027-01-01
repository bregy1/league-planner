// Who loads what: an app without a Riot key asks for an account, and one with a key loads it. Part of the exchange of the
// matches. How it works: spec/tech/sharing.md. spec: TEAM-005, TEAM-006
import { seasonAt, seasonStart } from '../core/match'
import { isLookDue } from '../core/refresh'
import { regionOf, type Cluster } from '../core/regions'
import type { ForOthersAnswer, ForOthersPage } from '../core/sharing'
import { TEAM_GAMES } from '../core/team'
import { closeAnswered, giveBackRequests, holdRequests, leaveRequests, openRequests, withdrawRequests, type OpenRequest, type Wanted } from '../data/shared/requests'
import type { Connection } from '../data/shared/sql'
import type { AccountRow, Store } from '../data/store'
import type { Clock } from '../sources/limiter'
import type { Riot } from '../sources/riot'
import { logStep } from './log'
import { isOwnShown } from './roster'
import type { Sync } from './sync'
import type { ForOthers, TeamLoad, Wish } from './teamLoad'

const MINUTE = 60_000
/** spec: TEAM-006.S1 */
export const WITHOUT_QUESTION = 5 * MINUTE
/** The database gives a request away for so long. */
const HELD_FOR = 10 * MINUTE
/** "Update" leaves what somebody has looked at so short a while ago. spec: TEAM-005.S4 */
const JUST_NOW = 10 * MINUTE
/** An account that only the others need is kept so long after it was done. */
const KEPT_FOR = 14 * 24 * 60 * MINUTE

/** Requests to Riot for an account: its name, ranks, mastery and the list. */
const EACH = 4
/** Matches that one brings that was looked at before, and every one of a season. */
const NEWER = 5
const SEASON = 300

interface Parts {
  store: Store
  riot: Pick<Riot, 'canAsk' | 'timeFor'>
  sync: Pick<Sync, 'start'>
  teamLoad: Pick<TeamLoad, 'wishes' | 'goOn'>
  clock: Clock
  /** There is a code. */
  isOn(): boolean
  changed(): void
  /** Something is to be told to the shared database. */
  hasNews(): void
}

/** Every account here that has a row there, and the ID of that row. */
export interface LinkedAccount {
  id: string
  sharedId: string
  own: boolean
}

export function createShareRequests({ store, riot, sync, teamLoad, clock, isOn, changed, hasNews }: Parts) {
  /** By the ID here: this app has it until then, by its own clock. */
  const held = new Map<string, number>()
  /** The same of those that another app has. */
  const elsewhere = new Map<string, number>()
  /** By the ID there: the player was asked about it and has not said yes. With the ID here, if it is known here. */
  let unanswered: (OpenRequest & { localId: string | null })[] = []
  /** The player said yes, or put it off. By the ID there. */
  const chosen = new Set<string>()
  const putOff = new Set<string>()
  /** The player said "Later" since the start: no further question. spec: TEAM-006.S6 */
  let isQuiet = false
  /** The player wants to see the question, however short it takes. */
  let isReopened = false
  /** What was accepted without a question and is not done: how long all of it takes. */
  const unasked = new Map<string, number>()
  /** To be given back with the next exchange. By the ID there. */
  const toGiveBack = new Set<string>()
  /** Own accounts that were asked for and that the own update was told of. By the ID there. */
  const told = new Set<string>()
  /** What was wanted when it was last settled. */
  let settled = new Set<string>()
  /** By the ID here: since when somebody with a key is asked for it. */
  let asked = new Map<string, number>()
  /** The same of the first own account. */
  let ownAsked: number | null = null
  /** When the player pressed "Update" without a key. */
  let updateAt: number | null = null
  let isTidied = false
  /** Some of these are done for the others. */
  let loading = 0

  const isNow = (until: number | undefined) => until !== undefined && clock.now() < until
  const keyOf = ({ accountId, whole }: Wish) => `${accountId} ${whole}`
  const seasonFrom = async () => seasonStart((await store.currentSeason()) ?? seasonAt(clock.now()))

  /** Own accounts that somebody else has to look at, by the same rule as with a key. spec: TEAM-005, ACC-008 */
  async function ownWishes(): Promise<Wish[]> {
    const from = await seasonFrom()
    return (await store.accounts()).filter(isOwnShown).flatMap((account) => {
      const at = account.notFound ? account.nameCheckedAt : account.checkedAt
      const isAsked = updateAt !== null && (at === null || at < updateAt - JUST_NOW)
      if (!isAsked && !isLookDue(at, { regularly: true, followedUntil: null }, clock.now())) return []
      return [{ accountId: account.id, whole: account.checkedAt === null || (account.listedFrom !== null && account.listedFrom > from), mine: true }]
    })
  }
  const wishes = async () => [...(riot.canAsk() ? [] : await ownWishes()), ...(await teamLoad.wishes())]

  /** How many requests to Riot an account takes. */
  function costOf({ looked, listedFrom, whole, courses, courseless, matches }: OpenRequest, from: number): number {
    const isWhole = !whole || (listedFrom !== null && listedFrom <= from)
    const fresh = !isWhole ? Math.max(SEASON - matches, NEWER) : looked ? NEWER : TEAM_GAMES
    return EACH + fresh + (courses ? courseless + fresh : 0)
  }
  /** Each part of the world has limits of its own. */
  function timeOf(requests: { region: OpenRequest['region']; cost: number }[]): number {
    const sums = new Map<Cluster, number>()
    for (const { region, cost } of requests) {
      const { cluster } = regionOf(region)
      sums.set(cluster, (sums.get(cluster) ?? 0) + cost)
    }
    return Math.max(0, ...[...sums].map(([cluster, n]) => riot.timeFor(cluster, n, 'team')))
  }

  /** Closes what was answered, whoever did it, and returns the rest. */
  async function close(db: Connection, accounts: LinkedAccount[]): Promise<OpenRequest[]> {
    const open = await openRequests(db)
    if (open.length === 0) return open
    const here = new Map(accounts.map(({ id, sharedId }) => [sharedId, id]))
    const finished: string[] = []
    for (const { accountId, courses } of open) {
      const id = here.get(accountId)
      // What Riot did not give when it was asked for it is not waited for.
      if (!courses || id === undefined || (await store.openMatches([id])).length > 0) continue
      if (!(await store.courses([id])).some(({ state, tries }) => state === 'open' && tries === 0)) finished.push(accountId)
    }
    const closed = new Set(await closeAnswered(db, await seasonFrom(), finished))
    // Such as of a team that was deleted.
    const unneeded = open.filter(({ accountId, mine }) => mine && !here.has(accountId)).map(({ accountId }) => accountId)
    if (unneeded.length > 0) await withdrawRequests(db, unneeded)
    return open.filter(({ accountId }) => !closed.has(accountId) && !unneeded.includes(accountId))
  }

  /** Without a key: everything that is due is asked for, and nothing is kept that somebody else could load. spec: TEAM-005 */
  async function ask(db: Connection, accounts: LinkedAccount[], open: OpenRequest[]): Promise<void> {
    const ours = open.filter((request) => request.held === 'here')
    // spec: TEAM-006.S5
    if (ours.length > 0) await giveBackRequests(db, ours.map(({ accountId }) => accountId))
    held.clear()
    elsewhere.clear()
    unanswered = []
    const all = await wishes()
    const own = new Set(accounts.flatMap((account) => (account.own ? [account.id] : [])))
    const there = new Map(accounts.map(({ id, sharedId }) => [id, sharedId]))
    const here = new Map(accounts.map(({ id, sharedId }) => [sharedId, id]))
    for (const { accountId, held } of open) if (held === 'elsewhere' && here.has(accountId)) elsewhere.set(here.get(accountId)!, clock.now() + HELD_FOR)
    const requests = new Map(open.map((request) => [request.accountId, request]))
    const wanted: Wanted[] = []
    asked = new Map()
    ownAsked = null
    for (const { accountId, whole } of all) {
      const sharedId = there.get(accountId)
      if (sharedId === undefined) continue
      const courses = own.has(accountId)
      const before = requests.get(sharedId)
      const since = clock.now() - (before?.age ?? 0)
      asked.set(accountId, since)
      if (courses) ownAsked = Math.min(since, ownAsked ?? since)
      // spec: TEAM-005.S3
      if (!before || (whole && !before.whole) || (courses && !before.courses)) wanted.push({ accountId: sharedId, whole, courses })
    }
    if (wanted.length > 0) {
      await leaveRequests(db, wanted)
      logStep('shared', 'asked', { accounts: wanted.length })
    }
    settled = new Set(all.map(keyOf))
  }

  /** With a key: takes what this app loads now, and finds out what it has to ask the player about. spec: TEAM-006 */
  async function claim(db: Connection, accounts: LinkedAccount[], open: OpenRequest[]): Promise<void> {
    asked = new Map()
    ownAsked = null
    updateAt = null
    const from = await seasonFrom()
    const here = new Map(accounts.map((account) => [account.sharedId, account]))
    const all = await wishes()
    const wishOf = new Map(all.map((wish) => [wish.accountId, wish]))
    const accepted = new Set((await store.teams.requests()).map(({ account }) => account.id))
    const isOpen = new Set(open.map(({ accountId }) => accountId))
    for (const ids of [chosen, putOff, told]) for (const id of ids) if (!isOpen.has(id)) ids.delete(id)
    for (const id of unasked.keys()) if (!isOpen.has(id)) unasked.delete(id)

    if (toGiveBack.size > 0) {
      await giveBackRequests(db, [...toGiveBack])
      for (const request of open) if (toGiveBack.has(request.accountId)) request.held = null
      toGiveBack.clear()
    }
    elsewhere.clear()
    const mine: OpenRequest[] = []
    const rest: OpenRequest[] = []
    for (const request of open) {
      const account = here.get(request.accountId)
      if (account?.own) {
        // Its own update looks at it. spec: ACC-011
        if (!told.has(request.accountId)) sync.start(account.id)
        told.add(request.accountId)
        continue
      }
      if (request.held === 'elsewhere') {
        if (account) elsewhere.set(account.id, clock.now() + HELD_FOR)
        continue
      }
      const wish = account && wishOf.get(account.id)
      // Every match of a season or every course, which somebody wants of their own account. A team here needs less, and gets that
      // without the rest.
      const isMore = request.courses || (request.whole && !wish?.whole)
      const isWanted = !isMore && (request.held === 'here' || request.mine || wish?.mine === true)
      if (isWanted || chosen.has(request.accountId) || (account && accepted.has(account.id))) mine.push(request)
      else rest.push(request)
    }

    // spec: TEAM-006.S1, TEAM-006.S2, TEAM-006.S6
    if (rest.length === 0) isReopened = false
    const fresh = rest.filter(({ accountId }) => !putOff.has(accountId))
    const time = timeOf(fresh.map((request) => ({ region: request.region, cost: costOf(request, from) })))
    const isShort = time + [...unasked.values()].reduce((sum, each) => sum + each, 0) <= WITHOUT_QUESTION
    if (isShort && !isReopened) {
      for (const request of fresh) {
        unasked.set(request.accountId, timeOf([{ region: request.region, cost: costOf(request, from) }]))
        mine.push(request)
      }
    } else if (isQuiet && !isReopened) for (const { accountId } of fresh) putOff.add(accountId)
    const isAccepted = new Set(mine.map(({ accountId }) => accountId))
    unanswered = rest.filter(({ accountId }) => !isAccepted.has(accountId)).map((request) => ({ ...request, localId: here.get(request.accountId)?.id ?? null }))

    const waits = new Set(unanswered.map(({ localId }) => localId))
    const sharedOf = new Map(accounts.map(({ id, sharedId }) => [id, sharedId]))
    const requests = new Map(open.map((request) => [request.accountId, request]))
    const claims: Wanted[] = []
    const localOf = new Map<string, string>()
    for (const { accountId, whole, mine: isOurs } of all) {
      const sharedId = sharedOf.get(accountId)
      if (sharedId === undefined || elsewhere.has(accountId) || (waits.has(accountId) && !isOurs)) continue
      localOf.set(sharedId, accountId)
      const before = requests.get(sharedId)
      if (!before || (whole && !before.whole)) claims.push({ accountId: sharedId, whole, courses: false })
    }
    if (claims.length > 0) await leaveRequests(db, claims)
    for (const request of mine) {
      const { accountId, whole, courses, age } = request
      const local = here.get(accountId)
      // What a team here wanted needs no more than the claim.
      if (request.mine && !courses && local && wishOf.has(local.id)) {
        localOf.set(accountId, local.id)
        continue
      }
      const id = await store.teams.accept(request, { askedAt: clock.now() - age, whole, courses, seasonFrom: from }, clock.now())
      localOf.set(accountId, id)
    }

    const before = new Set(held.keys())
    held.clear()
    if (localOf.size > 0) {
      for (const { accountId, ours, left } of await holdRequests(db, [...localOf.keys()])) {
        ;(ours ? held : elsewhere).set(localOf.get(accountId)!, clock.now() + Math.max(0, left))
      }
    }
    await settleStored([...isOpen])
    settled = new Set(all.map(keyOf))
    if ([...held.keys()].some((id) => !before.has(id))) teamLoad.goOn()
  }

  /** What was accepted here and is not open there any more is done. */
  async function settleStored(isOpen: string[]): Promise<void> {
    const open = new Set(isOpen)
    const exchanged = new Map((await store.exchange.accounts()).map(({ id, sharedId }) => [id, sharedId]))
    const stored = await store.teams.requests()
    const done = stored.filter(({ account }) => {
      const sharedId = exchanged.get(account.id)
      // One that is new here gets its row there with the next exchange.
      return sharedId !== undefined && sharedId !== null && !open.has(sharedId)
    })
    if (done.length > 0) await store.teams.requestsDone(done.map(({ account }) => account.id), clock.now())
    loading = stored.filter(({ account }) => !done.some((each) => each.account.id === account.id) && isNow(held.get(account.id))).length
  }

  const jobs: ForOthers['jobs'] = async () => (held.size === 0 || !isOn() ? [] : await store.teams.requests()).filter(({ account }: { account: AccountRow }) => isNow(held.get(account.id)))

  return {
    /** Called in an exchange, once the looks of the others are here. */
    async settle(db: Connection, accounts: LinkedAccount[]): Promise<void> {
      if (!isTidied) await store.teams.dropRequests(clock.now() - KEPT_FOR, clock.now())
      isTidied = true
      const open = await close(db, accounts)
      await (riot.canAsk() ? claim(db, accounts, open) : ask(db, accounts, open))
      changed()
    },

    /** At the end of an exchange, once what was found here is there. */
    async close(db: Connection, accounts: LinkedAccount[]): Promise<void> {
      if (held.size === 0) return
      const open = new Set((await close(db, accounts)).map(({ accountId }) => accountId))
      for (const { id, sharedId } of accounts) if (!open.has(sharedId)) held.delete(id)
      await settleStored([...open])
      changed()
    },

    /** Something became due, or is about to be loaded, that the shared database does not know of. */
    isUnsettled: async () => (await wishes()).some((wish) => !settled.has(keyOf(wish))),
    /** Also when it has just run out. */
    isHolding: () => held.size > 0,

    /** spec: TEAM-005.S4 — "Update" without a key. */
    update(): void {
      updateAt = riot.canAsk() ? null : clock.now()
    },

    jobs,
    mayLoad: (accountId: string, mine: boolean) => !isOn() || (!isNow(elsewhere.get(accountId)) && (mine || !unanswered.some(({ localId }) => localId === accountId))),
    /** Somebody else is loading one of these. */
    isElsewhere: (accountIds: string[]) => accountIds.some((id) => isNow(elsewhere.get(id))),

    /** Since when the first of these waits. Null: none of them does. spec: TEAM-005.S5 */
    waitsSince(accountIds: string[]): number | null {
      const since = accountIds.flatMap((id) => asked.get(id) ?? [])
      return since.length > 0 ? Math.min(...since) : null
    },

    /** The same of the own accounts. */
    ownWaitsSince: () => (riot.canAsk() ? null : ownAsked),

    page(): ForOthersPage {
      if (!riot.canAsk()) return { question: [], duration: 0, later: 0, loading: 0 }
      const from = seasonStart(seasonAt(clock.now()))
      const open = unanswered.filter(({ accountId }) => !putOff.has(accountId)).map((request) => ({ ...request, cost: costOf(request, from) }))
      return {
        question: open.map(({ accountId, name, tag, region, cost }) => ({ id: accountId, name: `${name}#${tag}`, duration: timeOf([{ region, cost }]) })),
        duration: timeOf(open),
        later: unanswered.length - open.length,
        loading,
      }
    },

    /** spec: TEAM-006.S2, TEAM-006.S4, A-364 */
    async answer(answer: ForOthersAnswer): Promise<void> {
      if (answer.do === 'load') {
        for (const { accountId } of unanswered) (answer.ids.includes(accountId) ? chosen : putOff).add(accountId)
        for (const id of answer.ids) putOff.delete(id)
        isReopened = false
      } else if (answer.do === 'later') {
        for (const { accountId } of unanswered) putOff.add(accountId)
        isQuiet = true
        isReopened = false
      } else if (answer.do === 'ask') {
        putOff.clear()
        isReopened = true
      } else {
        const stored = await store.teams.requests()
        const exchanged = new Map((await store.exchange.accounts()).map(({ id, sharedId }) => [id, sharedId]))
        for (const { account } of stored) {
          const sharedId = exchanged.get(account.id)
          held.delete(account.id)
          if (!sharedId) continue
          toGiveBack.add(sharedId)
          putOff.add(sharedId)
          chosen.delete(sharedId)
          unasked.delete(sharedId)
        }
        await store.teams.requestsDone(stored.map(({ account }) => account.id), clock.now())
        loading = 0
      }
      changed()
      hasNews()
    },
  }
}

export type ShareRequests = ReturnType<typeof createShareRequests>
