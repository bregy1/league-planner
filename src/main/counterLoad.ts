import { edgeOf, strengths, type ChampionStat, type PublicValue, type Strengths } from '../core/counters'
import { patchName } from '../core/rules'
import type { Role } from '../core/match'
import { PUBLIC_SOURCES, type PublicSource } from '../core/types'
import type { PublicLoad, Store } from '../data/store'
import { SourceError } from '../sources/http'
import type { Clock } from '../sources/limiter'
import { createLoadLog, logError } from './log'
import type { Impossible, Lolalytics } from '../sources/lolalytics'
import { opggName, type LaneRecord, type Opgg } from '../sources/opgg'

const DAY = 24 * 60 * 60 * 1000
/** spec: CNTR-002, A-67 */
const OLD = 3 * DAY
const PAUSE = 1_500
/** spec: CNTR-002.S2 */
const LONGEST_WAIT = 14 * DAY
/** After so many failures in a row, it is the source and not one champion. */
const MAX_FAULTS = 3

/** The list with the general strength covers all champions and roles. Its place is that of no champion. */
const LIST = { source: 'opgg', championId: 0, role: 'TOP' } as const

export interface Wanted {
  championId: number
  /** Null while nobody knows it: the list with the general strength may tell. */
  role: Role | null
}

interface Parts {
  store: Store
  opgg: Opgg
  lolalytics: Lolalytics
  clock: Clock
  /** Which champions need numbers now, the most important first. */
  wanted(strength: Strengths): Promise<Wanted[]>
  changed(): void
}

/** An answer before it is stored. */
interface Answer {
  patch: string
  games: number
  values?: PublicValue[]
  stats?: ChampionStat[]
}

/** spec: CNTR-001, CNTR-002, CNTR-012 — one request at a time, over both sources together. */
export function createCounterLoad({ store, opgg, lolalytics, clock, wanted, changed }: Parts) {
  let stop: AbortController | undefined
  let again = false
  /** The enemy somebody is waiting for. spec: CNTR-001.S6 */
  let opened: Wanted | undefined
  let done: Promise<void> = Promise.resolve()
  let lastSentAt = -PAUSE
  // spec: SET-015
  const loadLog = createLoadLog('counters', 'requests')

  /** spec: CNTR-002.S3 — a source that said no is left alone for a day. */
  async function silent(): Promise<Set<PublicSource>> {
    const refused = (await store.sources()).filter(
      ({ lastError, lastErrorAt, lastSuccessAt }) =>
        (lastError === 'rejected' || lastError === 'limit') &&
        lastErrorAt! > (lastSuccessAt ?? 0) &&
        clock.now() - lastErrorAt! < DAY,
    )
    return new Set(PUBLIC_SOURCES.filter((source) => refused.some((each) => each.source === source)))
  }

  /** spec: A-107 — the page was read by a version of the app that knew the lane only. */
  async function lacksRoles({ source, championId, role }: PublicLoad): Promise<boolean> {
    if (source !== 'lolalytics') return false
    const values = await store.matchupValues([championId])
    return !values.some((value) => value.source === source && value.role === role && value.opponentRole !== role)
  }

  /** spec: CNTR-002 */
  async function isDue(load: PublicLoad | undefined, patch: string | null): Promise<boolean> {
    if (!load) return true
    const now = clock.now()
    // spec: A-67 — a champion that the source does not know
    if (now - load.askedAt < (load.missing ? OLD : DAY)) return false
    if (load.loadedAt === null || now - load.loadedAt >= OLD) return true
    return (load.patch !== null && patch !== null && load.patch !== patch) || lacksRoles(load)
  }

  async function work(signal: AbortSignal): Promise<void> {
    const resting = await silent()
    const faults = new Map<PublicSource, number>()

    /** Asks for one thing if it is due, and stores the answer. Nothing here ends the run except `signal`. */
    async function refresh(what: Pick<PublicLoad, 'source' | 'championId' | 'role'>, ask: () => Promise<Answer>): Promise<void> {
      const { source } = what
      const version = (await store.sources()).find((each) => each.source === 'dataDragon')?.version
      const before = (await store.publicLoads()).find(
        (load) => load.source === source && load.championId === what.championId && load.role === what.role,
      )
      if (resting.has(source) || !(await isDue(before, version ? patchName(version) : null))) return
      const pause = lastSentAt + PAUSE - clock.now()
      if (pause > 0) await clock.wait(Math.min(pause, PAUSE), signal)
      lastSentAt = clock.now()
      const empty = { askedAt: 0, loadedAt: null, patch: null, games: 0, missing: false, newerSince: null }
      const last: PublicLoad = { ...empty, ...before, ...what }
      const keep = (change: Partial<PublicLoad>) => store.savePublic({ ...last, askedAt: lastSentAt, ...change }, {}, clock.now())
      // Counts from now on, even if the app is closed before the answer is there.
      await keep({})
      loadLog.begin()
      loadLog.count()
      try {
        const { patch, games, ...answer } = await ask()
        const now = clock.now()
        const newerSince = last.patch === null || last.patch === patch ? null : (last.newerSince ?? now)
        // spec: CNTR-002.S2
        const tooFew = newerSince !== null && games * 2 < last.games && now - newerSince < LONGEST_WAIT
        if (tooFew) await keep({ missing: false, newerSince })
        else await store.savePublic({ ...what, askedAt: lastSentAt, loadedAt: now, patch, games, missing: false, newerSince: null }, answer, now)
        faults.delete(source)
        await store.recordSuccess(source, now)
      } catch (error) {
        signal.throwIfAborted()
        if (!(error instanceof SourceError)) throw error
        const { problem, sent } = error
        loadLog.fail()
        const count = (faults.get(source) ?? 0) + 1
        faults.set(source, count)
        if (!sent || problem === 'rejected' || problem === 'limit' || count >= MAX_FAULTS) resting.add(source)
        // Nothing left this PC, so this was no question.
        if (!sent) await keep({ askedAt: last.askedAt })
        // The source has no numbers for this champion. If it had them before, or says so again and again, it has changed.
        const unknown = problem === 'notFound' && what.championId !== LIST.championId && last.loadedAt === null
        if (unknown) await keep({ missing: true })
        if (!unknown || count >= MAX_FAULTS) await store.recordError(source, clock.now(), problem === 'notFound' ? 'unexpected' : problem)
      }
      changed()
    }

    do {
      again = false
      const listed = new Map((await store.championList()).map((champion) => [champion.id, champion]))
      // `opened` comes last: somebody may open an enemy while the others are looked up.
      if (listed.size === 0 || ((await wanted(strengths([]))).length === 0 && !opened)) return
      const byName = new Map([...listed.values()].map((champion) => [opggName(champion.name), champion.id]))

      await refresh(LIST, async () => {
        const { records, impossible } = await opgg.lanes({ signal })
        const known = (list: LaneRecord[]) =>
          list.flatMap(({ role, name, games, wins }): ChampionStat[] => {
            const championId = byName.get(opggName(name))
            return championId === undefined ? [] : [{ role, championId, games, wins }]
          })
        const stored = await store.championStats()
        const wrong = known(impossible)
        // spec: CNTR-012.S4 — in place of an impossible value, the stored one stays.
        const kept = stored.filter((stat) => wrong.some(({ role, championId }) => stat.role === role && stat.championId === championId))
        const stats = [...known(records), ...kept]
        // A list that suddenly is much shorter is a broken one.
        if (stats.length === 0 || stats.length * 2 < stored.length) throw new SourceError('unexpected')
        // This list does not name its patch.
        const { version } = (await store.sources()).find(({ source }) => source === 'dataDragon')!
        return { patch: version ? patchName(version) : '', games: stats.reduce((sum, { games }) => sum + games, 0), stats }
      })
      const strength = strengths(await store.championStats())

      /** Both sources about one champion. */
      async function load({ championId, role }: Wanted): Promise<void> {
        const champion = listed.get(championId)
        if (!champion || !role) return
        type Records = { opponentId: number; opponentRole: Role; games: number; edge: number }[]
        const answerOf = async (source: PublicSource, patch: string, records: Records, impossible: Impossible[]) => {
          // spec: CNTR-012.S4 — in place of an impossible value, the stored one stays.
          const stored = impossible.length > 0 ? await store.matchupValues([championId]) : []
          const same = (a: Impossible, b: Impossible) => a.opponentId === b.opponentId && a.opponentRole === b.opponentRole
          const kept = stored.filter((each) => each.source === source && each.role === role && impossible.some((wrong) => same(each, wrong)))
          const values = [...records, ...kept]
            .filter(({ opponentId }) => listed.has(opponentId))
            .map(({ opponentId, opponentRole, games, edge }) => ({ source, championId, role, opponentId, opponentRole, games, edge }))
          // Only the lane counts for how much is known, as before the other roles were stored (CNTR-002.S2).
          const inLane = values.filter(({ opponentRole }) => opponentRole === role)
          if (inLane.length === 0) throw new SourceError('unexpected')
          return { patch, games: inLane.reduce((sum, { games }) => sum + games, 0), values }
        }
        const other = strength.common(role).find((id) => id !== championId && listed.has(id))
        // Without the general strength, OP.GG's numbers say nothing about the matchup.
        if (other !== undefined) {
          await refresh({ source: 'opgg', championId, role }, async () => {
            const { patch, records, impossible } = await opgg.matchups(champion, role, listed.get(other)!.name, { signal })
            const all = records.reduce((sum, { games, wins }) => ({ games: sum.games + games, wins: sum.wins + wins }), { games: 0, wins: 0 })
            // spec: A-69 — a champion that is rare in this role is missing in the list; its opponents together tell the same.
            const own = strength.of(championId, role) ?? edgeOf(all.games, all.wins, 0, 0)
            // OP.GG knows the lane only.
            const known = records.flatMap(({ opponentId, games, wins }) => {
              const opponent = strength.of(opponentId, role)
              return opponent === null ? [] : [{ opponentId, opponentRole: role, games, edge: edgeOf(games, wins, own, opponent) }]
            })
            return answerOf('opgg', patch, known, impossible.map((opponentId) => ({ opponentId, opponentRole: role })))
          })
        }
        await refresh({ source: 'lolalytics', championId, role }, async () => {
          const { patch, records, impossible } = await lolalytics.matchups(champion, role, { signal })
          return answerOf('lolalytics', patch, records, impossible)
        })
      }

      const queue = await wanted(strength)
      for (;;) {
        const first = opened
        const next = first ?? queue.shift()
        if (!next) break
        await load(next)
        // Somebody else may be waited for by now.
        if (first && opened === first) {
          opened = undefined
          changed()
        }
      }
    } while (again)
  }

  /** Looks for what is due. While it is running, it looks once more afterwards. */
  function start(): void {
    if (stop) {
      again = true
      return
    }
    const current = (stop = new AbortController())
    done = work(current.signal)
      .catch((error: unknown) => {
        if (!current.signal.aborted) logError('counters', error)
      })
      .finally((): Promise<void> | undefined => {
        loadLog.end(current.signal.aborted ? 'stopped' : 'done')
        stop = undefined
        // Somebody asked after the last look, just before this.
        if (again && !current.signal.aborted) {
          start()
          return done
        }
        opened = undefined
        if (!current.signal.aborted) changed()
        return undefined
      })
  }

  return {
    start,
    /** Asks for this champion before all others, if it is due. spec: CNTR-001.S6 */
    open(enemy: Wanted): void {
      opened = enemy
      start()
    },
    isAsking: (championId: number, role: Role) => opened?.championId === championId && opened.role === role,
    isRunning: () => stop !== undefined,
    /** Resolves when nothing is being loaded, at once if that is so now. */
    idle: () => done,
    async stop(): Promise<void> {
      stop?.abort()
      await done
    },
  }
}

export type CounterLoad = ReturnType<typeof createCounterLoad>
