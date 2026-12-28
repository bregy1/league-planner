// The calls behind SCR-comparison and SCR-facts. Collects what the maths needs. spec: SCOUT-012 to SCOUT-018, SCOUT-020, DRAFT
import { compareTeams, type ComparePlayer } from '../core/compare'
import { strengths } from '../core/counters'
import { playedTogether, resultsAgainst } from '../core/draft'
import { factsOf } from '../core/facts'
import { ROLES, type Role } from '../core/match'
import { dayOf, daysBetween, isArchived, type Comparison, type Facts, type NextMatch, type NoMatch } from '../core/team'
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

/** spec: SCOUT-020 — who plays a role, and who could. */
function pick(members: Candidate[], role: Role, chosen: ReadonlySet<string>) {
  const able = members.filter(({ place }) => place.role === role)
  const starter = able.find(({ place }) => !place.substitute)
  const choice = starter ? [starter, ...able.filter((member) => member !== starter)] : able
  return {
    member: able.find(({ player }) => chosen.has(player.id)) ?? starter,
    choice: choice.map(({ player: { id, name } }) => ({ id, name })),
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
      accounts: accounts.map(toTeamAccount),
      games,
      mastery: await store.mastery(accounts.map(({ id }) => id)),
      loading: more,
      lookedAt: looked.length > 0 && looked.length === accounts.length ? Math.min(...looked) : null,
    }
  }

  /** Both teams with everybody in their place. `gone`: champions nobody can play any more. */
  async function bothTeams(teamId: string | null, lineupIds: string[], gone: number[]) {
    const teams = await store.teams.list()
    const today = dayOf(clock.now())
    const enemies = enemiesInOrder(teams, today)
    const own = teams.find(({ kind }) => kind === 'own')
    const ownId = own ? { id: own.id } : null
    const listed = enemies.filter(({ matchDay }) => !isArchived(matchDay, today))
    // spec: SCOUT-012.S6, SCOUT-012.S8 — the next one also when the chosen one has been deleted in the meantime.
    const enemy = enemies.find(({ id }) => id === teamId) ?? listed[0]
    if (!enemy) return { kind: 'noTeam', own: ownId } satisfies NoMatch

    const load = await teamLoad.state()
    const them = await candidates(enemy, load)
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

    const ours = playing.flatMap(({ us }) => us.member ?? [])
    const champions = new Map((await store.champions()).map((champion) => [champion.id, champion]))
    const found = compareTeams({
      lanes,
      gone: new Set(gone),
      values: await store.publicValues([...new Set(ours.flatMap(({ games }) => games.map(({ champion }) => champion.id)))]),
      strength: strengths(await store.championStats()),
      champions,
      now: clock.now(),
    })
    const { id, name, league, matchDay } = enemy
    const head: NextMatch = {
      team: { id, name, league, matchDay, daysLeft: matchDay === null ? null : daysBetween(today, matchDay) },
      teams: enemies.filter((each) => each === enemy || listed.includes(each)).map((each) => ({ id: each.id, name: each.name, matchDay: each.matchDay })),
      own: ownId,
      loadedAt: enemy.lookedAt,
      loading: them.some((member) => member.more),
    }
    return { kind: 'match' as const, head, them, us, playing, lanes, ours, found }
  }

  return {
    async getComparison(teamId: string | null, lineupIds: string[], gone: number[]): Promise<Comparison> {
      const both = await bothTeams(teamId, lineupIds, gone)
      if (both.kind === 'noTeam') return both
      const { head, them, us, lanes, ours, found } = both
      // spec: CNTR-001.S5 — the numbers that are loaded for the team, and how old those are that are used.
      const wanted = ours.flatMap(oftenPlayed).map(({ championId, role }) => ({ champion: { id: championId }, role }))
      const shown = found.lanes.flatMap(({ role, ours }) => ours.map(({ champion }) => ({ champion, role })))
      const theirs = new Set(found.lanes.flatMap((lane) => lane.theirs.map(({ champion }) => champion.id)))
      const met = await store.gamesAgainst(ours.flatMap(({ accounts }) => accounts.map(({ id }) => id)), [...theirs])

      /** spec: SCOUT-011.S5 */
      const unplaced = (members: Candidate[]) => members.filter(({ place }) => place.role === null).map(({ player }) => player.name)
      return {
        kind: 'comparison',
        ...head,
        unplaced: { them: unplaced(them), us: unplaced(us) },
        ...found,
        pairs: playedTogether(lanes),
        met: resultsAgainst(lanes, met),
        public: await publicStateOf(store, counterLoad.isRunning(), wanted, shown),
      }
    },

    /** spec: DRAFT-008 — champions that are gone change nothing here (DRAFT-008.S5). */
    async getFacts(teamId: string | null, lineupIds: string[]): Promise<Facts> {
      const both = await bothTeams(teamId, lineupIds, [])
      if (both.kind === 'noTeam') return both
      const { head, them, us, playing, lanes, found } = both
      const bench: Parameters<typeof factsOf>[0]['bench'] = []
      for (const member of them) {
        if (!playing.some((lane) => lane.them.member === member)) bench.push({ role: member.place.role, player: await toCompare(member) })
      }
      const isKnown = (members: Candidate[]) => members.some(({ games }) => games.length > 0)
      return {
        kind: 'facts',
        ...head,
        known: { them: isKnown(them), us: isKnown(us) },
        facts: factsOf({ ...found, playing: lanes, bench, pairs: playedTogether(lanes), now: clock.now() }),
      }
    },
  }
}

export type ComparisonService = ReturnType<typeof createComparison>
