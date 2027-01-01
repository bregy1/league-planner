// The calls behind SCR-synergies. spec: SYN-001 to SYN-005, SYN-007, SYN-008, SYN-012, SYN-013
import { randomUUID } from 'node:crypto'
import { matchupsOf, type DraftSynergy } from '../core/advice'
import { strengths } from '../core/counters'
import type { DatedKit } from '../core/kits'
import { BUILT_IN } from '../core/labels'
import { ROLES, type Role } from '../core/match'
import { heldBack } from '../core/pool'
import { patchName } from '../core/rules'
import {
  KEPT_PAIRS,
  MOST_PLAYED,
  patchesOf,
  ratingOf,
  strongest,
  STRONG_PAIRS,
  type PatchPair,
  type StrongChampion,
  type StrongPage,
  type StrongPair,
  type StrongQuery,
} from '../core/strong'
import {
  againstLuck,
  currentStats,
  answerTo,
  chanceOf,
  BUILT_IN_RULES,
  duosOf,
  fightLabels,
  isBuiltInRule,
  LANES,
  laneOf,
  pairPointsOf,
  pairRecords,
  rulesNow,
  ruleMet,
  sureness,
  workOut,
  type AnswerRow,
  type AnswersPage,
  type AnswersQuery,
  type ChosenPair,
  type DuoQueue,
  type DuosPage,
  type Lane,
  type PairPlayer,
  type PairRow,
  type PairsPage,
  type PairsQuery,
  type RulesPage,
  type SynergyNumbers,
  type Worked,
} from '../core/synergy'
import { TEAM_CHECKS, type TeamCheck } from '../core/teamCheck'
import type { Champion, Held } from '../core/types'
import type { Store } from '../data/store'
import type { Clock } from '../sources/limiter'
import type { CounterLoad } from './counterLoad'
import { championLabels } from './labels'
import { knownChampions, membersOfTeam, outstanding, type Member } from './roster'
import { publicStateOf, wantedPartners } from './service'
import type { TeamLoad } from './teamLoad'

/** spec: SYN-004.S5 */
const ENOUGH_MATCHUPS = 3
/** So many answers stand beside a chosen pair. */
const BESIDE = 3

interface Parts {
  store: Store
  counterLoad: Pick<CounterLoad, 'isRunning' | 'isLoadingPairs'>
  teamLoad: Pick<TeamLoad, 'state'>
  clock: Clock
  /** What champions can do, as it comes with the app (SCOUT-028.S4). */
  shipped: DatedKit[]
}

/** The labels that there are: a rule with one that was deleted can never be met. */
async function rulesOf(store: Store) {
  const labels = new Set([...BUILT_IN, ...(await store.ownLabels()).map(({ id }) => id)])
  return rulesNow(await store.answerRules()).filter(({ they, we }) => [...they, ...we].every((label) => labels.has(label)))
}

/** The kept pairs of a patch, or what would be kept of it now. spec: SYN-013.S2 */
async function pairsOfPatch(store: Store, shipped: DatedKit[], patch: string): Promise<PatchPair[]> {
  const kept = (await store.patchPairs()).filter((pair) => pair.patch === patch)
  return kept.length > 0 ? kept : strongestPairs(store, shipped, patch)
}

/**
 * The strongest pairs of a patch for every two roles, from what is stored of it now. How strong both champions were in
 * that patch counts, where it is known.
 */
async function strongestPairs(store: Store, shipped: DatedKit[], patch: string): Promise<PatchPair[]> {
  const stats = (await store.synergyStats()).filter((stat) => stat.patch === patch)
  const tiers = (await store.championTiers()).filter((tier) => tier.patch === patch)
  const strength = strengths(tiers.length > 0 ? tiers : await store.championStats())
  const labels = await championLabels(store, shipped)
  return LANES.flatMap((lane) =>
    workOut({ records: pairRecords(stats, lane), lane, labels, strength: (id, role) => strength.of(id, role) })
      .list.slice(0, KEPT_PAIRS)
      .map(({ a, b, games, wins, together }) => ({ patch, championId: a, role: lane[0], partnerId: b, partnerRole: lane[1], games, wins, together })),
  )
}

/** Before the numbers of a newer patch take their place. spec: SYN-013.S2 */
export async function keepPairs(store: Store, shipped: DatedKit[], patch: string, now: number): Promise<void> {
  if ((await store.patchPairs()).some((pair) => pair.patch === patch)) return
  await store.savePatchPairs(await strongestPairs(store, shipped, patch), now)
}

/** What the draft needs about champions of one team, read once for a page. spec: SYN-010, SYN-011 */
export async function draftSynergy(store: Store, shipped: DatedKit[], now: number): Promise<DraftSynergy> {
  const strength = strengths(await store.championStats())
  const labels = await championLabels(store, shipped)
  return {
    pair: pairPointsOf({ stats: await statsNow(store, now), labels, strength: (id, role) => strength.of(id, role) }),
    labels,
    off: new Set(await store.checksOff()),
    rules: await rulesOf(store),
  }
}

/** Champions of ours for the two roles of a lane. */
type Ours = [Set<number>, Set<number>]

const byName = (a: Champion, b: Champion) => a.name.localeCompare(b.name)

/** The stored numbers of pairs that still count. */
const statsNow = async (store: Store, now: number) => currentStats(await store.synergyStats(), await store.synergyLoads(), now)

export function createSynergies({ store, counterLoad, teamLoad, clock, shipped }: Parts) {
  async function ownMembers(): Promise<Member[] | null> {
    const own = (await store.teams.list()).find(({ kind }) => kind === 'own')
    return own ? membersOfTeam(store, own) : null
  }

  const rules = () => rulesOf(store)

  /** What the player of the app is bad at, and nobody else of the team. spec: POOL-012.S6 */
  async function heldOf(): Promise<(member: Member, championId: number) => Held | undefined> {
    const held = heldBack(await store.poolEntries(), ['bad'])
    return ({ player }, championId) => (player.me ? held.get(championId) : undefined)
  }

  /** The champions a player of ours knows in their role. `isBad`: and would not take. */
  async function championsOf(member: Member, held: Awaited<ReturnType<typeof heldOf>>) {
    const known = knownChampions(member, await store.mastery(member.accounts.map(({ id }) => id)))
    return known.map((each) => ({ ...each, isBad: held(member, each.championId) !== undefined }))
  }

  /** spec: SYN-003.S2 to SYN-003.S4 — what is still to come, and where the shown numbers are from. */
  async function numbersOf(patches: string[], members: Member[] | null): Promise<SynergyNumbers> {
    const sources = await store.sources()
    const version = sources.find(({ source }) => source === 'dataDragon')?.version
    const patch = version ? patchName(version) : null
    const wanted = await wantedPartners(store, strengths(await store.championStats()), clock.now(), members)
    const loads = new Set(
      (await store.synergyLoads())
        // spec: SYN-003.S5 — an answer that left the stored one in place is an answer too.
        .filter((load) => load.newerSince !== null || (load.patch === patch && load.loadedAt !== null))
        .map(({ championId, role, partnerRole }) => `${championId} ${role} ${partnerRole}`),
    )
    const open = wanted.filter(({ championId, role }) => ROLES.some((partner) => partner !== role && !loads.has(`${championId} ${role} ${partner}`)))
    const opgg = sources.find(({ source }) => source === 'opgg')
    const inOrder = patches.toSorted((a, b) => a.localeCompare(b, undefined, { numeric: true }))
    return {
      toCome: new Set(open.map(({ championId }) => championId)).size,
      wanted: new Set(wanted.map(({ championId }) => championId)).size,
      loading: counterLoad.isRunning() || counterLoad.isLoadingPairs(),
      patch: inOrder[0] ?? null,
      newest: inOrder.at(-1) ?? null,
      team: members !== null,
      entered: members !== null || (await store.accounts()).some(({ removedAt }) => removedAt === null),
      failing: opgg !== undefined && (opgg.lastErrorAt ?? 0) > (opgg.lastSuccessAt ?? 0),
    }
  }

  /** Everything about the pairs of two roles, prepared once for a page. */
  async function prepare(lane: Lane) {
    const records = pairRecords(await statsNow(store, clock.now()), lane)
    const strength = strengths(await store.championStats())
    const labels = await championLabels(store, shipped)
    const { list, byLabels } = workOut({ records, lane, labels, strength: (id, role) => strength.of(id, role) })
    const names = new Map((await store.champions()).map((champion) => [champion.id, champion]))
    const champion = (id: number): Champion => names.get(id) ?? { id, name: `#${id}` }
    const found = await ownMembers()
    const members = found ?? []
    const held = await heldOf()
    const known: Set<number>[] = [new Set(), new Set()]
    /** Also what the player of the app is bad at. */
    const all: Set<number>[] = [new Set(), new Set()]
    for (const member of members) {
      const at = lane.indexOf(member.place.role as never)
      if (at < 0) continue
      for (const { championId, isBad } of await championsOf(member, held)) {
        all[at]!.add(championId)
        if (!isBad) known[at]!.add(championId)
      }
    }
    const row = ({ a, b, together, games, chance }: Worked): PairRow => ({
      a: champion(a),
      b: champion(b),
      labels: [fightLabels(labels(a)), fightLabels(labels(b))],
      together: Math.round(10 * together) / 10 + 0,
      games,
      sure: sureness(chance, games),
    })
    return { lane, list, byLabels, strength, labels, champion, members, held, team: found, known: known as Ours, all: all as Ours, row, patches: list.map(({ patch }) => patch) }
  }
  type Prepared = Awaited<ReturnType<typeof prepare>>

  /** Every pair of two champions of ours that they leave us. */
  const pairsOf = (ours: Ours, theirs: readonly number[]) =>
    [...ours[0]].flatMap((a) => [...ours[1]].map((b): [number, number] => [a, b])).filter(([a, b]) => a !== b && !theirs.includes(a) && !theirs.includes(b))
  /** Without what the player of the app is bad at no answer of ours is left. spec: POOL-012.S7 */
  const isOnlyBad = ({ known, all }: Prepared, theirs: readonly number[], ours: boolean) => ours && pairsOf(known, theirs).length === 0 && pairsOf(all, theirs).length > 0

  /** spec: SYN-004 — `ours`: every pair of champions two of us know; else every pair with public numbers. */
  async function answers({ lane, list, byLabels, labels, champion, known }: Prepared, theirs: readonly [number, number], ours: boolean): Promise<AnswerRow[]> {
    const worked = new Map(list.map((each) => [`${each.a} ${each.b}`, each]))
    const candidates = ours ? pairsOf(known, theirs) : list.map(({ a, b }): [number, number] => [a, b]).filter((pair) => !pair.some((id) => theirs.includes(id)))
    const matchup = matchupsOf(await store.matchupValues([...new Set([...candidates.flat(), ...theirs])]))
    const all = await rules()
    const theirLabels = theirs.map(labels)
    const found = candidates.map(([a, b]): AnswerRow => {
      const pair = worked.get(`${a} ${b}`)
      const answer = answerTo([a, b], theirs, pair?.together ?? byLabels(a, b), (own, mine, their, other) => matchup(own, lane[mine])(their, lane[other]))
      return {
        a: champion(a),
        b: champion(b),
        matchups: answer.matchups.map((each) => ({ ours: champion(each.ours), theirs: champion(each.theirs), points: each.points })),
        answer: answer.answer,
        together: answer.together,
        total: answer.total,
        known: answer.matchups.filter(({ points }) => points !== null).length,
        unknownPair: !pair,
        // spec: SYN-004.S3 — a rule is named and changes neither the points nor the order.
        rules: all.filter((rule) => ruleMet(rule, theirLabels, [labels(a), labels(b)])),
      }
    })
    // spec: SYN-004.S5 — with fewer than three of the four matchups known, a pair stands below the others.
    const enough = (row: AnswerRow) => Number(row.known >= ENOUGH_MATCHUPS)
    return found.sort((x, y) => enough(y) - enough(x) || y.total - x.total || y.together - x.together || byName(x.a, y.a) || byName(x.b, y.b))
  }

  /** spec: SYN-002.S6 — the steps of the number, what answers the pair, and who of us can play it. */
  async function chosenOf(prepared: Prepared, pair: Worked, ours: boolean): Promise<ChosenPair> {
    const { lane, members, held, row } = prepared
    const one = (value: number) => Math.round(10 * value) / 10 + 0
    const playersOf = (role: Role, championId: number): PairPlayer[] =>
      members
        .filter((member) => member.place.role === role)
        .map((member) => {
          const games = member.games.filter((game) => game.role === role && game.champion.id === championId)
          return { name: member.player.name, games: games.length, wins: games.filter(({ win }) => win).length, held: held(member, championId) }
        })
    return {
      ...row(pair),
      expected: one(pair.expected),
      won: one((100 * pair.wins) / pair.games),
      seen: one(pair.seen),
      byLabels: one(pair.byLabels),
      share: Math.round(100 * pair.share),
      chance: Math.round(100 * pair.chance),
      answers: (await answers(prepared, [pair.a, pair.b], ours)).slice(0, BESIDE),
      onlyBad: isOnlyBad(prepared, [pair.a, pair.b], ours),
      players: [playersOf(lane[0], pair.a), playersOf(lane[1], pair.b)],
    }
  }

  /** The names of our players by role and champion, for the champions they know and would take. spec: SYN-012.S4 */
  async function whoPlays(members: Member[], held: Awaited<ReturnType<typeof heldOf>>) {
    const names = new Map<string, string[]>()
    const bad = new Set<string>()
    for (const member of members) {
      for (const { championId, role, isBad } of await championsOf(member, held)) {
        const key = `${championId} ${role}`
        if (isBad) bad.add(key)
        else names.set(key, [...(names.get(key) ?? []), member.player.name])
      }
    }
    return {
      players: (championId: number, role: Role) => names.get(`${championId} ${role}`) ?? [],
      /** Somebody of us knows it, whether they would take it or not. */
      isOurs: (championId: number, role: Role) => names.has(`${championId} ${role}`) || bad.has(`${championId} ${role}`),
    }
  }

  return {
    /** spec: SYN-012, SYN-013 */
    async getStrong(query: StrongQuery): Promise<StrongPage> {
      const lane = laneOf(query.lane)
      const tiers = await store.championTiers()
      const list = (await store.publicLoads()).find(({ source, championId }) => source === 'opgg' && championId === 0)
      const newest = patchesOf(tiers)[0] ?? null
      // Pairs of a patch may be there without its ratings. Then it would look as if nobody had been strong.
      const patches = patchesOf(tiers)
      const patch = query.patch !== null && patches.includes(query.patch) ? query.patch : newest
      const isOver = patch !== newest
      const sources = await store.sources()
      const version = sources.find(({ source }) => source === 'dataDragon')?.version
      const now = version ? patchName(version) : null

      const { team, held, champion, list: live, strength } = await prepare(lane)
      const { players, isOurs } = await whoPlays(team ?? [], held)
      const percent = (share: number) => Math.round(1000 * share) / 10
      const roles = ROLES.map((role) => {
        const found = strongest(tiers.filter((tier) => tier.patch === patch && tier.role === role))
        const champions = found.map(
          ({ championId, tier, rank, rankBefore, games, wins, pickRate, banRate }): StrongChampion => ({
            champion: champion(championId),
            rating: ratingOf(tier),
            moved: rankBefore === null ? null : rankBefore - rank,
            ...{ games, winRate: percent(wins / games), pickRate: percent(pickRate), banRate: percent(banRate) },
            players: players(championId, role),
          }),
        )
        const shown = query.ours ? champions.filter((each) => each.players.length > 0) : champions
        return { role, champions: shown, onlyBad: shown.length === 0 && champions.some((each) => isOurs(each.champion.id, role)) }
      })

      // spec: SYN-012.S3 — for the newest patch the same numbers as in the part "Champion pairs".
      const past = isOver ? (await pairsOfPatch(store, shipped, patch!)).filter((pair) => pair.role === lane[0] && pair.partnerRole === lane[1]) : []
      const worked = isOver ? past.toSorted((x, y) => y.together - x.together).map((pair) => ({ ...pair, a: pair.championId, b: pair.partnerId })) : live
      const pairs = worked
        .map(({ patch, a, b, games, wins, together }): StrongPair & { patch: string } => {
          const who: [string[], string[]] = [players(a, lane[0]), players(b, lane[1])]
          return {
            ...{ patch, a: champion(a), b: champion(b), winRate: percent(wins / games), games },
            together: Math.round(10 * together) / 10 + 0,
            sure: sureness(chanceOf(together, games), games),
            // Somebody has to be there for both.
            players: who.every((names) => names.length > 0) ? who : null,
          }
        })
        .filter(({ players }) => !query.ours || players !== null)
        .slice(0, STRONG_PAIRS)
      const from = patchesOf(pairs)

      const most = strength.common(lane[0]).slice(0, MOST_PLAYED)
      const answered = new Set(
        (await store.synergyLoads())
          .filter((load) => load.role === lane[0] && load.partnerRole === lane[1] && (load.newerSince !== null || (load.loadedAt !== null && load.patch === now)))
          .map(({ championId }) => championId),
      )
      const opgg = sources.find(({ source }) => source === 'opgg')
      return {
        patches,
        patch,
        waits: now !== null && newest !== null && newest !== now ? { patch: now, few: list?.newerSince != null } : null,
        roles,
        pairs: pairs.map(({ patch: _patch, ...pair }) => pair),
        onlyBadPairs: pairs.length === 0 && worked.some(({ a, b }) => isOurs(a, lane[0]) && isOurs(b, lane[1])),
        pairPatches: from.length > 0 ? [from.at(-1)!, from[0]!] : null,
        progress: isOver ? null : { loaded: most.filter((id) => answered.has(id)).length, wanted: most.length, loading: counterLoad.isRunning() || counterLoad.isLoadingPairs() },
        team: team !== null,
        failing: opgg !== undefined && (opgg.lastErrorAt ?? 0) > (opgg.lastSuccessAt ?? 0),
      }
    },

    /** spec: SYN-002 */
    async getSynergyPairs(query: PairsQuery): Promise<PairsPage> {
      const prepared = await prepare(laneOf(query.lane))
      const { list, known, champion, row, patches } = prepared
      const offered = list.filter(({ a, b }) => query.champion === null || a === query.champion || b === query.champion)
      const among = (ours: Ours) => offered.filter(({ a, b }) => ours[0].has(a) && ours[1].has(b))
      const all = query.ours ? among(known) : offered
      const onlyBad = query.ours && all.length === 0 && among(prepared.all).length > 0
      if (query.worst) all.reverse()
      const chosen = all.find(({ a, b }) => query.chosen?.[0] === a && query.chosen[1] === b) ?? all[0]
      return {
        rows: all.slice(0, query.count).map(row),
        total: all.length,
        onlyBad,
        champions: [...new Set(list.flatMap(({ a, b }) => [a, b]))].map(champion).sort(byName),
        luck: againstLuck(list),
        chosen: chosen ? await chosenOf(prepared, chosen, query.ours) : null,
        numbers: await numbersOf(patches, prepared.team),
      }
    },

    /** spec: SYN-004 */
    async getSynergyAnswers(query: AnswersQuery): Promise<AnswersPage> {
      const prepared = await prepare(laneOf(query.lane))
      const { lane, list, known, strength, champion, labels, patches } = prepared
      const choices = ([0, 1] as const).map((place) =>
        [...new Set([...list.map((pair) => (place === 0 ? pair.a : pair.b)), ...strength.common(lane[place]), ...known[place]])].map(champion).sort(byName),
      ) as [Champion[], Champion[]]
      const offered = (id: number | undefined, place: 0 | 1) => choices[place].some((each) => each.id === id)
      // At first their best pair.
      const first = list[0] ? ([list[0].a, list[0].b] as const) : ([choices[0][0]?.id, choices[1].find((each) => each.id !== choices[0][0]?.id)?.id] as const)
      const asked = query.theirs && offered(query.theirs[0], 0) && offered(query.theirs[1], 1) && query.theirs[0] !== query.theirs[1] ? query.theirs : first
      const numbers = await numbersOf(patches, prepared.team)
      const [a, b] = asked
      const sourcesFor = (shown: { champion: Champion; role: Role }[]) => publicStateOf(store, counterLoad.isRunning(), [], shown)
      if (a === undefined || b === undefined) return { theirs: null, choices, rows: [], total: 0, onlyBad: false, numbers, public: await sourcesFor([]) }
      const found = await answers(prepared, [a, b], query.ours)
      const shown = found.slice(0, query.count).flatMap((row) => [{ champion: row.a, role: lane[0] }, { champion: row.b, role: lane[1] }])
      shown.push({ champion: champion(a), role: lane[0] }, { champion: champion(b), role: lane[1] })
      const pair = list.find((each) => each.a === a && each.b === b)
      return {
        theirs: { a: champion(a), b: champion(b), labels: [fightLabels(labels(a)), fightLabels(labels(b))], together: pair ? Math.round(10 * pair.together) / 10 + 0 : null },
        choices,
        rows: found.slice(0, query.count),
        total: found.length,
        onlyBad: isOnlyBad(prepared, [a, b], query.ours),
        numbers,
        public: await sourcesFor(shown),
      }
    },

    /** spec: SYN-005, SYN-007 */
    async getSynergyRules(): Promise<RulesPage> {
      const off = await store.checksOff()
      return {
        rules: await rules(),
        removed: (await store.answerRules()).filter(({ id, deleted }) => deleted && isBuiltInRule(id)).length,
        checks: TEAM_CHECKS.map((check) => ({ check, on: !off.includes(check) })),
      }
    },

    /** Null as ID makes a new rule. A changed rule that came with the app is an own one from then on. spec: SYN-005 */
    async saveRule(id: string | null, they: string[], we: string[]): Promise<void> {
      const labels = new Set([...BUILT_IN, ...(await store.ownLabels()).map((label) => label.id)])
      if (![...they, ...we].every((label) => labels.has(label))) throw new Error('No such label')
      const before = id === null ? undefined : (await rules()).find((rule) => rule.id === id)
      if (id !== null && !before) throw new Error('No such rule')
      const changed = before?.from === 'guides'
      await store.saveAnswerRules(
        [
          ...(changed ? [{ id: before.id, they: before.they, we: before.we, deleted: true }] : []),
          { id: id === null || changed ? randomUUID() : id, they, we, deleted: false },
        ],
        clock.now(),
      )
    },

    async removeRule(id: string): Promise<void> {
      const rule = (await rules()).find((each) => each.id === id)
      if (!rule) throw new Error('No such rule')
      await store.saveAnswerRules([{ id, they: rule.they, we: rule.we, deleted: true }], clock.now())
    },

    /** spec: SYN-005.S4 */
    restoreRules: (): Promise<void> => store.restoreAnswerRules(BUILT_IN_RULES.map(({ id }) => id), clock.now()),

    setCheck: (check: TeamCheck, on: boolean): Promise<void> => store.setCheck(check, on, clock.now()),

    /** Null without a team of one's own. spec: SYN-008, SYN-001.S3 */
    async getDuos(queue: DuoQueue): Promise<DuosPage | null> {
      const members = await ownMembers()
      if (!members) return null
      const { each, duos, groups } = duosOf(members.map(({ games }) => games), queue)
      const { accounts } = await teamLoad.state()
      let loading = false
      for (const member of members) loading ||= (await outstanding(store, member, accounts)).left
      return { players: members.map(({ player }, i) => ({ id: player.id, name: player.name, ...each[i]! })), duos, groups, loading }
    },
  }
}

export type SynergyService = ReturnType<typeof createSynergies>
