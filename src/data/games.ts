// The stored answers of Riot, read for one game in detail. spec: GAME
import { and, desc, eq, inArray, ne } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/better-sqlite3'
import { gunzipSync } from 'node:zlib'
import { z } from 'zod'
import { OBJECTIVES, queueName, modeName, type Course, type Kill, type Mode, type Outcome, type QueueName, type Role } from '../core/match'
import type { GameNumber, NumbersOfGame, PlayerOfGame } from '../core/game'
import type { MoreOfGame } from '../core/gameFacts'
import type { StoredMinutes } from '../core/minutes'
import { trueTaken } from '../core/moments'
import { counted, isAside } from './counted'
import { champion, match, matchCourse, matchKills, matchPlayer, matchRaw } from './schema'

type Db = ReturnType<typeof drizzle>

export interface StoredPlayer extends PlayerOfGame {
  championId: number
  championName: string
  name: string | null
  win: boolean
}
export interface StoredGame extends NumbersOfGame<StoredPlayer> {
  /** The number of the player whose row was asked for. */
  number: number
  accountId: string | null
  startedAt: number
  queue: QueueName | Mode
  outcome: Outcome
}

export interface GameStore {
  /** `id`: of a player in a match, as in a list of games. Null when it is not there or cannot be read. spec: GAME-001.S6 */
  one(id: string, failed: (error: unknown) => void): Promise<StoredGame | null>
  /** The newest counted games of these accounts on a champion in a role, but not the match of this player. spec: GAME-004 */
  others(id: string, accountIds: string[], most: number, failed: (error: unknown) => void): Promise<{ game: NumbersOfGame; number: number }[]>
  /** Objectives, bans and kills of the same game, as far as they are stored. spec: ASK-010.S1 */
  more(id: string, failed: (error: unknown) => void): Promise<MoreOfGame>
  /** The minutes of the same game, with Riot's name of the match. spec: GAME-005, GAME-006 */
  minutes(id: string, failed: (error: unknown) => void): Promise<{ riotId: string; minutes: StoredMinutes } | null>
}

/** Missing or strange counts as not sent. */
const amount = z.number().nonnegative().optional().catch(undefined)
const challenges = z.object({ soloKills: amount, maxCsAdvantageOnLaneOpponent: z.number().optional().catch(undefined) })
const answer = z.object({
  info: z.object({
    participants: z.array(
      z.object({
        participantId: z.number().int(),
        riotIdGameName: z.string().optional().catch(undefined),
        ...{ goldEarned: amount, totalMinionsKilled: amount, neutralMinionsKilled: amount, totalDamageDealtToChampions: amount },
        ...{ totalTimeSpentDead: amount, damageDealtToTurrets: amount, damageDealtToObjectives: amount },
        ...{ totalDamageTaken: amount, damageSelfMitigated: amount, timeCCingOthers: amount },
        ...{ visionScore: amount, wardsPlaced: amount, wardsKilled: amount, visionWardsBoughtInGame: amount },
        ...{ totalHealsOnTeammates: amount, totalDamageShieldedOnTeammates: amount },
        challenges: challenges.optional().catch(undefined),
      }),
    ),
  }),
})
/** A copy of somebody else has less. What is missing is not known. */
const objective = z.object({ kills: z.number().int().nonnegative(), first: z.boolean() }).optional().catch(undefined)
const teamsAnswer = z.object({
  info: z.object({
    teams: z
      .array(
        z.object({
          teamId: z.number().int(),
          bans: z.array(z.object({ championId: z.number().int() })).catch([]),
          objectives: z.object(Object.fromEntries(OBJECTIVES.map((name) => [name, objective])) as Record<(typeof OBJECTIVES)[number], typeof objective>).catch({}),
        }),
      )
      .catch([]),
  }),
})
type TeamAnswer = z.infer<typeof teamsAnswer>['info']['teams'][number]
const teamsOf = (body: Buffer): TeamAnswer[] => teamsAnswer.parse(JSON.parse(gunzipSync(body).toString('utf8'))).info.teams
const objectivesOf = ({ objectives }: TeamAnswer): MoreOfGame['teams'][number]['objectives'] =>
  Object.fromEntries(OBJECTIVES.flatMap((name) => (objectives[name] ? [[name, { count: objectives[name].kills, first: objectives[name].first }]] : [])))
const killsOf = (body: Buffer) => JSON.parse(gunzipSync(body).toString('utf8')) as Kill[]

type Participant = z.infer<typeof answer>['info']['participants'][number]

/** Unknown as soon as one part is. */
const together = (one: number | undefined, other: number | undefined, sign = 1) =>
  one === undefined || other === undefined ? null : Math.max(0, one + sign * other)

/** spec: GAME-003, the table. Kills, deaths and assists stand in columns of their own. */
function numbersOf(sent: Participant, score: { kills: number; deaths: number; assists: number }): Record<GameNumber, number | null> {
  return {
    gold: sent.goldEarned ?? null,
    cs: together(sent.totalMinionsKilled, sent.neutralMinionsKilled),
    csLead: sent.challenges?.maxCsAdvantageOnLaneOpponent ?? null,
    damage: sent.totalDamageDealtToChampions ?? null,
    kills: score.kills,
    deaths: score.deaths,
    assists: score.assists,
    soloKills: sent.challenges?.soloKills ?? null,
    dead: sent.totalTimeSpentDead ?? null,
    turrets: sent.damageDealtToTurrets ?? null,
    epics: together(sent.damageDealtToObjectives, sent.damageDealtToTurrets, -1),
    taken: sent.totalDamageTaken ?? null,
    blocked: sent.damageSelfMitigated ?? null,
    control: sent.timeCCingOthers ?? null,
    vision: sent.visionScore ?? null,
    wards: sent.wardsPlaced ?? null,
    cleared: sent.wardsKilled ?? null,
    controlWards: sent.visionWardsBoughtInGame ?? null,
    help: together(sent.totalHealsOnTeammates, sent.totalDamageShieldedOnTeammates),
  }
}

/** Each player needs a number for each minute. A course from the shared database can be of another kind. */
function courseOf(body: Buffer): Course {
  const course = JSON.parse(gunzipSync(body).toString('utf8')) as Course
  if (course.players.some(({ gold, cs, xp }) => [gold, cs, xp].some((each) => each.length !== course.times.length))) throw new Error('A stored course has gaps')
  return course
}

function read<T>(body: Buffer | null | undefined, as: (body: Buffer) => T, otherwise: T, failed: (error: unknown) => void): T {
  if (!body) return otherwise
  try {
    return as(body)
  } catch (error) {
    failed(error)
    return otherwise
  }
}

/** `mostTries`: after so many, Riot is not asked for a course again. */
export function createGameStore(db: Db, mostTries: number): GameStore {
  const columns = {
    ...{ number: matchPlayer.number, side: matchPlayer.side, role: matchPlayer.role, win: matchPlayer.win },
    ...{ championId: matchPlayer.championId, championName: matchPlayer.championName },
    ...{ kills: matchPlayer.kills, deaths: matchPlayer.deaths, assists: matchPlayer.assists },
  }
  type Row = { number: number; side: number; role: Role | null; win: boolean; championId: number; championName: string; kills: number; deaths: number; assists: number }

  /** Throws when the answer does not fit the stored players. */
  function playersOf(body: Buffer, rows: Row[]): StoredPlayer[] {
    const { participants } = answer.parse(JSON.parse(gunzipSync(body).toString('utf8'))).info
    return rows.map(({ kills, deaths, assists, ...row }) => {
      const sent = participants.find(({ participantId }) => participantId === row.number)
      if (!sent) throw new Error('A player is missing in a stored game')
      return { ...row, name: sent.riotIdGameName || null, numbers: numbersOf(sent, { kills, deaths, assists }) }
    })
  }

  return {
    async minutes(id, failed) {
      const row = db
        .select({ riotId: match.riotId, body: matchCourse.body, tries: matchCourse.tries, kills: matchKills.body, raw: matchRaw.body })
        .from(matchPlayer)
        .innerJoin(match, eq(match.id, matchPlayer.matchId))
        .leftJoin(matchCourse, eq(matchCourse.matchId, match.id))
        .leftJoin(matchKills, eq(matchKills.matchId, match.id))
        .leftJoin(matchRaw, eq(matchRaw.matchId, match.id))
        .where(eq(matchPlayer.id, id))
        .get()
      if (!row) return null
      const { riotId, body, raw } = row
      const open = (row.tries ?? 0) < mostTries ? 'open' : 'gone'
      if (!body) return { riotId, minutes: { state: open } }
      try {
        const { times, players, kills, taken } = courseOf(body)
        const known = { kills: kills ?? read(row.kills, killsOf, null, failed), taken: taken && raw ? trueTaken(taken, read(raw, teamsOf, [], failed).map((team) => ({ side: team.teamId, objectives: objectivesOf(team) }))) : [] }
        // Once Riot was asked for all of it, there is no more to come.
        return { riotId, minutes: { state: 'stored', course: { times, players }, happened: { state: taken === undefined ? open : taken && known.kills ? 'known' : 'gone', ...known } } }
      } catch (error) {
        failed(error)
        return { riotId, minutes: { state: 'open' } }
      }
    },

    async more(id, failed) {
      const row = db
        .select({ raw: matchRaw.body, course: matchCourse.body, kills: matchKills.body })
        .from(matchPlayer)
        .leftJoin(matchRaw, eq(matchRaw.matchId, matchPlayer.matchId))
        .leftJoin(matchCourse, eq(matchCourse.matchId, matchPlayer.matchId))
        .leftJoin(matchKills, eq(matchKills.matchId, matchPlayer.matchId))
        .where(eq(matchPlayer.id, id))
        .get()
      const teams = read(row?.raw, teamsOf, [], failed)
      const course = read(row?.course, courseOf, null, failed)
      const banned = teams.flatMap(({ bans }) => bans.map(({ championId }) => championId))
      const names = new Map(banned.length > 0 ? db.select({ id: champion.riotId, name: champion.name }).from(champion).where(inArray(champion.riotId, banned)).all().map(({ id, name }) => [id, name]) : [])
      return {
        teams: teams.map((team) => ({ side: team.teamId, bans: team.bans.flatMap(({ championId }) => names.get(championId) ?? []), objectives: objectivesOf(team) })),
        kills: course?.kills ?? read(row?.kills, killsOf, null, failed),
        taken: trueTaken(course?.taken ?? [], teams.map((team) => ({ side: team.teamId, objectives: objectivesOf(team) }))),
      }
    },

    async one(id, failed) {
      const row = db
        .select({
          ...{ matchId: match.id, number: matchPlayer.number, accountId: matchPlayer.accountId, place: matchPlayer.place, body: matchRaw.body },
          ...{ startedAt: match.startedAt, seconds: match.seconds, queueId: match.queueId, tournament: match.tournament, outcome: match.outcome },
        })
        .from(matchPlayer)
        .innerJoin(match, eq(match.id, matchPlayer.matchId))
        .leftJoin(matchRaw, eq(matchRaw.matchId, match.id))
        .where(eq(matchPlayer.id, id))
        .get()
      if (!row) return null
      const { matchId, body, queueId, tournament, place, ...game } = row
      try {
        if (!body) throw new Error('A stored game has no answer')
        const rows = db.select(columns).from(matchPlayer).where(eq(matchPlayer.matchId, matchId)).orderBy(matchPlayer.number).all()
        const queue = isAside({ queueId, tournament }) ? modeName(queueId, place) : queueName(queueId)
        return { ...game, queue, players: playersOf(body, rows) }
      } catch (error) {
        failed(error)
        return null
      }
    },

    async others(id, accountIds, most, failed) {
      const mine = db
        .select({ matchId: matchPlayer.matchId, championId: matchPlayer.championId, role: matchPlayer.role })
        .from(matchPlayer)
        .where(eq(matchPlayer.id, id))
        .get()
      if (!mine?.role) return []
      const found = db
        .select({ matchId: match.id, number: matchPlayer.number, seconds: match.seconds, body: matchRaw.body })
        .from(matchPlayer)
        .innerJoin(match, eq(match.id, matchPlayer.matchId))
        .innerJoin(matchRaw, eq(matchRaw.matchId, match.id))
        .where(
          and(
            ...[inArray(matchPlayer.accountId, accountIds), eq(matchPlayer.championId, mine.championId), eq(matchPlayer.role, mine.role)],
            ...[ne(match.id, mine.matchId), counted],
          ),
        )
        .orderBy(desc(match.startedAt))
        .limit(most)
        .all()
      const rows = db
        .select({ matchId: matchPlayer.matchId, ...columns })
        .from(matchPlayer)
        .where(inArray(matchPlayer.matchId, found.map(({ matchId }) => matchId)))
        .all()
      return found.flatMap(({ matchId, number, seconds, body }) => {
        try {
          return [{ number, game: { seconds, players: playersOf(body, rows.filter((row) => row.matchId === matchId)) } }]
        } catch (error) {
          failed(error)
          return []
        }
      })
    },
  }
}
