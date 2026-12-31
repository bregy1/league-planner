// Which stored games count. spec: STAT-002
import { and, eq, inArray, notInArray, or } from 'drizzle-orm'
import { gunzipSync } from 'node:zlib'
import { CLASH_QUEUES, COUNTED_QUEUES } from '../core/match'
import { match } from './schema'

const RANKED = Object.keys(COUNTED_QUEUES).map(Number)

/** Finished games of a ranked queue, and those with a tournament code. */
export const counted = and(
  or(inArray(match.queueId, RANKED), and(eq(match.tournament, true), notInArray(match.queueId, CLASH_QUEUES))),
  eq(match.outcome, 'finished'),
)

/** For the migration that began to count tournament games. An answer that cannot be read says nothing. */
export function hasTournamentCode(body: unknown): number {
  try {
    return Number(Boolean(JSON.parse(gunzipSync(body as Buffer).toString('utf8')).info.tournamentCode))
  } catch {
    return 0
  }
}
