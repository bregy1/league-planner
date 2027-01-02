// The form of a match in the shared database: Riot's answer with only what the app reads of it, and without anybody's name.
// So the app that takes it works everything out with the same code as the one that loaded it. spec: TEAM-004.S5, TEAM-004.S7
import { gunzipSync, gzipSync } from 'node:zlib'
import { z } from 'zod'
import { DRAKES, LANES_OF_TOWERS, OBJECTIVES as TAKEN, seasonAt, type Course, type Kill, type Match } from '../../core/match'
import { readMatch } from '../../sources/riot'

/** Goes up when the form changes. A part of a form that an app does not know counts as missing. */
export const FORM = 1
/** What a part may be when it is unpacked. A course of a very long match has about a fifth of it. */
const LARGEST = 2_000_000

const INFO = ['queueId', 'gameStartTimestamp', 'gameEndTimestamp', 'gameDuration', 'gameVersion', 'endOfGameResult']
const PLAYER = [
  ...['participantId', 'teamId', 'teamPosition', 'championId', 'championName', 'win', 'kills', 'deaths', 'assists', 'placement'],
  ...['totalMinionsKilled', 'neutralMinionsKilled', 'visionScore', 'gameEndedInEarlySurrender'],
  // For the damage and the reality check.
  ...['physicalDamageDealtToChampions', 'magicDamageDealtToChampions', 'trueDamageDealtToChampions', 'totalDamageDealtToChampions'],
  ...['gameEndedInSurrender', 'totalTimeSpentDead', 'doubleKills', 'tripleKills', 'quadraKills', 'pentaKills', 'turretKills'],
  ...['goldEarned', 'wardsPlaced', 'visionWardsBoughtInGame', 'objectivesStolen', 'enemyMissingPings'],
  // For one game in detail. spec: GAME-003
  ...['damageDealtToTurrets', 'damageDealtToObjectives', 'totalDamageTaken', 'damageSelfMitigated', 'timeCCingOthers', 'wardsKilled'],
  ...['totalHealsOnTeammates', 'totalDamageShieldedOnTeammates'],
]
/** For the comparison with the lane opponent, and for one game in detail. */
const CHALLENGES = [
  ...['laningPhaseGoldExpAdvantage', 'takedownsFirstXMinutes', 'laneMinionsFirst10Minutes', 'jungleCsBefore10Minutes'],
  ...['soloKills', 'controlWardsPlaced', 'wardTakedowns', 'killParticipation', 'maxCsAdvantageOnLaneOpponent'],
  ...['dragonTakedowns', 'baronTakedowns', 'voidMonsterKill'],
  // For the tournament stats. Without `dragonTakedowns` nobody knows whether it is missing or none. spec: SCOUT-060
  'soloTurretsLategame',
]
/** What a team took of each kind, and whether it was first. spec: STAT-047.S3, SCOUT-057 */
const OBJECTIVES = ['dragon', 'horde', 'riftHerald', 'tower', 'baron', 'champion']

const some = z.record(z.string(), z.unknown())
const list = z.array(some).max(50)
const answer = z.object({
  metadata: z.object({ matchId: z.string() }),
  info: some.and(z.object({ tournamentCode: z.unknown().optional(), participants: list, teams: list.optional().catch(undefined) })),
})
const objectives = z.record(z.string(), z.object({ kills: z.number().int().nonnegative(), first: z.boolean().optional() })).optional().catch(undefined)
const bans = z.array(z.object({ championId: z.number().int(), pickTurn: z.number().int() })).max(50).catch([])

/** Only numbers, yes or no, and short words such as a champion's name. */
const isPlain = (value: unknown) => typeof value === 'number' || typeof value === 'boolean' || (typeof value === 'string' && value.length <= 40)
const only = (names: string[], from: Record<string, unknown>) =>
  Object.fromEntries(names.flatMap((name) => (isPlain(from[name]) ? [[name, from[name]]] : [])))

/** Throws when it is no match. What is reduced already stays as it is. */
export function reduced(raw: string): string {
  const { metadata, info } = answer.parse(JSON.parse(raw))
  return JSON.stringify({
    metadata: { matchId: metadata.matchId },
    info: {
      ...only(INFO, info),
      // The code itself is a secret between the players of a tournament.
      ...(info.tournamentCode ? { tournamentCode: 'yes' } : {}),
      teams: info.teams?.map((team) => {
        const taken = objectives.parse(team.objectives)
        return {
          ...{ ...only(['teamId'], team), bans: bans.parse(team.bans) },
          ...(taken && { objectives: Object.fromEntries(OBJECTIVES.flatMap((kind) => (taken[kind] ? [[kind, taken[kind]]] : []))) }),
        }
      }),
      participants: info.participants.map((player) => {
        const challenges = some.safeParse(player.challenges)
        return { puuid: '', ...only(PLAYER, player), ...(challenges.success && { challenges: only(CHALLENGES, challenges.data) }) }
      }),
    },
  })
}

export const pack = (text: string): string => gzipSync(text).toString('base64')
const unpack = (body: string): string => gunzipSync(Buffer.from(body, 'base64'), { maxOutputLength: LARGEST }).toString('utf8')

/** Longer than any match. */
const DAY = 24 * 60 * 60 * 1000
const place = z.number().min(-100_000).max(100_000)
const minutes = z.array(z.number().nonnegative()).max(300)
const number = z.number().int().min(1).max(32)
const kills: z.ZodType<Kill[]> = z.array(
  z.object({ at: z.number().min(0).max(DAY), x: place, y: place, killer: number.nullable(), victim: number, helpers: z.array(number).max(32) }),
).max(1_000)
const course: z.ZodType<Course> = z.object({
  times: minutes,
  players: z.array(z.object({ number, gold: minutes, cs: minutes, xp: minutes, level: minutes })).max(32),
  kills: kills.optional(),
  // spec: GAME-012. From an app that does not know it, or with something new in it, it counts as never read.
  taken: z.array(z.object({ at: z.number().min(0).max(DAY), what: z.enum(TAKEN), side: z.literal([100, 200]), kind: z.enum([...DRAKES, ...LANES_OF_TOWERS]).optional() })).max(300).nullable().optional().catch(undefined),
})

/**
 * What Riot would never say: two in one place, a start that is still to come, or a patch of no season. The newest match decides
 * which season it is, and a date beyond the calendar cannot be shown.
 */
function isPossible({ players, startedAt, patch }: Match, now: number): boolean {
  const season = /^(\d{1,2})\.\d{1,2}$/.exec(patch)?.[1]
  return new Set(players.map(({ number }) => number)).size === players.length && startedAt <= now + DAY && season !== undefined && Number(season) <= seasonAt(now + DAY)
}

/** What a part says. Each throws when it is not of the form, and then the part counts as missing. spec: TEAM-013.S4 */
export const READ = {
  match(body: string, now: number): { match: Match; raw: string } {
    const raw = reduced(unpack(body))
    const match = readMatch(raw)
    if (!isPossible(match, now)) throw new Error('No match')
    return { raw, match }
  },
  course: (body: string): Course => course.parse(JSON.parse(unpack(body))),
  kills: (body: string): Kill[] => kills.parse(JSON.parse(unpack(body))),
}
