// What the leagues say about our matches and teams, as it is stored and given to the others, and what belongs to this PC alone.
// spec: IMP-001 to IMP-010
import { eq } from 'drizzle-orm'
import type { drizzle } from 'drizzle-orm/better-sqlite3'
import { z } from 'zod'
import { FIXTURE_LEAGUES } from '../core/fixture'
import type { FixturePage, TeamPages } from '../core/leagueMatch'
import { setting, sharedEntry } from './schema'

type Db = ReturnType<typeof drizzle>
type Writer = Pick<Db, 'select' | 'insert'>

const moment = z.number().int().min(0).max(8_640_000_000_000_000)
const five = z.array(z.string().min(1).max(64)).max(10)
/** With the league in front. Also the ID of a match that was made from its page. */
const pageId = z.string().regex(new RegExp(`^(${FIXTURE_LEAGUES.join('|')})-[\\w-]{1,80}$`))

export const pageForm: z.ZodType<FixturePage> = z.object({
  ...{ id: pageId.nullable(), startsAt: moment.nullable(), bestOf: z.number().int().min(1).max(9).nullable() },
  ...{ us: five.optional(), them: five.optional() },
  kept: z.object({ startsAt: moment.optional(), us: five.optional(), them: five.optional() }).optional(),
  ...{ movedFrom: moment.optional(), found: z.boolean().optional() },
})
export const teamPagesForm = z.object({
  alpine: z.string().regex(/^[\w-]{1,80}$/).optional(),
  prime: z.string().regex(/^\d{1,12}$/).optional(),
})
export const startsAtForm = moment

/** Null when there is none, or when it cannot be read. */
function parsed<T>(form: z.ZodType<T>, text: string | null | undefined): T | null {
  if (!text) return null
  try {
    return form.safeParse(JSON.parse(text)).data ?? null
  } catch {
    return null
  }
}
export const readPage = (text: string | null) => parsed(pageForm, text)
export const readTeamPages = (text: string | null): TeamPages | null => parsed(teamPagesForm, text)

// ---- what belongs to this PC

/** When somebody of us looked at the Alpine League, by the clock of their PC. `off`: it refused, whatever the link is. `missing`: it does not know this team. The others get it too. spec: IMP-009.S1, IMP-009.S3 */
export interface LeagueLook {
  off: boolean
  missing?: boolean
  at: number
  /** Whose page it was. With another link it counts no more. */
  team?: string
}
const lookForm: z.ZodType<LeagueLook> = z.object({ off: z.boolean(), missing: z.boolean().optional(), at: moment, team: teamPagesForm.shape.alpine })

const ids = z.array(z.string())
/** The oldest ones of a list go at some point. */
const MOST = 500

function read<T>(tx: Pick<Db, 'select'>, id: string, form: z.ZodType<T>): T | null {
  return parsed(form, tx.select({ value: setting.value }).from(setting).where(eq(setting.id, id)).get()?.value)
}
function save(tx: Writer, id: string, value: unknown, at: number): void {
  const set = { value: JSON.stringify(value), updatedAt: at }
  tx.insert(setting).values({ id, ...set }).onConflictDoUpdate({ target: setting.id, set }).run()
}
function addTo(tx: Writer, id: string, value: string, at: number): void {
  const before = read(tx, id, ids) ?? []
  if (!before.includes(value)) save(tx, id, [...before, value].slice(-MOST), at)
}

export const readLook = (tx: Pick<Db, 'select'>) => read(tx, 'alpineLook', lookForm)
export const saveLook = (tx: Writer, look: LeagueLook) => save(tx, 'alpineLook', look, look.at)
/** A match of a league that was deleted does not come back by itself. spec: IMP-008.S5 */
export const noteGone = (tx: Writer, page: string, at: number) => addTo(tx, 'goneMatches', page, at)

export interface LeagueStore {
  look(): Promise<LeagueLook | null>
  saveLook(look: LeagueLook): Promise<void>
  /** What the league calls those that were deleted, here or by one of the others. */
  gone(): Promise<Set<string>>
  /** The matches that were opened on this PC. spec: IMP-008.S10 */
  opened(): Promise<Set<string>>
  noteOpened(fixtureId: string, at: number): Promise<void>
}

export function createLeagueStore(db: Db, write: (change: () => void) => void): LeagueStore {
  return {
    async look() {
      return readLook(db)
    },
    async saveLook(look) {
      write(() => saveLook(db, look))
    },
    async gone() {
      const shared = db.select({ key: sharedEntry.key, value: sharedEntry.value, deleted: sharedEntry.deleted }).from(sharedEntry).where(eq(sharedEntry.kind, 'match')).all()
      const deleted = shared.filter((each) => each.deleted).flatMap(({ key, value }) => [key, (value as { page?: FixturePage } | null)?.page?.id ?? key])
      return new Set([...(read(db, 'goneMatches', ids) ?? []), ...deleted])
    },
    async opened() {
      return new Set(read(db, 'openedMatches', ids) ?? [])
    },
    async noteOpened(fixtureId, at) {
      write(() => addTo(db, 'openedMatches', fixtureId, at))
    },
  }
}
