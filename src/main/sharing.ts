// The shared database: the activation code of this PC, and the part for whoever looks after the database.
// How it works: spec/tech/sharing.md. spec: TEAM-001, TEAM-003, TEAM-012
import { randomBytes, randomInt } from 'node:crypto'
import { makeCode, readCode, readOwnerLogin, type Access } from '../core/activation'
import { accountKey } from '../core/entry'
import { codeName, type CodeFor, type CodeProblem, type CodeResult, type MadeCode, type OwnerPage, type OwnerProblem, type OwnerResult, type Sharing, type SharingProblem } from '../core/sharing'
import type { Problem } from '../core/types'
import { blockLogin, makeLogin, newPassword, unblockLogin } from '../data/shared/logins'
import { isOwner, noteSeen, people, whoAmI, type CodeAccount, type Me } from '../data/shared/people'
import { sizeOf } from '../data/shared/accounts'
import { codeOf, SharedError, USED_UP, type Connect, type Connection } from '../data/shared/sql'
import { NEEDED_STEPS, STEPS } from '../data/shared/tables'
import { tryCode } from '../data/shared/trial'
import { migrate, NewerDatabase, readMeta } from '../data/shared/versions'
import type { Store } from '../data/store'
import type { Clock } from '../sources/limiter'
import type { CodeStore } from './codeStore'
import { logError, logStep, logWord } from './log'
import { isOwnShown } from './roster'

interface Parts {
  store: Store
  codes: CodeStore
  connect: Connect
  clock: Clock
  /** Of this app, for the list of the owner. */
  version: string
  /** Takes the accounts of the player the code was made for. spec: TEAM-003 */
  adopt(accounts: CodeAccount[]): Promise<void>
  changed(): void
}

/** Wrong name or password, no right to log in, no such database, or thrown out of the group. */
const REFUSED = new Set(['28P01', '28000', '3D000', '42501'])
/** So often a connection that stays open asks again whether app, tables and code fit together. */
const GREET_AGAIN = 10 * 60_000
/** A login that was just made may not be known everywhere at once. */
const TRIES = 5
const PAUSE = 2_000
const LETTERS = 'abcdefghijklmnopqrstuvwxyz'

const newLogin = () => `friend_${Array.from({ length: 12 }, () => LETTERS[randomInt(LETTERS.length)]).join('')}`

/** 32 random bytes. Neon wants all sorts of characters, and none three times in a row. */
function makePassword(): string {
  for (;;) {
    const password = randomBytes(32).toString('base64url')
    if (/[a-z]/.test(password) && /[A-Z]/.test(password) && /\d/.test(password) && !/(.)\1\1/.test(password)) return password
  }
}

type Fault = 'refused' | 'offline' | 'usedUp' | 'full' | 'unexpected' | 'newerDatabase'
/** PostgreSQL's code for a full disk. At Neon it says that the free storage is used. */
const FULL = '53100'
function faultOf(error: unknown): Fault {
  if (error instanceof NewerDatabase) return 'newerDatabase'
  // Not of the database, so its own words say nothing secret.
  if (!(error instanceof SharedError)) {
    logError('shared', error)
    return 'unexpected'
  }
  const code = codeOf(error)
  return code === null ? 'offline' : REFUSED.has(code) ? 'refused' : code === USED_UP ? 'usedUp' : code === FULL ? 'full' : 'unexpected'
}

/** The words that the sources already have. */
const AS_SOURCE: Record<SharingProblem, Problem> = { blocked: 'rejected', offline: 'offline', newerDatabase: 'unexpected', olderDatabase: 'unexpected', usedUp: 'server', full: 'server', unexpected: 'unexpected' }

/** A connection with a code that was accepted, by an app that fits the tables. */
export interface SharedSession {
  db: Connection
  /** A new one means that nothing of what was given and taken before counts any more. */
  databaseId: string
  /** So many steps of the tables it has. It may be one or two fewer than this app knows. */
  version: number
  /** For whom the code of this app was made. */
  me: Me
}
/** Gives and takes. `goOn` is false when the app is about to close or another code was entered: then it ends between two steps. */
export type Exchange = (session: SharedSession, goOn: () => boolean) => Promise<void>

export function createSharing({ store, codes, connect, clock, version, adopt, changed }: Parts) {
  let problem: SharingProblem | null = null
  let lastAt: number | null = null
  let storage: number | null = null
  /** spec: TEAM-001.S8 */
  let isBehind = false
  let checking: Promise<void> | undefined
  /** Counts up with each code, so that an answer for the one before is not taken for this one. */
  let round = 0
  let stopped = false

  /** What is open right now, to be closed at the end. */
  const open = new Set<Connection>()
  /** For the short looks. It stays open while they follow each other. spec: TEAM-011 */
  let short: { db: Connection; session: SharedSession | null; greetedAt: number; of: number } | undefined
  async function closeShort(): Promise<void> {
    const { db } = short ?? {}
    short = undefined
    if (!db) return
    open.delete(db)
    await db.close()
  }

  async function use<T>(access: Access, work: (db: Connection) => Promise<T>): Promise<T> {
    const db = connect(access)
    open.add(db)
    try {
      return await work(db)
    } finally {
      open.delete(db)
      await db.close()
    }
  }

  /** Whether this app and the tables fit together, and for whom the code is. spec: TEAM-001.S1, TEAM-001.S6 */
  async function greet(db: Connection) {
    const meta = await readMeta(db)
    if (meta === null) return { ok: false, reason: 'noTables' } as const
    if (meta.oldestApp > STEPS.length) return { ok: false, reason: 'newerDatabase' } as const
    if (meta.version < NEEDED_STEPS) return { ok: false, reason: 'olderDatabase' } as const
    const me = await whoAmI(db)
    if (me === null) return { ok: false, reason: 'refused' } as const
    // A full database can still be read.
    await noteSeen(db, version).catch((error: unknown) => {
      if (codeOf(error) !== FULL) throw error
    })
    return { ok: true, session: { db, databaseId: meta.databaseId, version: meta.version, me } } as const
  }

  async function note(next: SharingProblem | null): Promise<void> {
    problem = next
    if (next === null) {
      lastAt = clock.now()
      await store.recordSuccess('shared', lastAt)
    } else await store.recordError('shared', clock.now(), AS_SOURCE[next])
  }

  /**
   * Looks whether the code still works, and then gives and takes. Does nothing without a code, and with one that was blocked.
   * One at a time: whoever asks meanwhile waits for the one that is running. spec: TEAM-001.S3, TEAM-001.S5
   */
  function check(again = false, exchange?: Exchange): Promise<void> {
    const kept = codes.load()
    if (kept === null || stopped) return Promise.resolve()
    if (kept.blocked && !again) {
      problem = 'blocked'
      return Promise.resolve()
    }
    if (checking) return checking
    const mine = round
    checking = (async () => {
      let found: SharingProblem | null
      try {
        const goOn = () => mine === round && !stopped
        await closeShort()
        const answer = await use(kept.access, async (db) => {
          const answer = await greet(db)
          if (answer.ok && goOn()) {
            storage = await sizeOf(db)
            isBehind = answer.session.version < STEPS.length
            await exchange?.(answer.session, goOn)
          }
          return answer
        })
        found = answer.ok ? null : answer.reason === 'refused' ? 'blocked' : answer.reason === 'noTables' ? 'unexpected' : answer.reason
      } catch (error) {
        const fault = faultOf(error)
        found = fault === 'refused' ? 'blocked' : fault
      }
      if (mine !== round || stopped) return
      codes.setBlocked(found === 'blocked')
      await note(found)
    })().finally(() => {
      checking = undefined
      if (!stopped) changed()
    })
    changed()
    return checking
  }

  let glancing: Promise<unknown> | undefined
  /**
   * Gives and takes over the connection that stays open. The settings say nothing about it, except that a code is blocked. Never at
   * the same time as `check`: whoever calls it sees to that. `off`: nothing was asked. spec: TEAM-011.S2
   */
  function glance(exchange: Exchange): Promise<'done' | 'fault' | 'off'> {
    const mine = round
    const goOn = () => mine === round && !stopped
    const work = async () => {
      const kept = codes.load()
      if (kept === null || kept.blocked || stopped || checking) return 'off'
      try {
        if (short?.of !== round) {
          await closeShort()
          const db = connect(kept.access, true)
          open.add(db)
          short = { db, session: null, greetedAt: 0, of: mine }
        }
        const now = short!
        if (now.session === null || clock.now() - now.greetedAt >= GREET_AGAIN) {
          const answer = await greet(now.db)
          if (!answer.ok) throw answer.reason === 'refused' ? new SharedError('28000') : new SharedError('P0001')
          Object.assign(now, { session: answer.session, greetedAt: clock.now() })
        }
        if (goOn()) await exchange(now.session!, goOn)
        return goOn() ? 'done' : 'off'
      } catch (error) {
        const fault = faultOf(error)
        if (!goOn()) return 'off'
        await closeShort()
        if (fault === 'refused') {
          codes.setBlocked(true)
          await note('blocked')
          changed()
        }
        return 'fault'
      }
    }
    const done = work()
    glancing = done
    return done
  }

  // ---- the part for the owner

  /** Only here, never stored, and gone with `closeOwner`. spec: TEAM-012.S6 */
  let owner: { access: Access; db: Connection } | undefined
  /** Counts up with each opening and closing: a login whose answer comes after "Close" is not kept. */
  let visit = 0
  /** One after the other, so that no two codes are made for one person. */
  let queue: Promise<unknown> = Promise.resolve()
  function inTurn<T>(work: () => Promise<T>): Promise<T> {
    const next = queue.then(work)
    // Without what came of it, which may be a code.
    queue = next.then(
      () => undefined,
      () => undefined,
    )
    return next
  }

  async function ownPlayers() {
    const team = (await store.teams.list()).find(({ kind }) => kind === 'own')
    return team?.players ?? []
  }

  async function pageOf(db: Connection): Promise<OwnerPage> {
    const meta = await readMeta(db)
    if (meta === null) return { tables: 'none', people: [], players: [] }
    if (meta.version > STEPS.length) throw new NewerDatabase(meta.version)
    if (meta.version < STEPS.length) return { tables: 'old', people: [], players: [] }
    const known = await people(db)
    const players = (await ownPlayers()).filter(({ id }) => !known.some(({ player }) => player === id)).map(({ id, name }) => ({ id, name }))
    return { tables: 'ready', people: known, players }
  }

  const ownerFault = (error: unknown): OwnerProblem => {
    const fault = faultOf(error)
    logWord('shared', fault === 'refused' ? 'rejected' : fault === 'offline' ? 'offline' : 'unexpected')
    return fault
  }

  /** Something the owner does, and then how it looks. */
  const asOwner = (work: (db: Connection, access: Access) => Promise<unknown>): Promise<OwnerResult> =>
    inTurn(async () => {
      if (!owner) return { ok: false, reason: 'closed' }
      const { db, access } = owner
      try {
        await work(db, access)
        return { ok: true, page: await pageOf(db) }
      } catch (error) {
        return { ok: false, reason: ownerFault(error) }
      }
    })

  /** Waits until the new login is known, then tries it. True when it may do what it should, and no more. */
  async function passes(access: Access): Promise<boolean> {
    for (let left = TRIES; ; left--) {
      try {
        const wrong = await use(access, tryCode)
        // The number says which one of the trial it was: of what should go through, or of what should be refused.
        if (wrong !== null) logStep('shared', 'gaveUp', { [wrong.kind === 'allowed' ? 'found' : 'failed']: wrong.number })
        return wrong === null
      } catch (error) {
        const fault = faultOf(error)
        if (fault === 'refused' ? left <= 1 : left <= 1 || fault !== 'offline') {
          ownerFault(error)
          return false
        }
        await clock.wait(PAUSE)
      }
    }
  }

  /** Tried, and given out or blocked. spec: TEAM-012.S3 */
  async function giveOut(db: Connection, login: string, name: string, { host, database }: Access, password: string): Promise<MadeCode> {
    const access = { host, database, login, password }
    if (!(await passes(access))) {
      await blockLogin(db, login)
      return { ok: false, reason: 'trial', page: await pageOf(db) }
    }
    return { ok: true, code: makeCode(access), name, page: await pageOf(db) }
  }

  const making = (work: (db: Connection, access: Access) => Promise<MadeCode>): Promise<MadeCode> =>
    inTurn(async () => {
      if (!owner) return { ok: false, reason: 'closed' }
      try {
        return await work(owner.db, owner.access)
      } catch (error) {
        return { ok: false, reason: ownerFault(error) }
      }
    })

  async function closeOwner(): Promise<void> {
    visit++
    const { db } = owner ?? {}
    owner = undefined
    if (!db) return
    // What was begun is brought to its end, such as blocking a code that did not pass.
    await queue
    open.delete(db)
    await db.close()
  }

  /** Whether this app looks like the one of somebody else than this player. spec: TEAM-003.S6 */
  async function isSomebodyElse(player: string, accounts: CodeAccount[]): Promise<boolean> {
    const before = store.entries.player()
    if (before !== null) return before !== player
    const own = (await store.accounts()).map(accountKey)
    return own.length > 0 && accounts.length > 0 && !accounts.some((each) => own.includes(accountKey(each)))
  }

  return {
    check,
    glance,

    /** A code was entered, whether it still works or not. */
    isOn: () => codes.load() !== null,
    /** As far as is known: new matches come from the others. spec: TEAM-014 */
    works: () => problem === null && codes.load()?.blocked === false,

    /** Null without a code. spec: TEAM-001.S4 */
    sharing(): Omit<Sharing, 'progress' | 'waitsSince' | 'forOthers'> | null {
      const kept = codes.load()
      if (kept === null) return null
      const { end, name, since } = kept
      return { end, name, since, lastAt, problem: kept.blocked && !checking ? 'blocked' : problem, checking: checking !== undefined, storage, isBehind }
    },

    /** spec: TEAM-001.S1, TEAM-001.S2, TEAM-003 — nothing is kept of a code that does not work. */
    async enterCode(input: string, isMe = false): Promise<CodeResult> {
      const read = readCode(input)
      if (!read.ok) return read
      const no = (reason: CodeProblem): CodeResult => ({ ok: false, reason })
      let answer
      try {
        answer = await use(read.access, greet)
      } catch (error) {
        const fault = faultOf(error)
        logWord('shared', fault === 'refused' ? 'rejected' : fault === 'offline' ? 'offline' : 'unexpected')
        return no(fault)
      }
      if (!answer.ok) return no(answer.reason)
      const { name, player, accounts } = answer.session.me
      if (!isMe && player !== null && (await isSomebodyElse(player, accounts))) return { ok: false, reason: 'notYou', name }
      if (!codes.save(input, name, clock.now())) return no('notStored')
      round++
      await closeShort()
      await note(null)
      await adopt(accounts)
      changed()
      return { ok: true, name }
    },

    /** False when it is still there. What was taken stays. spec: TEAM-001.S4, TEAM-003.S4 */
    removeCode(): boolean {
      const removed = codes.remove()
      if (removed) {
        round++
        void closeShort()
        problem = null
        lastAt = null
        storage = null
        isBehind = false
      }
      changed()
      return removed
    },

    /** spec: TEAM-012.S1, TEAM-012.S7 */
    async openOwner(input: string): Promise<OwnerResult> {
      const closing = closeOwner()
      const mine = visit
      await closing
      const access = readOwnerLogin(input)
      if (!access) return { ok: false, reason: 'notALogin' }
      const db = connect(access)
      open.add(db)
      let reason: OwnerProblem
      try {
        const page = (await isOwner(db)) ? await pageOf(db) : null
        if (page && mine === visit) {
          owner = { access, db }
          return { ok: true, page }
        }
        reason = mine === visit ? 'notTheOwner' : 'closed'
      } catch (error) {
        reason = ownerFault(error)
      }
      open.delete(db)
      await db.close()
      return { ok: false, reason }
    },

    /** spec: TEAM-012.S6 */
    closeOwner,

    /** One thing with the login of the owner, which is not kept. `work` gets how many steps the tables have. spec: SET-035.S5 */
    async onceAsOwner<T>(input: string, work: (db: Connection, version: number) => Promise<T>): Promise<{ ok: true; value: T } | { ok: false; reason: OwnerProblem }> {
      const access = readOwnerLogin(input)
      if (!access) return { ok: false, reason: 'notALogin' }
      try {
        return await use(access, async (db) => ((await isOwner(db)) ? { ok: true, value: await work(db, (await readMeta(db))?.version ?? 0) } : { ok: false, reason: 'notTheOwner' }))
      } catch (error) {
        return { ok: false, reason: ownerFault(error) }
      }
    },

    /** spec: TEAM-012.S2 */
    setUpTables: () => asOwner((db) => migrate(db)),

    /** spec: TEAM-012.S3 */
    makeCodeFor: (whom: CodeFor) =>
      making(async (db, access) => {
        const known = await people(db)
        const player = 'player' in whom ? (await ownPlayers()).find(({ id }) => id === whom.player) : undefined
        if ('player' in whom && !player) return { ok: false, reason: 'noName', page: await pageOf(db) }
        const name = codeName(player ? player.name : 'name' in whom ? whom.name : '')
        if (name === null) return { ok: false, reason: 'noName' }
        const isTaken = known.some((each) => (player && each.player === player.id) || each.name.toLowerCase() === name.toLowerCase())
        if (isTaken) return { ok: false, reason: 'taken' }
        // Of the player who uses this app the own accounts count.
        const theirs = player?.me ? (await store.accounts()).filter(isOwnShown) : (player?.accounts ?? [])
        const accounts = theirs.map(({ region, name, tag }) => ({ region, name, tag }))
        const made = { login: newLogin(), password: makePassword() }
        await makeLogin(db, { ...made, name, player: player?.id ?? null, accounts })
        return giveOut(db, made.login, name, access, made.password)
      }),

    /** The old one is useless from then on. Somebody who was blocked gets in again with it. spec: TEAM-012.S4 */
    newCodeFor: (login: string) =>
      making(async (db, access) => {
        const person = (await people(db)).find((each) => each.login === login)
        if (!person) return { ok: false, reason: 'unexpected', page: await pageOf(db) }
        const password = makePassword()
        if (!(await newPassword(db, login, password))) logStep('shared', 'gaveUp')
        if (person.blockedSince !== null) await unblockLogin(db, login)
        return giveOut(db, login, person.name, access, password)
      }),

    /** spec: TEAM-012.S5 */
    blockPerson: (login: string) => asOwner((db) => blockLogin(db, login)),

    async stop(): Promise<void> {
      stopped = true
      owner = undefined
      await Promise.all([...open].map((db) => db.close()))
      await checking
      await glancing
    },
  }
}

export type SharingService = ReturnType<typeof createSharing>
