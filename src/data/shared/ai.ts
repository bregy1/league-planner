// The prompts for the own AI and the ratings of its answers, as they go to the shared database and come from there.
// spec: ASK-016.S6, ASK-017.S2, TEAM-013.S4, TEAM-013.S5
import { z } from 'zod'
import { FEEDBACK_LIMITS } from '../../core/feedback'
import { PROMPT_KINDS, PROMPT_LENGTH, PROMPT_VERSION, type PromptKind, type PromptVersion } from '../../core/prompts'
import type { SharedDb, Sql } from './sql'

const kind = z.enum(PROMPT_KINDS)
const prompt = z.object({ kind, version: z.number().int().min(1), text: z.string().trim().min(1).max(PROMPT_LENGTH) })
export type SharedPrompt = z.infer<typeof prompt>

const words = z.string().max(FEEDBACK_LIMITS.text)
const rating = z.object({
  ...{ id: z.uuid(), kind, version: z.custom<PromptVersion>((value) => typeof value === 'string' && PROMPT_VERSION.test(value)) },
  ...{ rating: z.enum(['good', 'bad', 'none']), missing: words, wanted: words },
  ...{ model: z.string().max(200).nullable(), language: z.enum(['en', 'de']), app: z.string().max(32) },
  lookUps: z.array(z.string().regex(/^[a-z]{1,30}$/i)).max(FEEDBACK_LIMITS.lookUps),
})
/** `none`: it was taken back. */
export type SharedRating = z.infer<typeof rating>
const given = rating.extend({ by: z.string().min(1).max(40), age: z.number().nonnegative().transform(Math.round) })
/** `by`: whose code it was. `age`: how long ago, in milliseconds. */
export type GivenRating = z.infer<typeof given>

/** What is not in the expected form is left out. spec: TEAM-013.S4 */
const valid = <T>(form: z.ZodType<T>, rows: unknown[]): T[] =>
  rows.flatMap((each) => {
    const { success, data } = form.safeParse(each)
    return success ? [data] : []
  })

/** The newest of each kind, when it came at this place or after it. */
export async function readPrompts(sql: Sql, place: string): Promise<SharedPrompt[]> {
  const rows = await sql.query(
    `select kind, version, text from (select distinct on (kind) kind, version, text, changed from ltp.prompt order by kind, version desc) newest
     where changed >= $1::text::xid8`,
    [place],
  )
  return valid(prompt, rows)
}

interface Position {
  changed: string
  id: string
}
/** The next ones that changed at this place or after it. `next`: where to go on, or null at the end. */
export async function readRatings(sql: Sql, from: string | Position, size: number): Promise<{ ratings: GivenRating[]; next: Position | null }> {
  const after = typeof from === 'string' ? { where: 'r.changed >= $2::text::xid8', params: [from] } : { where: '(r.changed, r.id) > ($2::text::xid8, $3::uuid)', params: [from.changed, from.id] }
  const rows = await sql.query<Position>(
    `select r.id, r.kind, r.version, r.rating, r.missing, r.wanted, r.model, r.language, r.app, r.look_ups as "lookUps", r.changed::text as changed,
       coalesce((select m.name from ltp.member m where m.login = r.written_by), '?') as by,
       greatest(0, extract(epoch from now() - r.written_at) * 1000)::float8 as age
     from ltp.rating r where ${after.where} order by r.changed, r.id limit $1`,
    [size, ...after.params],
  )
  const last = rows.at(-1)
  return { ratings: valid(given, rows), next: last && rows.length === size ? { changed: last.changed, id: last.id } : null }
}

/**
 * New ones, and those that changed. One that was sent with another code stays as it is there: this code may not change it, and
 * the answer "not allowed" would mean that it is blocked.
 */
export async function sendRatings(db: SharedDb, ratings: SharedRating[]): Promise<void> {
  const sent = [JSON.stringify(ratings)]
  await db.transaction(async (tx) => {
    await tx.query(
      `update ltp.rating r set rating = e ->> 'rating', missing = e ->> 'missing', wanted = e ->> 'wanted'
       from jsonb_array_elements($1::text::jsonb) e where r.id = (e ->> 'id')::uuid and r.written_by = session_user`,
      sent,
    )
    await tx.query(
      `insert into ltp.rating (id, kind, version, rating, missing, wanted, model, language, app, look_ups)
       select (e ->> 'id')::uuid, e ->> 'kind', e ->> 'version', e ->> 'rating', e ->> 'missing', e ->> 'wanted', e ->> 'model', e ->> 'language', e ->> 'app', e -> 'lookUps'
       from jsonb_array_elements($1::text::jsonb) e on conflict (id) do nothing`,
      sent,
    )
  })
}

/** Only with the login of the owner. `above`: the number of the one in the app. Returns its number. spec: SET-035.S5 */
export async function addPrompt(sql: Sql, kind: PromptKind, text: string, above: number): Promise<number> {
  const [row] = await sql.query(
    `insert into ltp.prompt (kind, version, text) select $1::text, greatest($3::integer, coalesce(max(version), 0)) + 1, $2::text from ltp.prompt where kind = $1::text returning version`,
    [kind, text, above],
  )
  return z.object({ version: z.number().int() }).parse(row).version
}
