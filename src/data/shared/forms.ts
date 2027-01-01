// The form of a match in the shared database: Riot's answer with only what the app reads of it, and without anybody's name.
// So the app that takes it works everything out with the same code as the one that loaded it. spec: TEAM-004.S5, TEAM-004.S7
import { gunzipSync, gzipSync } from 'node:zlib'
import { z } from 'zod'
import type { Course, Kill, Match } from '../../core/match'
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
]
/** For the comparison with the lane opponent. */
const CHALLENGES = [
  ...['laningPhaseGoldExpAdvantage', 'takedownsFirstXMinutes', 'laneMinionsFirst10Minutes', 'jungleCsBefore10Minutes'],
  ...['soloKills', 'controlWardsPlaced', 'wardTakedowns', 'killParticipation'],
]

const some = z.record(z.string(), z.unknown())
const list = z.array(some).max(50)
const answer = z.object({
  metadata: z.object({ matchId: z.string() }),
  info: some.and(z.object({ tournamentCode: z.unknown().optional(), participants: list, teams: list.optional().catch(undefined) })),
})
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
      teams: info.teams?.map((team) => ({ ...only(['teamId'], team), bans: bans.parse(team.bans) })),
      participants: info.participants.map((player) => {
        const challenges = some.safeParse(player.challenges)
        return { puuid: '', ...only(PLAYER, player), ...(challenges.success && { challenges: only(CHALLENGES, challenges.data) }) }
      }),
    },
  })
}

export const pack = (text: string): string => gzipSync(text).toString('base64')
const unpack = (body: string): string => gunzipSync(Buffer.from(body, 'base64'), { maxOutputLength: LARGEST }).toString('utf8')

const minutes = z.array(z.number().nonnegative()).max(300)
const number = z.number().int().min(1).max(32)
const kills: z.ZodType<Kill[]> = z.array(
  z.object({ at: z.number(), x: z.number(), y: z.number(), killer: number.nullable(), victim: number, helpers: z.array(number).max(32) }),
).max(1_000)
const course: z.ZodType<Course> = z.object({
  times: minutes,
  players: z.array(z.object({ number, gold: minutes, cs: minutes, xp: minutes, level: minutes })).max(32),
  kills: kills.optional(),
})

/** What a part says. Each throws when it is not of the form, and then the part counts as missing. spec: TEAM-013.S4 */
export const READ = {
  match(body: string): { match: Match; raw: string } {
    const raw = reduced(unpack(body))
    return { raw, match: readMatch(raw) }
  },
  course: (body: string): Course => course.parse(JSON.parse(unpack(body))),
  kills: (body: string): Kill[] => kills.parse(JSON.parse(unpack(body))),
}
