// The guests, and the accounts that only they need. spec: LOOK, ADR-0006
import { and, asc, desc, eq, gte, inArray, isNull, lt, ne, not, or } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/better-sqlite3'
import { alias } from 'drizzle-orm/sqlite-core'
import { randomUUID } from 'node:crypto'
import type { GoneGuest } from '../core/guest'
import { MINUTE_15 } from '../core/match'
import type { RegionId } from '../core/regions'
import { counted } from './counted'
import { leaveGuests } from './guestAccounts'
import { withRanks, type AccountRow } from './ranks'
import { account, goneGuest, guest, guestAccount, match, matchCourse, matchPlayer } from './schema'
import { cleanUp, isPerson, isShown, rowOf, type Person, type Tx } from './teams'

type Db = ReturnType<typeof drizzle>

export interface StoredGuest {
  id: string
  kept: boolean
  createdAt: number
  openedAt: number
  /** The days until it goes begin here. */
  countsFrom: number
  /** When a new look was asked for. */
  renewedAt: number | null
  /** The gold at 15 minutes of its games is wanted. */
  courses: boolean
  /** In the order they were entered. Never none. */
  accounts: AccountRow[]
}

export interface GuestStore {
  /** The one that was opened last comes first. */
  list(): Promise<StoredGuest[]>
  /** `existed`: the guest who has this account already, and nothing was added. */
  add(found: Person, region: RegionId, kept: boolean, at: number): Promise<{ id: string; existed: boolean }>
  /** Null: a guest has this account already. */
  addAccount(guestId: string, found: Person, region: RegionId, at: number): Promise<string | null>
  /** Whether this person is an own account in the sidebar or belongs to a guest already, apart from this account. */
  holds(accountId: string, found: Person, region: RegionId): Promise<boolean>
  /** No load for it may be running, like with the next two. The last one stays. */
  removeAccount(guestId: string, accountId: string, at: number): Promise<void>
  /** With everything that nobody else needs. */
  remove(guestId: string, at: number): Promise<void>
  /** Like `remove`, and notes who is gone. spec: LOOK-004.S3 */
  letGo(guestIds: string[], at: number): Promise<void>
  /** Either way its days begin anew. */
  keep(guestId: string, kept: boolean, at: number): Promise<void>
  opened(guestId: string, at: number): Promise<void>
  /** A new look at every guest. */
  renew(at: number): Promise<void>
  wantCourses(guestId: string, wanted: boolean, at: number): Promise<void>
  /** The counted games of these accounts since then whose course is missing and may still be had, the newest first. */
  openCourses(accountIds: string[], since: number): Promise<{ matchId: string; accountId: string }[]>
  gone(): Promise<GoneGuest[]>
  forgetGone(id: string | null): Promise<void>
}

/** `write` runs a change that touches no games. `changed` is called when matches of accounts may have changed. */
export function createGuestStore(db: Db, write: (change: () => unknown) => void, changed: () => void, season: () => number | null, mostTries: number): GuestStore {
  const other = alias(matchPlayer, 'other')
  const linksOf = (tx: Tx, guestId: string) => tx.select().from(guestAccount).where(eq(guestAccount.guestId, guestId)).orderBy(asc(guestAccount.position)).all()
  const guestOf = (tx: Tx, accountId: string) => tx.select({ id: guestAccount.guestId }).from(guestAccount).where(eq(guestAccount.accountId, accountId)).get()?.id

  function drop(tx: Tx, guestId: string, at: number): void {
    const accounts = linksOf(tx, guestId).map(({ accountId }) => accountId)
    tx.delete(guestAccount).where(eq(guestAccount.guestId, guestId)).run()
    tx.delete(guest).where(eq(guest.id, guestId)).run()
    cleanUp(tx, accounts, at)
  }
  const set = (guestId: string, values: Partial<typeof guest.$inferInsert>, at: number) => write(() => db.update(guest).set({ ...values, updatedAt: at }).where(eq(guest.id, guestId)).run())

  return {
    async list() {
      const guests = db.select().from(guest).orderBy(desc(guest.openedAt), asc(guest.id)).all()
      if (guests.length === 0) return []
      const links = db
        .select({ guestId: guestAccount.guestId, account })
        .from(guestAccount)
        .innerJoin(account, eq(account.id, guestAccount.accountId))
        .orderBy(asc(guestAccount.position))
        .all()
      const ranked = withRanks(db, links.map((link) => link.account), season())
      return guests.map(({ updatedAt: _, ...each }) => ({ ...each, accounts: ranked.filter((__, i) => links[i]!.guestId === each.id) })).filter(({ accounts }) => accounts.length > 0)
    },

    async add(found, region, kept, at) {
      const result = db.transaction((tx) => {
        const accountId = rowOf(tx, found, region, at)
        const known = guestOf(tx, accountId)
        if (known !== undefined) return { id: known, existed: true }
        const id = randomUUID()
        tx.insert(guest).values({ id, kept, createdAt: at, openedAt: at, countsFrom: at, renewedAt: null, courses: false, updatedAt: at }).run()
        tx.insert(guestAccount).values({ id: randomUUID(), guestId: id, accountId, position: 0, updatedAt: at }).run()
        return { id, existed: false }
      })
      changed()
      return result
    },
    async addAccount(guestId, found, region, at) {
      const result = db.transaction((tx) => {
        if (!tx.select({ id: guest.id }).from(guest).where(eq(guest.id, guestId)).get()) throw new Error('Unknown guest')
        const accountId = rowOf(tx, found, region, at)
        if (guestOf(tx, accountId) !== undefined) return null
        const position = Math.max(-1, ...linksOf(tx, guestId).map((link) => link.position)) + 1
        tx.insert(guestAccount).values({ id: randomUUID(), guestId, accountId, position, updatedAt: at }).run()
        return accountId
      })
      changed()
      return result
    },
    async holds(accountId, found, region) {
      const guests = new Set(db.select({ id: guestAccount.accountId }).from(guestAccount).all().map(({ id }) => id))
      return db.select().from(account).all().some((row) => row.id !== accountId && (isShown(row) || guests.has(row.id)) && isPerson(row, found, region))
    },
    async removeAccount(guestId, accountId, at) {
      db.transaction((tx) => {
        const links = linksOf(tx, guestId)
        if (links.length < 2 || !links.some((link) => link.accountId === accountId)) throw new Error('This account cannot be taken out')
        leaveGuests(tx, accountId)
        cleanUp(tx, [accountId], at)
        // Older games of the others are among the newest now, so their lists are needed again. spec: LOOK-006.S2
        const others = links.flatMap((link) => (link.accountId === accountId ? [] : [link.accountId]))
        tx.update(account).set({ checkedAt: null, updatedAt: at }).where(and(inArray(account.id, others), not(and(eq(account.own, true), isNull(account.removedAt))!))).run()
      })
      changed()
    },

    async remove(guestId, at) {
      db.transaction((tx) => drop(tx, guestId, at))
      changed()
    },
    async letGo(guestIds, at) {
      db.transaction((tx) => {
        for (const guestId of guestIds) {
          const first = linksOf(tx, guestId)[0]
          const row = first && tx.select({ name: account.name, tag: account.tag, region: account.region }).from(account).where(eq(account.id, first.accountId)).get()
          drop(tx, guestId, at)
          if (row) tx.insert(goneGuest).values({ id: randomUUID(), ...row, goneAt: at, updatedAt: at }).run()
        }
      })
      changed()
    },

    keep: async (guestId, kept, at) => set(guestId, { kept, countsFrom: at }, at),
    opened: async (guestId, at) => set(guestId, { openedAt: at, countsFrom: at }, at),
    renew: async (at) => write(() => db.update(guest).set({ renewedAt: at, updatedAt: at }).run()),
    wantCourses: async (guestId, wanted, at) => set(guestId, { courses: wanted }, at),
    async openCourses(accountIds, since) {
      if (accountIds.length === 0) return []
      return db
        .select({ matchId: match.riotId, accountId: matchPlayer.accountId })
        .from(matchPlayer)
        .innerJoin(match, eq(match.id, matchPlayer.matchId))
        // Only against a lane opponent there is a difference.
        .innerJoin(other, and(eq(other.matchId, matchPlayer.matchId), ne(other.side, matchPlayer.side), eq(other.role, matchPlayer.role)))
        .leftJoin(matchCourse, eq(matchCourse.matchId, match.id))
        .where(
          and(
            inArray(matchPlayer.accountId, accountIds),
            counted,
            gte(match.seconds, MINUTE_15),
            gte(match.startedAt, since),
            isNull(matchCourse.body),
            or(isNull(matchCourse.tries), lt(matchCourse.tries, mostTries)),
          ),
        )
        .orderBy(desc(match.startedAt), desc(match.riotId))
        .all()
        .map(({ matchId, accountId }) => ({ matchId, accountId: accountId! }))
    },

    async gone() {
      const { id, name, tag, region, goneAt } = goneGuest
      return db.select({ id, name, tag, region, goneAt }).from(goneGuest).orderBy(desc(goneGuest.goneAt), asc(goneGuest.name)).all()
    },
    async forgetGone(id) {
      write(() => db.delete(goneGuest).where(id === null ? undefined : eq(goneGuest.id, id)).run())
    },
  }
}
