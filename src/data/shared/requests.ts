// "Please look at this account": left by an app without a Riot key, and answered by one that has one. Whoever works on one has it
// for ten minutes at a time, so no account is loaded by two apps. spec: TEAM-005, TEAM-006
import { z } from 'zod'
import { REGION_IDS } from '../../core/regions'
import type { RiotName } from './accounts'
import type { Sql } from './sql'

/** What is wanted of an account beside a new look. */
export interface Wanted {
  /** Its row there. */
  accountId: string
  /** Every match of the season, not only the newest. */
  whole: boolean
  /** And the course of each: it is the own account of somebody. */
  courses: boolean
}
export interface OpenRequest extends Wanted, RiotName {
  /** This app left it. */
  mine: boolean
  /** How long ago it was left, in milliseconds. */
  age: number
  held: 'here' | 'elsewhere' | null
  /** Somebody has looked at the account before. */
  looked: boolean
  listedFrom: number | null
  /** Its matches there, and how many of them have no course. */
  matches: number
  courseless: number
}

/** So many of each person at a time, so that nobody fills the list for all. */
const MOST_OF_ONE = 500

const row = z.object({
  ...{ accountId: z.uuid(), region: z.enum(REGION_IDS), name: z.string().min(1), tag: z.string().min(1) },
  ...{ whole: z.boolean(), courses: z.boolean(), mine: z.boolean(), age: z.number(), ours: z.boolean().nullable() },
  ...{ looked: z.boolean(), listedFrom: z.number().nullable(), matches: z.number(), courseless: z.number() },
})
const list = (ids: string[]) => `{${ids.join()}}`

/** Those that nobody has answered, the oldest first. */
export async function openRequests(sql: Sql): Promise<OpenRequest[]> {
  const rows = await sql.query(
    `select r.account_id as "accountId", a.region, a.name, a.tag, r.whole, r.courses, r.asked_by = session_user as mine,
       (extract(epoch from now() - r.asked_at) * 1000)::float8 as age,
       case when r.taken_until > now() then r.taken_by = session_user end as ours,
       a.looked_at is not null as looked, (extract(epoch from a.listed_from) * 1000)::float8 as "listedFrom", m.matches, m.courseless
     from (select *, row_number() over (partition by asked_by order by asked_at, account_id) as place from ltp.request where done_at is null) r
     join ltp.account a on a.id = r.account_id cross join lateral (
       select count(*)::float8 as matches,
         count(*) filter (where not exists (select 1 from ltp.match_part p where p.match_id = s.match_id and p.part = 'course'))::float8 as courseless
       from ltp.match_account s where s.account_id = r.account_id) m
     where r.place <= ${MOST_OF_ONE} order by r.asked_at, r.account_id`,
  )
  return rows.flatMap((each) => {
    const read = row.safeParse(each)
    if (!read.success) return []
    const { ours, age, ...request } = read.data
    return [{ ...request, age: Math.max(0, age), held: ours === null ? null : ours ? ('here' as const) : ('elsewhere' as const) }]
  })
}

/** One for each account, whoever asks. An open one stays, and only ever wants more. spec: TEAM-005.S3 */
export async function leaveRequests(sql: Sql, wanted: Wanted[]): Promise<void> {
  await sql.query(
    `insert into ltp.request (account_id, whole, courses)
     select a.id, x.whole, x.courses from jsonb_to_recordset($1::text::jsonb) as x ("accountId" text, whole boolean, courses boolean)
       join ltp.account a on a.id = x."accountId"::uuid
     on conflict (account_id) do update set asked_at = now(), whole = excluded.whole, courses = excluded.courses`,
    [JSON.stringify(wanted)],
  )
}

/** Takes these for ten minutes, or for ten more. Returns who has each now. */
export async function holdRequests(sql: Sql, accountIds: string[]): Promise<{ accountId: string; ours: boolean; left: number }[]> {
  return sql.query(
    `update ltp.request set taken_until = now() where account_id = any($1::text::uuid[]) and done_at is null
     returning account_id as "accountId", taken_by = session_user as ours, (extract(epoch from taken_until - now()) * 1000)::float8 as left`,
    [list(accountIds)],
  )
}

/** For the next app that can load them. spec: TEAM-006.S5 */
export async function giveBackRequests(sql: Sql, accountIds: string[]): Promise<void> {
  await sql.query('update ltp.request set taken_until = null where account_id = any($1::text::uuid[]) and taken_by = session_user and done_at is null', [
    list(accountIds),
  ])
}

/** Takes back what this app asked for and nobody here needs any more, unless somebody is at it. */
export async function withdrawRequests(sql: Sql, accountIds: string[]): Promise<void> {
  await sql.query(
    'update ltp.request set taken_until = now(), done_at = now() where account_id = any($1::text::uuid[]) and asked_by = session_user and done_at is null',
    [list(accountIds)],
  )
}

/**
 * Closes those that were answered: by a look from after the request, whoever had it. With all courses only whoever loads them
 * knows that they are there, `finished`. Not those that another app has. Returns the closed ones.
 */
export async function closeAnswered(sql: Sql, seasonFrom: number, finished: string[]): Promise<string[]> {
  const rows = await sql.query<{ accountId: string; done: boolean }>(
    `update ltp.request r set taken_until = now(), done_at = now() from ltp.account a
     where a.id = r.account_id and r.done_at is null and a.looked_at >= r.asked_at
       and (a.not_found or ((not r.whole or a.listed_from <= to_timestamp($1::float8 / 1000)) and (not r.courses or r.account_id = any($2::text::uuid[]))))
     returning r.account_id as "accountId", r.done_at is not null as done`,
    [seasonFrom, list(finished)],
  )
  return rows.flatMap(({ accountId, done }) => (done ? [accountId] : []))
}
