import { edgeOf, strengths, type ChampionStat, type PublicValue, type Strengths } from '../core/counters'
import { patchName } from '../core/rules'
import { ROLES, type Role } from '../core/match'
import { MOST_PLAYED, type ChampionTier } from '../core/strong'
import { laneOf, type SynergyStat } from '../core/synergy'
import { PUBLIC_SOURCES, type PageWish, type PublicSource } from '../core/types'
import type { PublicLoad, Store, SynergyLoad } from '../data/store'
import { SourceError } from '../sources/http'
import type { Clock } from '../sources/limiter'
import { createLoadLog, logError } from './log'
import type { Impossible, Lolalytics } from '../sources/lolalytics'
import { opggName, type LaneRecord, type Opgg } from '../sources/opgg'

const DAY = 24 * 60 * 60 * 1000
/** spec: CNTR-002, A-67 */
const OLD = 3 * DAY
export const PAUSE = 1_500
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

/** spec: SYN-003 — a champion of ours whose partners are wanted. */
export interface WantedPartner {
  championId: number
  role: Role
}

interface Parts {
  store: Store
  opgg: Opgg
  lolalytics: Lolalytics
  clock: Clock
  /** Which champions need numbers now, the most important first. */
  wanted(strength: Strengths): Promise<Wanted[]>
  /** Whose numbers the box about the opponents of a lane without an answer needs, the most important first. spec: POOL-016 */
  gaps?(role: Role, strength: Strengths): Promise<Wanted[]>
  /** Whose pairs are loaded after the counters, the most important first. spec: SYN-003.S1 */
  partners?(strength: Strengths): Promise<WantedPartner[]>
  /** Called before the first pairs of a newer patch take the place of those of this one. spec: SYN-013.S2 */
  patchOver?(patch: string): Promise<void>
  changed(): void
}

/** An answer before it is stored. */
interface Answer {
  patch: string
  games: number
  values?: PublicValue[]
  stats?: ChampionStat[]
  tiers?: ChampionTier[]
}

/** The sources that said no, which are left alone for a day. spec: CNTR-002.S3 */
export async function silentSources(store: Pick<Store, 'sources'>, clock: Clock): Promise<Set<PublicSource>> {
  const refused = (await store.sources()).filter(
    ({ lastError, lastErrorAt, lastSuccessAt }) =>
      (lastError === 'rejected' || lastError === 'limit') && lastErrorAt! > (lastSuccessAt ?? 0) && clock.now() - lastErrorAt! < DAY,
  )
  return new Set(PUBLIC_SOURCES.filter((source) => refused.some((each) => each.source === source)))
}

/** spec: CNTR-001, CNTR-002, CNTR-012 — one request at a time, over both sources together. */
export function createCounterLoad({ store, opgg, lolalytics, clock, wanted, gaps = async () => [], partners = async () => [], patchOver = async () => {}, changed }: Parts) {
  let stop: AbortController | undefined
  /** The counters are what pages and the other loaders wait for; the pairs come after them. */
  let phase: 'counters' | 'pairs' | null = null
  let counted: Promise<void> = Promise.resolve()
  let countersOver = () => {}
  function counting(): void {
    if (phase === 'counters') return
    phase = 'counters'
    counted = new Promise((resolve) => (countersOver = resolve))
  }
  function over(next: 'pairs' | null): void {
    phase = next
    countersOver()
  }
  let again = false
  /** The enemy somebody is waiting for. spec: CNTR-001.S6 */
  let opened: Wanted | undefined
  /** What the page in front wants besides, and the champions that were clicked on it. spec: CNTR-018, SYN-012.S6, POOL-016 */
  let wish: PageWish | null = null
  let clicked: number[] = []
  /** Whose counters are being asked for. */
  let inTurn: Wanted | undefined
  /** The list was asked for again because its ratings are missing. */
  let askedForTiers = false
  let done: Promise<void> = Promise.resolve()
  let lastSentAt = -PAUSE
  // spec: SET-015
  const loadLog = createLoadLog('counters', 'requests')

  /** spec: A-107 — the page was read by a version of the app that knew the lane only. */
  async function lacksRoles({ source, championId, role }: PublicLoad): Promise<boolean> {
    if (source !== 'lolalytics') return false
    const values = await store.matchupValues([championId])
    return !values.some((value) => value.source === source && value.role === role && value.opponentRole !== role)
  }

  /**
   * spec: SYN-012 — the list was read by a version of the app that did not keep the ratings, so it is asked for once
   * more and not only the next day.
   */
  async function lacksTiers({ championId, askedAt, loadedAt, patch }: PublicLoad): Promise<boolean> {
    if (championId !== LIST.championId || askedForTiers || loadedAt === null || askedAt > loadedAt) return false
    return !(await store.championTiers()).some((tier) => tier.patch === patch)
  }

  /** Pairs: once for each patch; thin numbers again after three days; after a failure the next day. spec: SYN-003 */
  function pairsDue({ askedAt, loadedAt, patch: had, newerSince }: SynergyLoad, patch: string): boolean {
    const since = clock.now() - askedAt
    // spec: SYN-003.S7, ADR-0003 — no question twice within a day, also when the patch changes its name.
    if (since < DAY) return false
    // spec: SYN-003.S5
    if (newerSince !== null) return since >= OLD
    return loadedAt !== null && loadedAt >= askedAt ? had !== patch : true
  }

  /** spec: CNTR-002 */
  async function isDue(load: PublicLoad | undefined, patch: string | null): Promise<boolean> {
    if (!load) return true
    if (await lacksTiers(load)) return true
    const now = clock.now()
    // spec: A-67 — a champion that the source does not know
    if (now - load.askedAt < (load.missing ? OLD : DAY)) return false
    if (load.loadedAt === null || now - load.loadedAt >= OLD) return true
    return (load.patch !== null && patch !== null && load.patch !== patch) || lacksRoles(load)
  }

  async function work(signal: AbortSignal): Promise<void> {
    const resting = await silentSources(store, clock)
    const faults = new Map<PublicSource, number>()

    const currentPatch = async () => {
      const version = (await store.sources()).find((each) => each.source === 'dataDragon')?.version
      return version ? patchName(version) : null
    }
    /** Waits until the next question may be sent. */
    async function pause(): Promise<void> {
      const wait = lastSentAt + PAUSE - clock.now()
      if (wait > 0) await clock.wait(Math.min(wait, PAUSE), signal)
      lastSentAt = clock.now()
    }
    /** A question that failed. Returns whether the source has no numbers for this champion, which is no fault of it. */
    async function failed(source: PublicSource, error: unknown, champion: boolean): Promise<{ sent: boolean; unknown: boolean }> {
      signal.throwIfAborted()
      if (!(error instanceof SourceError)) throw error
      const { problem, sent } = error
      loadLog.fail()
      const count = (faults.get(source) ?? 0) + 1
      faults.set(source, count)
      if (!sent || problem === 'rejected' || problem === 'limit' || count >= MAX_FAULTS) resting.add(source)
      // The source has no numbers for this champion. If it had them before, or says so again and again, it has changed.
      const unknown = problem === 'notFound' && champion
      if (!unknown || count >= MAX_FAULTS) await store.recordError(source, clock.now(), problem === 'notFound' ? 'unexpected' : problem)
      return { sent, unknown }
    }

    /** The ten partners of a champion in one other role, once for each patch, unless `still` says it is not wanted any more. spec: SYN-003 */
    async function loadPartners(champion: { id: number; name: string }, role: Role, partnerRole: Role, listed: ReadonlyMap<number, unknown>, still = () => true) {
      if (resting.has('opgg')) return
      const patch = await currentPatch()
      const before = (await store.synergyLoads()).find((load) => load.championId === champion.id && load.role === role && load.partnerRole === partnerRole)
      if (patch === null || (before && !pairsDue(before, patch))) return
      await pause()
      if (!still()) return
      const last = { loadedAt: null, patch: null, newerSince: null, ...before, championId: champion.id, role, partnerRole }
      const keep = (change: Partial<SynergyLoad>, stats: SynergyStat[] | null = null) =>
        store.saveSynergy({ ...last, askedAt: lastSentAt, ...change }, stats, clock.now())
      // Counts from now on, even if the app is closed before the answer is there.
      await keep({})
      if (loadLog.begin()) changed()
      loadLog.count()
      try {
        const { records, impossible } = await opgg.synergies(champion, role, partnerRole, { signal })
        const stats = records
          .filter(({ partnerId }) => listed.has(partnerId))
          .map((record) => ({ championId: champion.id, role, partnerRole, patch, ...record }))
        // spec: CNTR-012.S4 — in place of an impossible value, the stored one stays.
        const stored = await store.synergyStats()
        const own = stored.filter((stat) => stat.championId === champion.id && stat.role === role && stat.partnerRole === partnerRole)
        const kept = own.filter((stat) => impossible.includes(stat.partnerId))
        const now = clock.now()
        const total = (list: { games: number }[]) => list.reduce((sum, { games }) => sum + games, 0)
        // spec: SYN-003.S5 — just after a patch, a thin answer does not replace the stored one.
        const newerSince = last.patch === null || last.patch === patch ? null : (last.newerSince ?? now)
        if (newerSince !== null && total([...stats, ...kept]) * 2 < total(own) && now - newerSince < LONGEST_WAIT) await keep({ newerSince })
        else {
          if (last.patch !== null && last.patch !== patch) await patchOver(last.patch)
          await keep({ loadedAt: now, patch, newerSince: null }, [...stats, ...kept])
        }
        faults.delete('opgg')
        await store.recordSuccess('opgg', now)
      } catch (error) {
        const { sent, unknown } = await failed('opgg', error, true)
        // Nothing left this PC, so this was no question.
        if (!sent) await keep({ askedAt: before?.askedAt ?? 0 })
        if (unknown) await keep({ loadedAt: clock.now(), patch })
      }
      changed()
    }

    /** Asks for one thing if it is due and `still` wanted, and stores the answer. Nothing here ends the run except `signal`. */
    async function refresh(what: Pick<PublicLoad, 'source' | 'championId' | 'role'>, ask: () => Promise<Answer>, still = () => true): Promise<void> {
      const { source } = what
      const version = (await store.sources()).find((each) => each.source === 'dataDragon')?.version
      const before = (await store.publicLoads()).find(
        (load) => load.source === source && load.championId === what.championId && load.role === what.role,
      )
      if (resting.has(source) || !(await isDue(before, version ? patchName(version) : null))) return
      await pause()
      if (!still()) return
      if (what.championId === LIST.championId) askedForTiers = true
      const empty = { askedAt: 0, loadedAt: null, patch: null, games: 0, missing: false, newerSince: null }
      const last: PublicLoad = { ...empty, ...before, ...what }
      const keep = (change: Partial<PublicLoad>) => store.savePublic({ ...last, askedAt: lastSentAt, ...change }, {}, clock.now())
      // Counts from now on, even if the app is closed before the answer is there.
      await keep({})
      if (loadLog.begin()) changed()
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
        const { sent, unknown } = await failed(source, error, what.championId !== LIST.championId && last.loadedAt === null)
        // Nothing left this PC, so this was no question.
        if (!sent) await keep({ askedAt: last.askedAt })
        if (unknown) await keep({ missing: true })
      }
      changed()
    }

    do {
      again = false
      counting()
      const listed = new Map((await store.championList()).map((champion) => [champion.id, champion]))
      // `opened` comes last: somebody may open an enemy while the others are looked up.
      const nobody = async () => (await wanted(strengths([]))).length === 0 && !opened && !wish && (await partners(strengths([]))).length === 0
      if (listed.size === 0 || (await nobody())) return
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
        const patch = version ? patchName(version) : ''
        // spec: SYN-012
        const rated = records.flatMap(({ role, name, games, wins, rated }): ChampionTier[] => {
          const championId = byName.get(opggName(name))
          return championId === undefined || !rated || games === 0 ? [] : [{ patch, role, championId, games, wins, ...rated }]
        })
        const keptTiers = (await store.championTiers()).filter(
          (tier) => tier.patch === patch && kept.some(({ role, championId }) => tier.role === role && tier.championId === championId),
        )
        return { patch, games: stats.reduce((sum, { games }) => sum + games, 0), stats, tiers: [...rated, ...keptTiers] }
      })
      const strength = strengths(await store.championStats())

      /** Both sources about one champion, as long as `still` says that it is wanted. */
      async function load({ championId, role }: Wanted, still = () => true): Promise<void> {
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
          }, still)
        }
        await refresh({ source: 'lolalytics', championId, role }, async () => {
          const { patch, records, impossible } = await lolalytics.matchups(champion, role, { signal })
          return answerOf('lolalytics', patch, records, impossible)
        }, still)
      }

      /** The champions of a role that everybody plays most. */
      const mostPlayed = (role: Role) => strength.common(role).filter((id) => listed.has(id)).slice(0, MOST_PLAYED)
      const there = new Set((await store.publicLoads()).filter(({ loadedAt }) => loadedAt !== null).map((load) => `${load.championId} ${load.role}`))
      /** Those of the page in front that had their turn. */
      const seen = new Set<string>()
      /** spec: CNTR-018 — a champion that was clicked, before the own ones. */
      function fromClick(): Wanted | undefined {
        if (wish?.kind !== 'lane' || clicked.length === 0) return undefined
        return { championId: clicked.shift()!, role: wish.role }
      }
      /** spec: CNTR-018.S1 — the most played of the lane that is open, after the own ones: first those without numbers, then old ones. */
      function fromLane(): Wanted | undefined {
        if (wish?.kind !== 'lane') return undefined
        const { role } = wish
        const left = mostPlayed(role).filter((id) => !seen.has(`${id} ${role}`))
        const championId = left.find((id) => !there.has(`${id} ${role}`)) ?? left[0]
        if (championId === undefined) return undefined
        seen.add(`${championId} ${role}`)
        return { championId, role }
      }

      let asked: { role: Role; at: number; list: Wanted[] } | undefined
      /** spec: POOL-016.S1 — after the own ones. Worked out again after every answer, because it may have closed a gap. */
      async function fromGaps(): Promise<Wanted | undefined> {
        if (wish?.kind !== 'gaps') return undefined
        const { role } = wish
        if (asked?.role !== role || asked.at !== lastSentAt) asked = { role, at: lastSentAt, list: await gaps(role, strength) }
        const left = asked.list.filter(({ championId }) => listed.has(championId) && !seen.has(`${championId} ${role}`))
        const next = left.find(({ championId }) => !there.has(`${championId} ${role}`)) ?? left[0]
        if (next) seen.add(`${next.championId} ${role}`)
        return next
      }

      const queue = await wanted(strength)
      for (;;) {
        const first = opened
        const open = wish
        const onPage = first ? undefined : fromClick()
        const own = first ?? (onPage ? undefined : queue.shift())
        const next = own ?? onPage ?? fromLane() ?? (await fromGaps())
        if (!next) break
        // spec: CNTR-018.S2 — what the page wanted is dropped with the page.
        inTurn = next
        await load(next, own ? undefined : () => wish === open)
        inTurn = undefined
        // Somebody else may be waited for by now.
        if (first && opened === first) {
          opened = undefined
          changed()
        }
      }

      // Whoever asked for something in the meantime comes first.
      if (again) continue
      over('pairs')
      changed()
      /** spec: SYN-012.S6 — somebody is looking at these two roles, so they come before the own champions with all roles. */
      function fromPairs() {
        if (wish?.kind !== 'pairs') return undefined
        const [role, partnerRole] = laneOf(wish.lane)
        const championId = mostPlayed(role).find((id) => !seen.has(`${id} ${role} ${partnerRole}`))
        if (championId === undefined) return undefined
        seen.add(`${championId} ${role} ${partnerRole}`)
        return { championId, role, partnerRole }
      }
      const rest = (await partners(strength)).flatMap((each) => ROLES.filter((partnerRole) => partnerRole !== each.role).map((partnerRole) => ({ ...each, partnerRole })))
      while (!again && !opened) {
        const open = wish
        const onPage = fromPairs()
        const next = onPage ?? rest.shift()
        if (!next) break
        const champion = listed.get(next.championId)
        if (champion) await loadPartners(champion, next.role, next.partnerRole, listed, onPage && (() => wish === open))
      }
    } while (again)
  }

  /** Looks for what is due. While it is running, it looks once more afterwards. */
  function start(): void {
    counting()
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
        inTurn = undefined
        // Somebody asked after the last look, just before this.
        if (again && !current.signal.aborted) {
          start()
          return done
        }
        opened = undefined
        over(null)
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
    /**
     * What the page in front wants loaded, until it wants something else or, with null, nothing more. What was not asked
     * for by then is dropped. spec: CNTR-018.S2, SYN-012.S6, POOL-016.S2
     */
    want(next: PageWish | null): void {
      wish = next
      clicked = []
      if (!next) return
      start()
      changed()
    },
    /** A champion that was clicked on "In general". spec: CNTR-018.S3 */
    click(championId: number): void {
      if (wish?.kind !== 'lane') return
      clicked = [...clicked.filter((id) => id !== championId), championId]
      start()
      changed()
    },
    /** The champions of this role whose counters are being asked for, or come next because they were clicked. */
    onTheWay: (role: Role): number[] => [...(inTurn?.role === role ? [inTurn.championId] : []), ...(wish?.kind === 'lane' && wish.role === role ? clicked : [])],
    isAsking: (championId: number, role: Role) => opened?.championId === championId && opened.role === role,
    /** Whether counters are being loaded. */
    isRunning: () => phase === 'counters',
    isLoadingPairs: () => phase === 'pairs',
    /** The sources that are being asked: both for the counters, one for the pairs. spec: SET-028.S3 */
    fetching: (): PublicSource[] => (!loadLog.isOpen() ? [] : phase === 'pairs' ? ['opgg'] : [...PUBLIC_SOURCES]),
    /** Resolves when no counters are being loaded, at once if that is so now. */
    idle: () => counted,
    /** Resolves when nothing at all is being loaded. */
    allIdle: () => done,
    async stop(): Promise<void> {
      stop?.abort()
      await done
      over(null)
    },
  }
}

export type CounterLoad = ReturnType<typeof createCounterLoad>
