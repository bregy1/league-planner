// The matches, and what the newest look at each account found: given to the shared database, and taken from there.
// How it works: spec/tech/sharing.md. spec: TEAM-004
import { numberOf, sameRiotId, seasonAt } from '../core/match'
import { CLOCK_SLACK } from '../core/refresh'
import { mergePeaks } from '../core/seen'
import type { SharingProgress } from '../core/sharing'
import { addAccounts, findAccounts, giveLook, giveName, givePeaks, type SharedAccount } from '../data/shared/accounts'
import { FORM, pack, READ, reduced } from '../data/shared/forms'
import { giveMatches, LARGEST_PART, partsOf, partsSince, partsThere, placeNow, seatsSince, type SharedPart, type SharedSeat } from '../data/shared/matches'
import { SharedError, type Connection } from '../data/shared/sql'
import type { ExchangedAccount } from '../data/exchange'
import type { Link, Store } from '../data/store'
import type { Clock } from '../sources/limiter'
import type { ExchangePart } from './exchange'
import { logError, logStep } from './log'
import type { ShareRequests } from './shareRequests'

interface Parts {
  store: Store
  clock: Clock
  /** Who loads what. spec: TEAM-005, TEAM-006 */
  requests: Pick<ShareRequests, 'settle' | 'close'>
  /** Something that a page shows was stored. */
  changed(): void
}

/** So many matches in one request: about 400 KB. */
const MATCHES = 40
/** After so many steps the pages say how far it is. */
const STEPS_SHOWN = 5
/** So many IDs in one request. */
const IDS = 1_000
/** So many matches are packed or stored before the pages get their turn. */
const IN_A_ROW = 4
/** Two clocks and the way through the net: what differs by less is the same look. */
const SAME_LOOK = 60_000
/** So long after the last look here the newest matches of a look there still go back to it, whoever plays. */
const NO_GAP = 7 * 24 * 60 * 60 * 1000

const PARTS = ['match', 'course', 'kills'] as const

/** What is wrong is what was to be stored, and not the disk or the file. */
export function isOfContent(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code
  return !(error instanceof SharedError) && (typeof code !== 'string' || code.startsWith('SQLITE_CONSTRAINT'))
}

const chunks = <T>(list: T[], size: number): T[][] => Array.from({ length: Math.ceil(list.length / size) }, (_, i) => list.slice(i * size, (i + 1) * size))
const breathe = () => new Promise<void>((resolve) => setImmediate(resolve))
const newestFirst = (a: string, b: string) => numberOf(b) - numberOf(a)
const isSame = (a: Pick<SharedAccount, 'region' | 'name' | 'tag'>, b: Pick<SharedAccount, 'region' | 'name' | 'tag'>) =>
  a.region === b.region && sameRiotId(`${a.name}#${a.tag}`, `${b.name}#${b.tag}`)
/** What was typed may be longer than any name of Riot, and the database does not take it. */
const canBeThere = ({ name, tag }: ExchangedAccount) => name.length > 0 && name.length <= 32 && tag.length > 0 && tag.length <= 16

type Linked = ExchangedAccount & { sharedId: string }
/** An account here and its row there, as it was when it was read. */
interface Pair {
  account: Linked
  there: SharedAccount
  readAt: number
}
/** When it was last looked at, here or by somebody whose look was taken. */
const latestHere = ({ notFound, nameCheckedAt, checkedAt, lookAt }: ExchangedAccount) => Math.max((notFound ? nameCheckedAt : checkedAt) ?? 0, lookAt ?? 0)
const isLinked = (account: ExchangedAccount): account is Linked => account.sharedId !== null

export function createShareMatches({ store, clock, requests, changed }: Parts) {
  const local = store.exchange
  let progress: SharingProgress | null = null
  /** Accounts here that have no row of their own there, so nothing is taken for them. */
  const alone = new Set<string>()

  /** How long ago Riot said here that an account is called so. Null: it never did. */
  const saidAge = ({ notFound, nameCheckedAt }: ExchangedAccount) => (notFound || nameCheckedAt === null ? null : Math.max(0, clock.now() - nameCheckedAt))

  /** Finds every account there, or adds it. Returns them with what is known there. */
  async function meet(db: Connection): Promise<Pair[]> {
    const accounts = (await local.accounts()).filter(canBeThere)
    const look = () => findAccounts(db, accounts.flatMap(({ sharedId }) => sharedId ?? []), accounts)
    const of = (found: SharedAccount[], account: ExchangedAccount) => found.find(({ id }) => id === account.sharedId) ?? found.find((each) => isSame(each, account))
    let found = await look()
    const missing = accounts.filter((account) => !of(found, account))
    if (missing.length > 0) {
      await addAccounts(db, missing.map((account) => ({ region: account.region, name: account.name, tag: account.tag, namedAge: saidAge(account) })))
      found = await look()
    }
    const readAt = clock.now()
    const met = new Set<string>()
    const pairs: Pair[] = []
    alone.clear()
    for (const account of accounts) {
      const there = of(found, account)
      // Two rows here that are one person there, until the names are right again.
      if (!there || met.has(there.id)) {
        alone.add(account.id)
        continue
      }
      met.add(there.id)
      if (there.id !== account.sharedId) {
        await local.isThere(account.id, there.id)
        Object.assign(account, { place: '0', lookAt: null })
      }
      pairs.push({ account: { ...account, sharedId: there.id }, there, readAt })
    }
    return pairs
  }

  /** spec: TEAM-004.S1, TEAM-004.S3 */
  async function give(db: Connection, accounts: Linked[], goOn: () => boolean): Promise<void> {
    const sharedIds = new Map(accounts.map(({ id, sharedId }) => [id, sharedId]))
    const here = new Map(accounts.map(({ id, sharedId }) => [sharedId, id]))
    const ungiven = await local.ungiven()
    // Somebody else may have given them already.
    for (const ids of chunks(ungiven, IDS)) await local.notePartsThere(await partsThere(db, ids))
    const left = ungiven.length > 0 ? await local.ungiven() : []
    for (const [index, ids] of chunks(left, MATCHES).entries()) {
      if (!goOn()) return
      progress = { way: 'giving', done: index * MATCHES, all: left.length }
      // For the box alone, so not with every step.
      if (index % STEPS_SHOWN === 0) changed()
      const parts: SharedPart[] = []
      const given: { matchId: string; part: SharedPart['part'] }[] = []
      const seats: SharedSeat[] = []
      for (const [n, match] of (await local.toGive(ids)).entries()) {
        const add = (part: SharedPart['part'], body: string) => {
          given.push({ matchId: match.matchId, part })
          if (Buffer.byteLength(body, 'base64') <= LARGEST_PART) parts.push({ matchId: match.matchId, part, copy: match.copies[part] ?? 1, form: FORM, body })
        }
        try {
          if (match.raw !== null) add('match', pack(reduced(match.raw)))
        } catch (error) {
          // An answer that cannot be read is not given, and does not hold up the others.
          logError('shared', error)
          given.push(...PARTS.map((part) => ({ matchId: match.matchId, part })))
          continue
        }
        if (match.course) add('course', match.course.toString('base64'))
        if (match.kills) add('kills', match.kills.toString('base64'))
        seats.push(...match.seats.flatMap(({ accountId, player }) => (sharedIds.has(accountId) ? [{ matchId: match.matchId, accountId: sharedIds.get(accountId)!, player }] : [])))
        if (n % IN_A_ROW === 0) await breathe()
      }
      await giveMatches(db, parts, seats)
      await local.noteParts(given)
      await local.noteSeats(seats.map(({ matchId, accountId }) => ({ matchId, accountId: here.get(accountId)! })))
    }
    if (left.length > 0) logStep('shared', 'given', { matches: left.length })
  }

  /** The first copy that can be read counts. Null: there is none. `newer`: one is of a form that only a newer app knows. */
  function read<T>(copies: SharedPart[], as: (body: string) => T): { value: T | null; newer: boolean } {
    for (const { form, body } of copies) {
      if (form > FORM) continue
      try {
        return { value: as(body), newer: false }
      } catch {
        // Somebody put in something else. The next one may be right.
      }
    }
    return { value: null, newer: copies.some(({ form }) => form > FORM) }
  }

  /** Stores what of these matches is missing here. True when something did. */
  async function storeMissing(db: Connection, ids: string[], links: Map<string, Link[]>): Promise<boolean> {
    const here = await local.stored(ids)
    const isMissing = ({ matchId, part }: Pick<SharedPart, 'matchId' | 'part'>) => {
      const stored = here.get(matchId)
      return part === 'match' ? !stored : !stored?.[part]
    }
    const wanted = (await partsThere(db, ids)).filter(isMissing)
    const parts = wanted.length > 0 ? await partsOf(db, wanted) : []
    const broken: { matchId: string; part: SharedPart['part']; broken: number }[] = []
    const copies = (id: string, name: SharedPart['part']) => parts.filter(({ matchId, part }) => matchId === id && part === name)
    function takePart<T>(id: string, name: SharedPart['part'], as: (body: string) => T): T | null {
      const found = copies(id, name)
      if (found.length === 0) return null
      const answer = read(found, as)
      if (answer.value === null && !answer.newer) broken.push({ matchId: id, part: name, broken: found.at(-1)!.copy })
      return answer.value
    }
    /** True when something was stored. */
    async function storeOne(id: string): Promise<boolean> {
      const stored = here.get(id)
      const mine = links.get(id) ?? []
      let some = false
      if (!stored) {
        const taken = takePart(id, 'match', (body) => {
          const answer = READ.match(body, clock.now())
          if (answer.match.id !== id) throw new Error('Another match')
          return answer
        })
        // Without the match itself the rest is of no use.
        if (!taken) return false
        await store.saveMatch(taken.match, taken.raw, mine, clock.now(), 'others')
        await local.noteParts([{ matchId: id, part: 'match' }])
        some = true
      } else if (mine.some(({ accountId }) => !stored.accountIds.has(accountId))) {
        await store.linkMatch(id, mine, clock.now(), 'others')
        some = true
      }
      const course = takePart(id, 'course', READ.course)
      if (course) await store.saveCourse(id, course, clock.now(), { fromRiot: false })
      const kills = takePart(id, 'kills', READ.kills)
      if (kills) await store.strengths.saveKills(id, kills, clock.now())
      await local.noteParts([...(course ? [{ matchId: id, part: 'course' as const }] : []), ...(kills ? [{ matchId: id, part: 'kills' as const }] : [])])
      return some || Boolean(course || kills)
    }
    let some = false
    for (const [n, id] of ids.entries()) {
      try {
        if (await storeOne(id)) some = true
      } catch (error) {
        if (!isOfContent(error)) throw error
        // It has the right form and cannot be stored all the same. It holds up no other one. spec: TEAM-013.S4
        logError('shared', error)
        for (const part of PARTS) if (copies(id, part).length > 0) broken.push({ matchId: id, part, broken: copies(id, part).at(-1)!.copy })
      }
      if (n % IN_A_ROW === 0) await breathe()
    }
    await local.noteParts(broken)
    await local.noteSeats([...links].flatMap(([matchId, each]) => (ids.includes(matchId) ? each.map(({ accountId }) => ({ matchId, accountId })) : [])))
    return some
  }

  /** spec: TEAM-004.S2 — false when it was ended before everything was there. */
  async function take(db: Connection, accounts: Linked[], place: string, goOn: () => boolean): Promise<boolean> {
    const here = new Map(accounts.map(({ id, sharedId }) => [sharedId, id]))
    const links = new Map<string, Link[]>()
    const ids = new Set<string>()
    for (const from of new Set(accounts.map((account) => account.place))) {
      const these = accounts.filter((account) => account.place === from).map(({ sharedId }) => sharedId)
      for (const { matchId, accountId, player } of await seatsSince(db, these, from)) {
        links.set(matchId, [...(links.get(matchId) ?? []), { accountId: here.get(accountId)!, number: player }])
        ids.add(matchId)
      }
      for (const id of await partsSince(db, these, from)) ids.add(id)
    }
    let taken = 0
    for (const [index, some] of chunks([...ids].sort(newestFirst), MATCHES).entries()) {
      if (!goOn()) return false
      progress = { way: 'taking', done: index * MATCHES, all: ids.size }
      if (await storeMissing(db, some, links)) {
        taken += some.length
        changed()
      }
    }
    await local.notePlace(accounts.map(({ id }) => id), place)
    if (taken > 0) logStep('shared', 'taken', { matches: taken })
    return true
  }

  /** Also when only the way of writing differs: a name that Riot said is written as Riot writes it. True when it is another one. */
  async function takeName({ id, ...here }: Linked, { region, name, tag, namedAge }: SharedAccount, readAt: number, all: ExchangedAccount[]): Promise<boolean> {
    if ((name === here.name && tag === here.tag) || namedAge === null || readAt - namedAge <= (here.nameCheckedAt ?? 0) + SAME_LOOK) return false
    if (all.some((each) => each.id !== id && isSame(each, { region, name, tag }))) return false
    await store.changeAccount(id, { name, tag }, clock.now())
    return true
  }

  /** What Riot said here later than there. */
  async function giveNewName(db: Connection, account: Linked, there: SharedAccount, readAt: number): Promise<void> {
    const age = saidAge(account)
    if ((account.name === there.name && account.tag === there.tag) || age === null) return
    if (there.namedAge !== null && clock.now() - age <= readAt - there.namedAge) return
    if (await giveName(db, there.id, account, age)) return
    // Another row there has this name by now: then that one is this account.
    const [other] = await findAccounts(db, [], [account])
    if (other) await local.isThere(account.id, other.id)
  }

  /** spec: TEAM-004.S6 — true when something changed here. */
  async function takeLook(account: Linked, { look }: SharedAccount, readAt: number): Promise<boolean> {
    if (!look) return false
    const { id, own } = account
    const at = readAt - look.age
    if (at <= latestHere(account) + SAME_LOOK) return false
    const now = clock.now()
    if (look.notFound) {
      // Under another key Riot may still know the player ID of somebody who has another name by now.
      if (account.puuid === null) await store.changeAccount(id, { notFound: true, nameCheckedAt: at }, now)
      await local.noteLook(id, at)
      return account.puuid === null
    }
    const complete = account.checkedAt !== null && at - account.checkedAt < NO_GAP
    // An own account lists everything Riot has, unless this says since when. One of a team says it the other way round.
    const knownFrom = account.checkedAt === null ? null : own ? (account.listedFrom ?? 0) : account.listedFrom
    const from = complete && knownFrom !== null ? Math.min(knownFrom, look.listedFrom ?? knownFrom) : look.listedFrom
    await store.changeAccount(
      id,
      {
        ...(look.level !== null && { level: look.level, icon: look.icon ?? account.icon, levelAt: at }),
        ...{ notFound: false, checkedAt: at, masteryAt: at, listedFrom: own ? (from === 0 ? null : (from ?? at)) : from },
      },
      now,
    )
    const rankAt = at + Math.max(0, ...Object.values(look.ranks).map(({ later = 0 }) => later))
    const rankHere = await local.rankedAt(id)
    // This app may have asked for the rank since then. A time from the future is of a clock that was wrong. spec: ACC-019.S5
    if (rankHere === null || rankHere <= rankAt || rankHere > now + CLOCK_SLACK) await store.saveRanks(id, look.ranks, rankAt)
    await store.saveMastery(id, look.mastery, at)
    await local.noteLook(id, at)
    return true
  }

  /** What this app has found at Riot, once all of its matches are stored. */
  async function lookOf(account: Linked) {
    const { id, own, notFound, nameCheckedAt, checkedAt, masteryAt, listedFrom, level, icon } = account
    const at = notFound ? nameCheckedAt : checkedAt
    if (at === null || at <= (account.lookAt ?? 0)) return null
    if (notFound) return { at, level: null, icon: null, ranks: {}, mastery: [], listedFrom: null, notFound }
    if (masteryAt === null || (await store.openMatches([id])).length > 0) return null
    return { at, level, icon, ranks: await local.ranks(id, at), mastery: await local.mastery(id), listedFrom: own ? (listedFrom ?? 0) : listedFrom, notFound }
  }

  /** What the others have found. True when something changed here. */
  async function takeLooks(pairs: Pair[]): Promise<boolean> {
    let some = false
    const all = await local.accounts()
    const latest = seasonAt(clock.now()) + 1
    for (const { account: before, there, readAt } of pairs) {
      const account = all.find(({ id }) => id === before.id)
      if (!account || !isLinked(account)) continue
      if (await takeName(account, there, readAt, all)) some = true
      if (await takeLook(account, there, readAt)) some = true
      // After the ranks, which begin a season.
      const peaks = there.peaks.filter(({ season }) => season <= latest)
      if (await local.addPeaks(account.id, peaks, clock.now())) some = true
    }
    return some
  }

  async function giveLooks(db: Connection, pairs: Pair[], goOn: () => boolean): Promise<void> {
    for (const { account: before, there, readAt } of pairs) {
      if (!goOn()) return
      // It may have been looked at while the matches were on their way.
      const account = (await local.accounts()).find(({ id }) => id === before.id)
      if (!account || !isLinked(account)) continue
      const look = await lookOf(account)
      if (look) {
        await giveLook(db, account.sharedId, { ...look, age: clock.now() - look.at })
        await local.noteLook(account.id, look.at)
      }
      const peaks = mergePeaks(await local.peaks(account.id), there.peaks)
      if (JSON.stringify(peaks) !== JSON.stringify(there.peaks)) await givePeaks(db, account.sharedId, peaks)
      // One that was found in this exchange. Last, because it may turn out to be another row there.
      await giveNewName(db, account, there, readAt)
    }
  }

  /**
   * Before the teams, which name their accounts by Riot ID: who has another name since, there or here. An app that got the team
   * first would take the new name for somebody it does not know. The rest of the look comes after the matches.
   */
  const names: ExchangePart = {
    async exchange({ db, databaseId }) {
      await local.begin(databaseId)
      const all = await local.accounts()
      const linked = all.filter(isLinked)
      if (linked.length === 0) return false
      const found = await findAccounts(db, linked.map(({ sharedId }) => sharedId), [])
      const readAt = clock.now()
      let some = false
      for (const account of linked) {
        const there = found.find(({ id }) => id === account.sharedId)
        if (!there) continue
        if (await takeName(account, there, readAt, all)) some = true
        else await giveNewName(db, account, there, readAt)
      }
      return some
    },
  }

  const part: ExchangePart = {
    async exchange({ db, databaseId }, goOn, taken) {
      try {
        await local.begin(databaseId)
        // Before anything is read, so that nothing that comes meanwhile is missed.
        const place = await placeNow(db)
        const pairs = await meet(db)
        const accounts = pairs.map(({ account }) => account)
        if (!(await take(db, accounts, place, goOn))) return false
        // Only now: a look says that all matches up to it are here.
        const some = await takeLooks(pairs)
        const linked = accounts.map(({ id, sharedId, own }) => ({ id, sharedId, own }))
        if (goOn()) await requests.settle(db, linked)
        taken()
        await give(db, accounts, goOn)
        await giveLooks(db, pairs, goOn)
        if (goOn()) await requests.close(db, linked)
        return some
      } finally {
        progress = null
      }
    },
  }
  return {
    ...part,
    names,
    progress: () => progress,
    /** Somebody was added of whom the shared database may know something already. */
    isAnybodyNew: async () => (await local.accounts()).some((account) => canBeThere(account) && account.place === '0' && !alone.has(account.id)),
  }
}

export type ShareMatches = ReturnType<typeof createShareMatches>
