// Which stored games count. spec: STAT-002
import { and, eq, inArray, isNull, not, notInArray, or } from 'drizzle-orm'
import { gunzipSync } from 'node:zlib'
import { CLASH_QUEUES, COUNTED_QUEUES, UNLISTED_QUEUES } from '../core/match'
import { match } from './schema'

const RANKED = Object.keys(COUNTED_QUEUES).map(Number)

/** Finished games of a ranked queue, and those with a tournament code. */
export const counted = and(
  or(inArray(match.queueId, RANKED), and(eq(match.tournament, true), notInArray(match.queueId, CLASH_QUEUES))),
  eq(match.outcome, 'finished'),
)

/**
 * Only stored because the player asked for normals: neither ranked nor with a tournament code, and so on none of the lists of
 * Riot that the app goes through by itself. No number knows of them. spec: STAT-034.S2
 */
export const aside = and(notInArray(match.queueId, RANKED), or(isNull(match.tournament), eq(match.tournament, false)))!
/** Every other one, whether it counts or not, such as a remake. */
export const notAside = not(aside)
/** Those of them that the match history lists. spec: STAT-034 */
export const listedAside = and(aside, notInArray(match.queueId, UNLISTED_QUEUES), eq(match.outcome, 'finished'))
export const isAside = ({ queueId, tournament }: { queueId: number; tournament: boolean | null }) => !RANKED.includes(queueId) && !tournament

/** For the migration that began to count tournament games. An answer that cannot be read says nothing. */
export function hasTournamentCode(body: unknown): number {
  try {
    return Number(Boolean(JSON.parse(gunzipSync(body as Buffer).toString('utf8')).info.tournamentCode))
  } catch {
    return 0
  }
}
