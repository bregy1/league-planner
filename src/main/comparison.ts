// The calls behind SCR-facts and the draft of SCR-match. Collects what the maths needs. spec: SCOUT-012 to SCOUT-018, SCOUT-020, DRAFT
import { adviseBeforeDraft, adviseDraft, type AdviceInput, type Damage } from '../core/advice'
import { compareTeams, type ComparePlayer } from '../core/compare'
import { strengths } from '../core/counters'
import { playedTogether, resultsAgainst } from '../core/draft'
import { factsOf } from '../core/facts'
import { takenIn, type DraftPage } from '../core/fixture'
import { ROLES, type Role } from '../core/match'
import { dayOf, isArchived, type ComparisonPage, type Facts, type NextMatch, type NoMatch } from '../core/team'
import type { Store } from '../data/store'
import type { StoredTeam } from '../data/teams'
import type { Clock } from '../sources/limiter'
import type { CounterLoad } from './counterLoad'
import { enemiesInOrder, membersOfTeam, oftenPlayed, outstanding, toTeamAccount, type Member } from './roster'
import { publicStateOf } from './service'
import type { TeamLoad, TeamLoadState } from './teamLoad'

interface Parts {
  store: Store
  teamLoad: Pick<TeamLoad, 'state'>
  counterLoad: Pick<CounterLoad, 'isRunning'>
  clock: Clock
}

type Candidate = Member & { more: boolean }
type Enemy = ReturnType<typeof enemiesInOrder>[number]

/** With fewer stored games the damage of a champion says nothing. */
const DAMAGE_GAMES = 5

/** spec: SCOUT-020 — who plays a role, and who could. */
function pick(members: Candidate[], role: Role, chosen: ReadonlySet<string>) {
  const able = members.filter(({ place }) => place.role === role)
  const starter = able.find(({ place }) => !place.substitute)
  const choice = starter ? [starter, ...able.filter((member) => member !== starter)] : able
  return {
    member: able.find(({ player }) => chosen.has(player.id)) ?? starter,
    choice: choice.map(({ player: { id, name, captain } }) => ({ id, name, captain })),
  }
}

export function createComparison({ store, teamLoad, counterLoad, clock }: Parts) {
  async function candidates(team: StoredTeam, load: TeamLoadState): Promise<Candidate[]> {
    const found: Candidate[] = []
    for (const member of await membersOfTeam(store, team)) {
      found.push({ ...member, more: (await outstanding(store, member, load.accounts)).left })
    }
    return found
  }

  async function toCompare({ player, accounts, games, place, more }: Candidate): Promise<ComparePlayer> {
    const looked = accounts.flatMap(({ checkedAt }) => checkedAt ?? [])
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
      lookedAt: looked.length > 0 && looked.length === accounts.length ? Math.min(...looked) : null,
    }
  }

  /** Both teams with everybody in their place, and what is known about champions. Without an enemy only the own team. */
  async function bothTeams(enemy: Enemy | null, own: StoredTeam | undefined, lineupIds: string[]) {
    const load = await teamLoad.state()
    const them = enemy ? await candidates(enemy, load) : []
    const us = own ? await candidates(own, load) : []
    const chosen = new Set(lineupIds)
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
    const ids = lanes.flatMap(({ them, us }) => [them, us].flatMap((player) => (player ? [...player.games.map(({ champion }) => champion.id), ...player.mastery.keys()] : [])))
    const known = {
      values: await store.matchupValues([...new Set(ids)]),
      strength: strengths(await store.championStats()),
      champions: new Map((await store.champions()).map((champion) => [champion.id, champion])),
      now: clock.now(),
    }
    return { them, us, playing, lanes, known }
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
    /** spec: SCOUT-011.S5 */
    const unplaced = (members: Candidate[]) => members.filter(({ place }) => place.role === null).map(({ player }) => player.name)
    return {
      ...head,
      unplaced: { them: unplaced(them), us: unplaced(us) },
      ...found,
      pairs: playedTogether(lanes),
      met: resultsAgainst(lanes, met),
      public: await publicStateOf(store, counterLoad.isRunning(), wanted, shown),
    }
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

  return {
    /** spec: SCOUT-012, DRAFT-008 — no draft changes anything here (DRAFT-008.S5). */
    async getFacts(teamId: string | null, lineupIds: string[]): Promise<Facts> {
      const { own, enemies } = await teamsNow()
      // spec: SCOUT-012.S6, SCOUT-012.S8 — the next one also when the chosen one has been deleted in the meantime.
      const listed = enemies.find((each) => !isArchived(each.match?.date ?? null, dayOf(clock.now())))
      const enemy = enemies.find(({ id }) => id === teamId) ?? listed
      if (!enemy) return { kind: 'noTeam', own: own ? { id: own.id } : null } satisfies NoMatch

      const both = await bothTeams(enemy, own, lineupIds)
      const { them, us, playing, lanes, known } = both
      const page = await compare(enemy, own, enemies, both, new Set())
      const bench: Parameters<typeof factsOf>[0]['bench'] = []
      for (const member of them) {
        if (!playing.some((lane) => lane.them.member === member)) bench.push({ role: member.place.role, player: await toCompare(member) })
      }
      const isKnown = (members: Candidate[]) => members.some(({ games }) => games.length > 0)
      const advice = adviseBeforeDraft({ lanes, ...known, damage: await damageShares() })
      return {
        kind: 'facts',
        ...page,
        known: { them: isKnown(them), us: isKnown(us) },
        facts: factsOf({ lanes: page.lanes, bans: page.bans, playing: lanes, bench, pairs: page.pairs, advice, now: known.now }),
      }
    },

    /** spec: MATCH-005.S3, DRAFT-009 to DRAFT-016, SCOUT-018, SCOUT-020.S3 */
    async getDraft(fixtureId: string, number: number): Promise<DraftPage | null> {
      const fixture = (await store.fixtures.list()).find(({ id }) => id === fixtureId)
      if (!fixture?.games.some((game) => game.number === number)) return null
      const { own, enemies } = await teamsNow()
      const enemy = enemies.find(({ id }) => id === fixture.team.id) ?? null
      const both = await bothTeams(enemy, own, fixture.lineup)
      // Without the enemy there is no advice, only the places and the steps.
      const lanes: AdviceInput['lanes'] = enemy ? both.lanes : []
      const advice = adviseDraft({ fixture, number, lanes, ...both.known, damage: await damageShares() })
      let comparison: ComparisonPage | null = null
      if (enemy && own) comparison = { kind: 'comparison', ...(await compare(enemy, own, enemies, both, takenIn(fixture, number))) }
      return { fixture, number, advice, comparison, own: own ? { id: own.id, name: own.name } : null }
    },
  }
}

export type ComparisonService = ReturnType<typeof createComparison>
