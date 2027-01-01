// Who has a code, and for whom the one of this app was made. spec: TEAM-001.S1, TEAM-003, TEAM-012.S4
import { z } from 'zod'
import { REGION_IDS } from '../../core/regions'
import { CODE_NAME_LENGTH, type CodePerson } from '../../core/sharing'
import type { Sql } from './sql'

/** Nobody has more, and anybody can make a database of their own that says so. */
const ACCOUNTS = 30

/** In milliseconds, as everywhere in the app. */
const time = (column: string) => `(extract(epoch from ${column}) * 1000)::float8`

const whole = z.number().transform(Math.round)
const account = z.object({ region: z.enum(REGION_IDS), name: z.string().min(1).max(32), tag: z.string().min(1).max(16) })
const called = z.string().min(1).max(CODE_NAME_LENGTH)
const me = z.object({ name: called, player: z.string().max(64).nullable(), accounts: z.array(z.unknown()) })
const person = z.object({ login: z.string(), name: called, player: z.string().nullable(), lastAt: whole.nullable(), blockedSince: whole.nullable() })

export type CodeAccount = z.infer<typeof account>
export interface Me {
  name: string
  player: string | null
  accounts: CodeAccount[]
}

/** What is not in the expected form is left out. spec: TEAM-013.S4 */
function valid<T>(form: z.ZodType<T>, values: unknown[]): T[] {
  return values.flatMap((value) => {
    const { success, data } = form.safeParse(value)
    return success ? [data] : []
  })
}

/** Null when the login of this connection was not made for a code. */
export async function whoAmI(sql: Sql): Promise<Me | null> {
  // The accounts of the player as they are today, and until the own team is shared those of the day the code was made.
  const rows = await sql.query(
    `select m.name, m.player, coalesce(e.value -> 'accounts', m.accounts) as accounts from ltp.member m
     left join ltp.entry e on e.kind = 'player' and e.key = m.player and e.deleted_at is null and jsonb_typeof(e.value -> 'accounts') = 'array'
     where m.login = session_user limit 1`,
  )
  const [found] = valid(me, rows)
  return found ? { ...found, accounts: valid(account, found.accounts.slice(0, ACCOUNTS)) } : null
}

/** "I was here", with the version of this app. The time is the one of the database. */
export async function noteSeen(sql: Sql, app: string): Promise<void> {
  await sql.query('insert into ltp.seen (app) values ($1) on conflict (login) do update set app = excluded.app', [app])
}

export async function people(sql: Sql): Promise<CodePerson[]> {
  const rows = await sql.query(
    `select m.login, m.name, m.player, ${time('s.exchanged_at')} as "lastAt", ${time('m.blocked_since')} as "blockedSince"
     from ltp.member m left join ltp.seen s using (login) order by lower(m.name), m.created_at`,
  )
  return valid(person, rows)
}

/** Whether this login may make tables and logins. That of a friend may not. spec: TEAM-012.S7 */
export async function isOwner(sql: Sql): Promise<boolean> {
  const [row] = await sql.query<{ ok: boolean }>(
    `select rolcreaterole and has_database_privilege(current_database(), 'CREATE') as ok from pg_catalog.pg_roles where rolname = session_user`,
  )
  return row?.ok === true
}
