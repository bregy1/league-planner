// Who writes a match at the moment, and up to where everything can be seen. How it works: spec/tech/sharing.md, "Who writes a match".
// spec: TEAM-008, TEAM-011
import { z } from 'zod'
import type { Sql } from './sql'

/** Whoever was not heard of for so long does not write any more, by the clock of the database. spec: TEAM-008.S3, A-374 */
const FRESH = `w.held_at > now() - interval '60 seconds'`

/** The name of somebody else who writes this match, as a part of a statement. */
export const otherWriter = (match: string) =>
  `(select m.name from ltp.writer w join ltp.member m on m.login = w.held_by where w.match_id = ${match} and w.held_by <> session_user and ${FRESH})`

export interface Writer {
  match: string
  /** For whom their code was made. */
  by: string
  /** With the code of this app. */
  mine: boolean
}
const writer = z.object({ match: z.string(), by: z.string(), mine: z.boolean() })
const writers = (found: unknown): Writer[] =>
  (Array.isArray(found) ? found : []).flatMap((each) => {
    const { success, data } = writer.safeParse(each)
    return success ? [data] : []
  })

/** `place`: everything before this transaction is finished and can be seen. */
export async function lookAround(sql: Sql): Promise<{ place: string; writers: Writer[] }> {
  const [found] = await sql.query<{ place: string; writers: unknown }>(
    `select pg_snapshot_xmin(pg_current_snapshot())::text as place,
     (select json_agg(json_build_object('match', w.match_id, 'by', m.name, 'mine', w.held_by = session_user))
      from ltp.writer w join ltp.member m on m.login = w.held_by where ${FRESH}) as writers`,
  )
  return { place: found!.place, writers: writers(found!.writers) }
}

/**
 * `take`: to write this match when nobody else does. `over`: also when somebody else does. `keep`: still there. `leave`: no longer.
 * The database decides, and says who writes it now. Null: nobody.
 */
export type Wish = 'take' | 'over' | 'keep' | 'leave'
export async function askToWrite(sql: Sql, match: string, wish: Wish): Promise<Writer | null> {
  const rows = await sql.query(
    `insert into ltp.writer as w (match_id, wish) values ($1, $2) on conflict (match_id) do update set wish = excluded.wish
     returning w.match_id as match, (select m.name from ltp.member m where m.login = w.held_by and ${FRESH}) as by, w.held_by = session_user as mine`,
    [match, wish],
  )
  return writers(rows)[0] ?? null
}
