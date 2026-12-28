import { z } from 'zod'
import { ROLES, type Role } from '../core/match'
import { getText, parseJson, SourceError, type Fetch, type Request } from './http'

export const LOLALYTICS_URL = 'https://lolalytics.com'

/** The words of Lolalytics for the roles, in the order of ROLES. */
const LANES = ['top', 'jungle', 'middle', 'bottom', 'support'] as const
const SCRIPT = '<script type="qwik/json">'
const COLUMNS = ['id', 'wr', 'd1', 'd2', 'pr', 'n']

const page = z.object({ objs: z.array(z.unknown()) })
/** Opponent, win rate, two differences, share, games. */
const row = z.tuple([z.number().int().positive(), z.number(), z.number(), z.number().min(-60).max(60), z.number(), z.number().int().positive()])

export interface EdgeRecord {
  opponentId: number
  /** spec: DRAFT-012 — equal to the role of the champion for the lane opponent. */
  opponentRole: Role
  games: number
  /** Points above or below what the general strength of both champions suggests. */
  edge: number
}

/** The name in the address: "jarvaniv", and "wukong" where Riot says MonkeyKing. */
export const lolalyticsName = (key: string) => (key === 'MonkeyKing' ? 'wukong' : key.toLowerCase())

export function createLolalytics(fetch: Fetch, program: string, baseUrl = LOLALYTICS_URL) {
  return {
    /** spec: ADR-0003 — the normal page of a champion, which holds its numbers. */
    async matchups(champion: { id: number; key: string }, role: Role, { signal }: Request = {}) {
      const lane = LANES[ROLES.indexOf(role)]!
      const address = `${baseUrl}/lol/${lolalyticsName(champion.key)}/build/?lane=${lane}`
      const { body } = await getText(fetch, address, {
        headers: { 'user-agent': program },
        // Another address means that this champion is not to be found here.
        moved: 'notFound',
        ...(signal && { signal }),
      })
      return readPage(body, champion.id, lane)
    },
  }
}

export type Impossible = Pick<EdgeRecord, 'opponentId' | 'opponentRole'>

/** The page holds a flat list of values. A text in it is the position of another value, in base 36. */
export function readPage(html: string, championId: number, lane: string): { patch: string; records: EdgeRecord[]; impossible: Impossible[] } {
  const start = html.indexOf(SCRIPT)
  const end = html.indexOf('</script>', start)
  if (start < 0 || end < 0) throw new SourceError('unexpected')
  const answer = page.safeParse(parseJson(html.slice(start + SCRIPT.length, end)))
  if (!answer.success) throw new SourceError('unexpected')
  const { objs } = answer.data
  const at = (value: unknown): unknown => (typeof value === 'string' ? objs[parseInt(value, 36)] : value)
  const list = (value: unknown): unknown[] => (Array.isArray(value) ? value.map(at) : [])
  const field = (value: unknown, name: string): unknown =>
    typeof value === 'object' && value !== null && Object.hasOwn(value, name) ? at((value as Record<string, unknown>)[name]) : undefined

  const numbers = objs.find((value) => field(value, 'enemy') !== undefined && field(value, 'enemy_h') !== undefined)
  const header = field(numbers, 'header')
  const patch = field(header, 'patch')
  const expected =
    field(header, 'cid') === championId &&
    field(header, 'lane') === lane &&
    typeof patch === 'string' &&
    /^\d+\.\d+$/.test(patch) &&
    list(field(numbers, 'enemy_h')).join() === COLUMNS.join()
  if (!expected) throw new SourceError('unexpected')
  const records: EdgeRecord[] = []
  const impossible: Impossible[] = []
  // spec: DRAFT-012 — the same page holds the enemies of all five roles.
  for (const [index, enemyLane] of LANES.entries()) {
    const opponentRole = ROLES[index]!
    for (const value of list(field(field(numbers, 'enemy'), enemyLane))) {
      const values = list(value)
      const read = row.safeParse(values)
      if (read.success) {
        const [opponentId, , , edge, , games] = read.data
        records.push({ opponentId, opponentRole, games, edge })
        // spec: CNTR-012.S4
      } else if (typeof values[0] === 'number') impossible.push({ opponentId: values[0], opponentRole })
    }
  }
  // Without the lane the page is not the one that was asked for.
  if (!records.some(({ opponentRole }) => opponentRole === ROLES[LANES.indexOf(lane as (typeof LANES)[number])])) {
    throw new SourceError('unexpected')
  }
  return { patch, records, impossible }
}

export type Lolalytics = ReturnType<typeof createLolalytics>
