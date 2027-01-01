// The matches in the shared database: giving them, and what is new there. spec: TEAM-004
import { z } from 'zod'
import type { SharedPartName } from '../schema'
import type { SharedDb, Sql } from './sql'

const PARTS = ['match', 'course', 'kills'] as const satisfies readonly SharedPartName[]
/** So many rows at once. */
const PAGE = 5_000
/** The database takes no larger part. */
export const LARGEST_PART = 65_536
/** A part that cannot be read in so many copies is given up. */
const COPIES = 5

export interface SharedPart {
  matchId: string
  part: SharedPartName
  copy: number
  form: number
  /** Compressed, in base64: the only way that every driver carries bytes the same. */
  body: string
}
/** One of the ten players of a match is an account that somebody of us knows. */
export interface SharedSeat {
  matchId: string
  /** The ID of the account there. */
  accountId: string
  player: number
}

const seat = z.object({ matchId: z.string().max(32), accountId: z.uuid(), player: z.number().int().min(1).max(32) })
const part = z.object({ matchId: z.string().max(32), part: z.enum(PARTS), copy: z.number().int(), form: z.number().int(), body: z.string() })

/** Everything before it is finished and can be seen, also what a slow app is still writing now. See "The exchange" in the spec. */
export async function placeNow(sql: Sql): Promise<string> {
  const [row] = await sql.query<{ place: string }>('select pg_snapshot_xmin(pg_current_snapshot())::text as place')
  return z.string().regex(/^\d{1,20}$/).parse(row!.place)
}

/** Page by page, each after the last row of the one before. */
async function all<Row>(page: (last: Row | undefined) => Promise<Row[]>): Promise<Row[]> {
  const rows: Row[] = []
  for (;;) {
    const next = await page(rows.at(-1))
    rows.push(...next)
    if (next.length < PAGE) return rows
  }
}

/** In which matches these accounts were, of what was added from `place` on. */
export const seatsSince = (sql: Sql, accountIds: string[], place: string): Promise<SharedSeat[]> =>
  all(async (last) => {
    const rows = await sql.query(
      `select match_id as "matchId", account_id as "accountId", player from ltp.match_account
       where account_id = any($1::text::uuid[]) and changed >= $2::text::xid8 and (match_id, account_id::text) > ($3, $4)
       order by match_id, account_id::text limit ${PAGE}`,
      [`{${accountIds.join()}}`, place, last?.matchId ?? '', last?.accountId ?? ''],
    )
    return z.array(seat).parse(rows)
  })

/** The matches of these accounts of which a part was added from `place` on. */
export const partsSince = (sql: Sql, accountIds: string[], place: string): Promise<string[]> =>
  all(async (last) => {
    const rows = await sql.query<{ id: string }>(
      `select distinct p.match_id as id from ltp.match_part p
       where p.changed >= $2::text::xid8 and p.match_id > $3
         and exists (select from ltp.match_account a where a.match_id = p.match_id and a.account_id = any($1::text::uuid[]))
       order by p.match_id limit ${PAGE}`,
      [`{${accountIds.join()}}`, place, last ?? ''],
    )
    return rows.map(({ id }) => id)
  })

/** Which parts of these matches are there, in whatever copy. */
export async function partsThere(sql: Sql, matchIds: string[]): Promise<Pick<SharedPart, 'matchId' | 'part'>[]> {
  const rows = await sql.query(
    `select distinct match_id as "matchId", part from ltp.match_part
     where match_id in (select value from jsonb_array_elements_text($1::text::jsonb)) and copy <= ${COPIES}`,
    [JSON.stringify(matchIds)],
  )
  return z.array(part.pick({ matchId: true, part: true })).parse(rows)
}

/** The lowest copy first: that is the one which counts when it can be read. */
export async function partsOf(sql: Sql, wanted: Pick<SharedPart, 'matchId' | 'part'>[]): Promise<SharedPart[]> {
  const rows = await sql.query(
    `select match_id as "matchId", part, copy, form, encode(body, 'base64') as body
     from ltp.match_part join jsonb_to_recordset($1::text::jsonb) as w ("matchId" text, name text) on match_id = w."matchId" and part = w.name
     where copy <= ${COPIES} order by match_id, part, copy`,
    [JSON.stringify(wanted.map(({ matchId, part }) => ({ matchId, name: part })))],
  )
  return z.array(part).parse(rows)
}

/** Both or none of it, so that nobody sees who was in a match without the match. What is there already stays. spec: TEAM-004.S1 */
export async function giveMatches(db: SharedDb, parts: SharedPart[], seats: SharedSeat[]): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.query(`set local lock_timeout = '5s'`)
    await tx.query(
      `insert into ltp.match_part (match_id, part, copy, form, body)
       select "matchId", part, copy, form, decode(body, 'base64')
       from jsonb_to_recordset($1::text::jsonb) as x ("matchId" text, part text, copy integer, form integer, body text)
       on conflict do nothing`,
      [JSON.stringify(parts)],
    )
    await tx.query(
      `insert into ltp.match_account (match_id, account_id, player)
       select "matchId", "accountId", player from jsonb_to_recordset($1::text::jsonb) as x ("matchId" text, "accountId" uuid, player smallint)
       on conflict do nothing`,
      [JSON.stringify(seats)],
    )
  })
}
