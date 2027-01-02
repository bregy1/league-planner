// The calls behind SCR-facts, its draft preparation, and the draft of SCR-match. Collects what the maths needs. spec: SCOUT-012 to SCOUT-018, SCOUT-020, SCOUT-025 to SCOUT-030, DRAFT
import { adviseDraft, type AdviceInput, type Damage } from '../core/advice'
import { analyse, OWN_TEAM, type AnalysisPage, type TeamChoices, type TeamLoading, type TeamToAnalyse } from '../core/analysis'
import { compareTeams, type ComparePlayer } from '../core/compare'
import { strengths } from '../core/counters'
import { playedTogether, resultsAgainst, withHeld } from '../core/draft'
import { pickedIn, takenIn, type DraftPage, type Fixture } from '../core/fixture'
import { newestKits, type DatedKit } from '../core/kits'
import { draftLabelsOf, laningOf } from '../core/laning'
import { ROLES, type Role } from '../core/match'
import { heldBack } from '../core/pool'
import { preparedFixture, type PreparationPage } from '../core/preparation'
import { dayOf, isArchived, type ComparisonPage, type NextMatch } from '../core/team'
import { plansOfTen } from '../core/tenPicks'
import { traitsByChampion } from '../core/traits'
import { winConditionOf } from '../core/winCondition'
import type { Store } from '../data/store'
import type { StoredTeam } from '../data/teams'
import type { Clock } from '../sources/limiter'
import type { CounterLoad } from './counterLoad'
import { endOf, enemiesInOrder, expectedOf, chosenIn, isAtWork, membersOfTeam, oftenPlayed, outstanding, playerOfRole, seatedAs, toTeamAccount, waitsSince, type Member } from './roster'
import { publicStateOf } from './service'
import type { Sync } from './sync'
import { draftSynergy } from './synergies'
import type { TeamLoad, TeamLoadState } from './teamLoad'

interface Parts {
  store: Store
  sync: Pick<Sync, 'isRunning' | 'state'>
  teamLoad: Pick<TeamLoad, 'state'>
  counterLoad: Pick<CounterLoad, 'isRunning'>
  clock: Clock
  /** What champions can do, as it comes with the app (SCOUT-062.S3). */
  shipped: DatedKit[]
}

/** `more`: games are still to come, `expected` in all. */
type Candidate = Member & { more: boolean; expected: number }
type Enemy = ReturnType<typeof enemiesInOrder>[number]

/** With fewer stored games the damage of a champion says nothing. */
const DAMAGE_GAMES = 5

/** spec: SCOUT-020 — who plays a role, and who could. */
function pick(members: Candidate[], role: Role, chosen: ReadonlySet<string>) {
  const able = members.filter(({ place }) => place.role === role)
  const starter = able.find(({ place }) => !place.substitute)
  const choice = starter ? [starter, ...able.filter((member) => member !== starter)] : able
  return {
    member: playerOfRole(members, role, chosen),
    choice: choice.map(({ player: { id, name, captain } }) => ({ id, name, captain })),
  }
}

export function createComparison({ store, sync, teamLoad, counterLoad, clock, shipped }: Parts) {
  async function candidates(team: StoredTeam, load: TeamLoadState): Promise<Candidate[]> {
    const found: Candidate[] = []
    for (const member of await membersOfTeam(store, team)) {
      const toCome = await outstanding(store, member, load.accounts)
      found.push({ ...member, more: toCome.left, expected: expectedOf(member.games.length, toCome) })
    }
    return found
  }

  /** spec: SCOUT-033 */
  async function loadingOf(members: Candidate[], load: TeamLoadState): Promise<TeamLoading | null> {
    const open = members.filter(({ more }) => more)
    if (open.length === 0) return null
    const sum = (of: (member: Candidate) => number) => members.reduce((all, member) => all + of(member), 0)
    return {
      games: sum(({ games }) => games.length),
      expected: sum(({ games, more, expected }) => (more ? expected : games.length)),
      doneAt: await endOf(store, open, load, sync),
      moves: open.some((member) => isAtWork(member, load, sync)),
      waiting: load.waiting,
      waitsSince: waitsSince(open, load),
    }
  }

  async function toCompare({ player, accounts, games, place, more }: Candidate): Promise<ComparePlayer> {
    // One that Riot does not find has no games to be old. spec: SCOUT-008.S6
    const looked = accounts.flatMap(({ notFound, checkedAt }) => (notFound ? [] : [checkedAt]))
    return {
      id: player.id,
      name: player.name,
      me: player.me,
      substitute: place.substitute,
      captain: player.captain,
      accounts: accounts.map(toTeamAccount),
      games,
      mastery: await store.mastery(accounts.map(({ id }) => id)),
      loading: more,
      lookedAt: looked.length > 0 && looked.every((at) => at !== null) ? Math.min(...looked) : null,
    }
  }

  /** Both teams with everybody in their place, and what is known about champions. Without an enemy only the own team. */
  async function bothTeams(enemy: Enemy | null, own: StoredTeam | undefined, lineupIds: string[], picked: number[]) {
    const load = await teamLoad.state()
    const chosen = new Set(lineupIds)
    const them = enemy ? seatedAs(await candidates(enemy, load), chosen) : []
    const us = own ? seatedAs(await candidates(own, load), chosen) : []
    const playing = ROLES.map((role) => ({ role, them: pick(them, role, chosen), us: pick(us, role, chosen) }))
    const lanes: Parameters<typeof compareTeams>[0]['lanes'] = []
    for (const lane of playing) {
      lanes.push({
        role: lane.role,
        them: lane.them.member ? await toCompare(lane.them.member) : null,
        us: lane.us.member ? await toCompare(lane.us.member) : null,
        choice: { them: lane.them.choice, us: lane.us.choice },
      })
    }
    return { them, us, playing, lanes, known: await knownAbout(lanes.flatMap(({ them, us }) => [them, us]), picked) }
  }

  /** One team with everybody in their place, or on the bench. */
  async function seated(team: StoredTeam, load: TeamLoadState, chosen: ReadonlySet<string>) {
    const members = seatedAs(await candidates(team, load), chosen)
    const five: Candidate[] = []
    const playing: TeamToAnalyse['playing'] = []
    for (const role of ROLES) {
      const { member, choice } = pick(members, role, chosen)
      if (member) five.push(member)
      playing.push({ role, player: member ? await toCompare(member) : null, choice })
    }
    const bench: TeamToAnalyse['bench'] = []
    for (const member of members) if (!five.includes(member)) bench.push({ role: member.place.role, player: await toCompare(member) })
    return { own: team.kind === 'own', playing, bench, members, five }
  }

  /** What the public sources say about everything these players can play, and what was picked. */
  async function knownAbout(players: (ComparePlayer | null)[], picked: number[] = []) {
    const ids = players.flatMap((player) => (player ? [...player.games.map(({ champion }) => champion.id), ...player.mastery.keys()] : []))
    return {
      values: await store.matchupValues([...new Set([...ids, ...picked])]),
      strength: strengths(await store.championStats()),
      champions: new Map((await store.champions()).map((champion) => [champion.id, champion])),
      now: clock.now(),
    }
  }

  /** What both pages show about the two teams. `gone`: champions nobody can play any more. */
  async function compare(enemy: Enemy, own: StoredTeam | undefined, enemies: Enemy[], both: Awaited<ReturnType<typeof bothTeams>>, gone: ReadonlySet<number>) {
    const { them, us, playing, lanes, known } = both
    const today = dayOf(clock.now())
    const found = compareTeams({ lanes, gone, ...known })
    const { id, name, match, lookedAt } = enemy
    const head: NextMatch = {
      team: { id, name, match },
      teams: enemies
        .filter((each) => each.id === id || !isArchived(each.match?.date ?? null, today))
        .map(({ id, name, match }) => ({ id, name, match })),
      own: own ? { id: own.id } : null,
      loadedAt: lookedAt,
      loading: them.some((member) => member.more),
    }
    const ours = playing.flatMap(({ us }) => us.member ?? [])
    // spec: CNTR-001.S5 — the numbers that are loaded for the team, and how old those are that are used.
    const wanted = ours.flatMap(oftenPlayed).map(({ championId, role }) => ({ champion: { id: championId }, role }))
    const shown = found.lanes.flatMap(({ role, ours }) => ours.map(({ champion }) => ({ champion, role })))
    const theirs = new Set(found.lanes.flatMap((lane) => lane.theirs.map(({ champion }) => champion.id)))
    const met = await store.gamesAgainst(ours.flatMap(({ accounts }) => accounts.map(({ id }) => id)), [...theirs])
    return {
      ...head,
      unplaced: { them: unplaced(them), us: unplaced(us) },
      ...found,
      pairs: playedTogether(lanes),
      met: resultsAgainst(lanes, met),
      public: await publicStateOf(store, counterLoad.isRunning(), wanted, shown),
    }
  }

  /** Once all five places are taken, nobody else is missing in one. spec: SCOUT-011.S5, IMP-004.S4 */
  const unplaced = (members: Candidate[]) => {
    const isFull = ROLES.every((role) => members.some(({ place }) => place.role === role && !place.substitute))
    return isFull ? [] : members.filter(({ place }) => place.role === null).map(({ player }) => player.name)
  }

  async function teamsNow() {
    const teams = await store.teams.list()
    return { own: teams.find(({ kind }) => kind === 'own'), enemies: enemiesInOrder(teams, dayOf(clock.now())) }
  }

  /** spec: DRAFT-016 — the shares of each champion, over every stored match. */
  async function damageShares(): Promise<Map<number, Damage>> {
    const shares = new Map<number, Damage>()
    for (const [id, { games, physical, magic, pure }] of await store.damage()) {
      const total = physical + magic + pure
      if (games >= DAMAGE_GAMES && total > 0) shares.set(id, { physical: physical / total, magic: magic / total, real: pure / total })
    }
    return shares
  }

  /** What the champions can do and are labelled as, with the changes by hand. spec: SCOUT-039.S4, SCOUT-062 */
  async function labelled() {
    return { kits: newestKits(await store.kits(), shipped), changes: await store.labelChanges() }
  }


  /** What the advice about one game stands on: of the draft of a match, and of the preparation before one. */
  async function drafted(fixture: Fixture, number: number, ownResults: boolean) {
    const game = fixture.games.find((game) => game.number === number)!
    const { own, enemies } = await teamsNow()
    const enemy = enemies.find(({ id }) => id === fixture.team.id) ?? null
    const both = await bothTeams(enemy, own, fixture.lineup, pickedIn(game))
    // Without the enemy there is no advice, only the places and the steps.
    const lanes: AdviceInput['lanes'] = enemy ? both.lanes : []
    const known = { ...both.known, lanes, ownResults }
    const held = heldBack(await store.poolEntries())
    const advice = adviseDraft({ fixture, number, held, ...known, damage: await damageShares(), synergy: await draftSynergy(store, shipped, clock.now()) })
    let comparison: ComparisonPage | null = null
    if (enemy && own) {
      const found = await compare(enemy, own, enemies, both, takenIn(fixture, number))
      comparison = { kind: 'comparison', ...found, lanes: withHeld(found.lanes, held) }
    }
    return { own, known, advice, comparison }
  }

  return {
    /** spec: SCOUT-025.S1, SCOUT-025.S2 */
    async getTeamChoices(): Promise<TeamChoices> {
      const { own, enemies } = await teamsNow()
      const today = dayOf(clock.now())
      const others = enemies.map(({ id, name, match }) => ({ id, name, own: false, match, archived: isArchived(match?.date ?? null, today) }))
      const inOrder = others.toSorted((a, b) => Number(a.archived) - Number(b.archived))
      return {
        teams: own ? [{ id: own.id, name: own.name, own: true, match: null, archived: false }, ...inOrder] : inOrder,
        next: enemies.find(({ match }) => match !== null && match.daysLeft >= 0)?.id ?? null,
      }
    },

    /** spec: SCOUT-025, SCOUT-029, SCOUT-030, SCOUT-033, SCOUT-034, DRAFT-008, POOL-012 */
    async getAnalysis(teamIds: string[], lineupIds: string[], ownResults: boolean): Promise<AnalysisPage | null> {
      const { own, enemies } = await teamsNow()
      const wanted = new Set(teamIds)
      const chosen = [...wanted].flatMap((id) => enemies.find((each) => each.id === id) ?? [])
      const shown = [...(own && (wanted.has(own.id) || wanted.has(OWN_TEAM)) ? [{ ...own, match: null }] : []), ...chosen]
      if (shown.length === 0) return null

      const load = await teamLoad.state()
      const teams: Awaited<ReturnType<typeof seated>>[] = []
      // spec: IMP-004.S1 — of the own team alone nobody knows which match is meant.
      const lineups = await chosenIn(store, shown, lineupIds, chosen[0]?.match ?? null)
      for (const [i, team] of shown.entries()) teams.push(await seated(team, load, new Set(lineups[i])))

      const players = teams.flatMap(({ playing }) => playing.map(({ player }) => player))
      // spec: POOL-012.S6 — as on Counter pick, what is parked still counts.
      const held = heldBack(await store.poolEntries(), ['bad'])
      const analysis = analyse({ teams, ownResults, held, ...(await knownAbout(players)) })
      const { lanes } = analysis
      const [us, them] = (['us', 'them'] as const).map((side) => teams.find((_, i) => analysis.teams[i]!.side === side))
      const theirs = new Set(lanes.flatMap((lane) => lane.theirs.map(({ champion }) => champion.id)))
      // Of an enemy nobody asks who could help out.
      const met = us?.own && them ? await store.gamesAgainst(us.five.flatMap(({ accounts }) => accounts.map(({ id }) => id)), [...theirs]) : []
      // spec: CNTR-001.S5 — only for the own team numbers are loaded.
      const toLoad = teams.flatMap(({ own, five }) => (own ? five.flatMap(oftenPlayed) : [])).map(({ championId, role }) => ({ champion: { id: championId }, role }))
      const used = lanes.flatMap(({ role, ours, theirs }) => [...ours, ...theirs].map(({ champion }) => ({ champion, role })))
      const loading: (TeamLoading | null)[] = []
      for (const { members } of teams) loading.push(await loadingOf(members, load))
      return {
        ...analysis,
        teams: analysis.teams.map((found, i) => {
          const { id, name, match, lookedAt } = shown[i]!
          return { ...found, id, name, match, loadedAt: lookedAt, loading: loading[i]!, lineup: lineups[i]! }
        }),
        unplaced: { them: unplaced(them?.members ?? []), us: unplaced(us?.members ?? []) },
        met: resultsAgainst((us?.playing ?? []).map(({ role, player }) => ({ role, us: player })), met),
        public: await publicStateOf(store, counterLoad.isRunning(), toLoad, used),
      }
    },

    /** Null: without both teams there are no questions. spec: DRAFT-023 */
    async getPreparation(teamId: string, lineupIds: string[], ownResults: boolean): Promise<PreparationPage | null> {
      const { own, enemies } = await teamsNow()
      const enemy = enemies.find(({ id }) => id === teamId)
      if (!own || !enemy) return null
      const lineup = (await chosenIn(store, [own, enemy], lineupIds, enemy.match)).flat()
      const fixture = preparedFixture(await store.fixtures.list(), enemy, lineup, dayOf(clock.now()))
      const number = fixture.games.length
      const { advice, comparison } = await drafted(fixture, number, ownResults)
      return { fixture, number, advice, comparison: comparison! }
    },

    /** spec: MATCH-005.S3, DRAFT-009 to DRAFT-016, DRAFT-018, DRAFT-022, SCOUT-018, SCOUT-020.S3, SCOUT-026, SCOUT-034 */
    async getDraft(fixtureId: string, number: number, ownResults: boolean): Promise<DraftPage | null> {
      const fixture = (await store.fixtures.list()).find(({ id }) => id === fixtureId)
      if (!fixture?.games.some((game) => game.number === number)) return null
      const { own, known, advice, comparison } = await drafted(fixture, number, ownResults)
      const { kits, changes } = await labelled()
      const traits = traitsByChampion(kits, changes)
      // spec: SCOUT-042 to SCOUT-044 — read anew each time: a few hundred rows, and more matches are counted meanwhile.
      const counted = { sums: await store.lanes(), labels: draftLabelsOf(kits, changes), counting: await store.lanesCounting() }
      const laning = laningOf(counted.sums, counted.labels)
      const plans = plansOfTen(known, advice.places, traits, laning)
      const win = winConditionOf(known, advice.places, traits, laning)
      // The list of the general strength has the champion 0.
      const list = (await store.publicLoads()).find(({ source, championId, loadedAt }) => source === 'opgg' && championId === 0 && loadedAt !== null)
      return { fixture, number, advice, strongPatch: list?.patch || null, ownLabels: await store.ownLabels(), comparison, plans, lanes: counted, win, own: own ? { id: own.id, name: own.name } : null }
    },
  }
}

export type ComparisonService = ReturnType<typeof createComparison>
