// Gives what was entered by hand here, and takes what was entered elsewhere. spec: TEAM-007
import { entryId, inSteps, teamOf, type BackKind, type DeletedEntry, type EntryAccount, type EntryNews, type EntryPage, type SharedPoolRow } from '../core/entry'
import { isAsSent, type Change, type News } from '../data/entries'
import { newestPlace, readEntries, sendEntries } from '../data/shared/entries'
import { codeOf, type Sql } from '../data/shared/sql'
import type { Store } from '../data/store'
import type { Clock } from '../sources/limiter'
import type { ExchangePart } from './exchange'
import { logError } from './log'
import { whileStill } from './service'
import { isOfContent } from './shareMatches'
import type { TeamLoad } from './teamLoad'

interface Parts {
  store: Store
  clock: Clock
  teamLoad?: Pick<TeamLoad, 'start' | 'stop'>
  /** Takes accounts as own ones. */
  adopt(accounts: EntryAccount[]): Promise<void>
  /** The name of a team for those who are not in the shared own team. */
  leftover(): string
  /** Teams or matches may be others now. */
  arrived(): void
  /** A code is there. Without one nobody else changes anything, and the pages say nothing about it. spec: TEAM-001.S3 */
  isOn(): boolean
  changed(): void
}

/** One entry has up to 200 KB, and a page must also come through a slow line. */
const PAGE = 100
/** So many are stored, or given, in one go: the app stays fast meanwhile (NFR-PERF-001). */
const STEP = 25

export function createShareEntries({ store: { entries, changeAccount, champions }, clock, teamLoad, adopt, leftover, arrived, isOn, changed }: Parts) {
  const pause = () => new Promise((done) => setImmediate(done))
  const dated = <T extends { age: number }>(entry: T) => ({ ...entry, at: clock.now() - entry.age })

  async function readNews(db: Sql, place: string, goOn: () => boolean): Promise<News[]> {
    const news: News[] = []
    for (let from: Parameters<typeof readEntries>[1] | null = place; from !== null && goOn(); ) {
      const page = await readEntries(db, from, PAGE)
      news.push(...entries.unknown(page.entries.map(dated)))
      from = page.next
    }
    return news
  }

  async function take(news: News[], player: string | null, goOn: () => boolean): Promise<void> {
    // First, so that the accounts are own ones when the player becomes "me". It stops the loader by itself. spec: TEAM-007.S8
    const { added, gone } = entries.accountsOfMe(news, player)
    if (added.length > 0) await adopt(added)
    await whileStill(teamLoad, async () => {
      for (const id of gone) await changeAccount(id, { removedAt: clock.now() }, clock.now())
      await store(news, player, goOn)
    })
  }

  /** One that cannot be stored holds up no other one. spec: TEAM-013.S4 */
  function takeStep(step: News[], player: string | null): void {
    try {
      entries.take(step, player, leftover(), clock.now())
    } catch (error) {
      if (!isOfContent(error)) throw error
      if (step.length > 1) for (const each of step) takeStep([each], player)
      else logError('shared', error)
    }
  }

  async function store(news: News[], player: string | null, goOn: () => boolean): Promise<void> {
    for (const step of inSteps(news, STEP)) {
      if (!goOn()) return
      takeStep(step, player)
      await pause()
    }
  }

  /** One that the database does not accept holds up no other one. */
  async function send(db: Sql, changes: Change[]): Promise<Map<string, News>> {
    try {
      const answers = await sendEntries(db, changes.map((change) => ({ ...change, age: clock.now() - change.at })))
      return new Map([...answers].map(([id, entry]) => [id, dated(entry)]))
    } catch (error) {
      if (!/^2[23]/.test(codeOf(error) ?? '')) throw error
      if (changes.length > 1) {
        const answers = new Map<string, News>()
        for (const change of changes) for (const [id, entry] of await send(db, [change])) answers.set(id, entry)
        return answers
      }
      logError('shared', error)
      return new Map()
    }
  }

  /** True when somebody else was newer. */
  async function give(db: Sql, changes: Change[], player: string | null, goOn: () => boolean): Promise<boolean> {
    let isNew = false
    for (const step of inSteps(changes, STEP)) {
      if (!goOn()) return isNew
      const answers = await send(db, step)
      const store = async () => entries.given(step, answers, player, clock.now())
      const isOvertaken = step.some((change) => {
        const answer = answers.get(entryId(change))
        return answer !== undefined && !isAsSent(change, answer)
      })
      if (isOvertaken ? await whileStill(teamLoad, store) : await store()) isNew = true
    }
    return isNew
  }

  const part: ExchangePart = {
    async exchange({ db, databaseId, me: { player } }, goOn) {
      const place = await newestPlace(db)
      const from = entries.begin({ databaseId, player, place }, clock.now())
      const news = await readNews(db, from, goOn)
      if (!goOn()) return false
      // What was written here about a team that is deleted goes first, or nobody could bring it back.
      const gone = new Set(news.flatMap((each) => (each.kind === 'team' && each.deleted ? each.key : [])))
      const ofGone = gone.size > 0 ? entries.changes(player, clock.now()).filter((change) => change.kind !== 'team' && gone.has(teamOf(change) ?? '')) : []
      await give(db, ofGone, player, goOn)
      if (news.length > 0) {
        await take(news, player, goOn)
        arrived()
      }
      // Only now: what came may be newer than what was changed here.
      const at = clock.now()
      const isOvertaken = await give(db, entries.changes(player, at), player, goOn)
      // What had been changed here as well, and is as it was again.
      const left = entries.unknown(news)
      if (left.length > 0) await take(left, player, goOn)
      if (goOn()) {
        // Otherwise it is read once more the next time.
        if (entries.unknown(news).length === 0) entries.taken(place, clock.now())
        entries.done(at)
      }
      if (isOvertaken) arrived()
      return news.length > 0 || isOvertaken
    },
  }
  return {
    ...part,

    /** spec: TEAM-007.S1 */
    getEntryNews: async (kind: BackKind, id: string): Promise<EntryNews | null> => (isOn() ? entries.news(kind, id, clock.now()) : null),
    /** The player has read who overtook them. */
    readEntryNews: async (kind: BackKind, id: string): Promise<void> => entries.read(kind, id),
    getOvertaken: async (page: EntryPage): Promise<string | null> => (isOn() ? entries.overtakenOn(page) : null),
    readOvertaken: async (page: EntryPage): Promise<void> => entries.readOn(page),
    /** spec: TEAM-007.S4 */
    getDeleted: async (kind: BackKind): Promise<DeletedEntry[]> => (isOn() ? entries.deleted(kind, clock.now()) : []),
    async bringBackEntry(kind: BackKind, id: string): Promise<void> {
      entries.bringBack(kind, id, clock.now())
      arrived()
      changed()
    },
    /** spec: TEAM-007.S3 */
    async getSharedPool(player: string): Promise<SharedPoolRow[]> {
      const pool = isOn() ? entries.poolOf(player) : []
      const named = new Map((pool.length > 0 ? await champions() : []).map((champion) => [champion.id, champion]))
      return pool.flatMap(({ championId, status, role, rating, goal, plannedAt }) => {
        const plan = plannedAt === null || goal === null ? null : { goal, since: plannedAt }
        // Nothing is left of what was once set for it.
        if (status === null && rating === null && plan === null) return []
        return { champion: named.get(championId) ?? { id: championId, name: `#${championId}` }, status, role, rating, plan }
      })
    },
  }
}

/** What the pages ask about it. */
export type EntryService = Omit<ReturnType<typeof createShareEntries>, 'exchange'>
