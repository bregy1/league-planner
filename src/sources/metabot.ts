import { ROLES, type Role } from '../core/match'
import { getText, SourceError, type Fetch, type Request } from './http'

export const METABOT_URL = 'https://metabot.gg'

/** The words of metabot.gg for the roles, in the order of ROLES. */
const LANES = ['Top', 'Jungle', 'Mid', 'Bot', 'Support']
/** What it calls patch 26.24 is 16.24 everywhere else: the year in place of the season. */
const YEARS = 10
const FIRST_YEAR_NAMED = 25
/** Further than this nobody is ahead on average. The page would mean something else then. */
const LIMITS = { gold: 6_000, cs: 120, xp: 8_000 }
const LABELS = { gold: 'Gold @15', cs: 'CS @15', xp: 'XP @15' } as const
/** Without it nobody knows whose lead it is. */
const WHOSE = /gold, CS and XP are the opponent(?:&#x27;|')s lead at 15:00/

/** How far the opponent is ahead at 15 minutes, on average. Null: too few games with a minute 15. */
export interface OpponentLead {
  /** As in Data Dragon, such as "TwistedFate". */
  key: string
  games: number
  gold: number | null
  cs: number | null
  xp: number | null
}

export interface LanePage {
  /** The only one that the site shows of a champion: the one it is played in most. */
  role: Role
  /** As the app calls it, such as "16.24". */
  patch: string
  /** Such as "Emerald+". */
  elo: string
  /** Its address, to link to it. */
  page: string
  records: OpponentLead[]
}

const pathOf = (key: string) => `/en/league/champion/${key}/counters`
/** Whether this is the address of such a page, and of nothing else. */
export const isLanePage = (address: string) => /^https:\/\/metabot\.gg\/en\/league\/champion\/\w+\/counters$/.test(address)

export function createMetabot(fetch: Fetch, program: string, baseUrl = METABOT_URL) {
  return {
    /** spec: ADR-0011, ADR-0003 — the normal page with the lane opponents of a champion. */
    async lanes(key: string, { signal }: Request = {}): Promise<LanePage> {
      const { body } = await getText(fetch, `${baseUrl}${pathOf(key)}`, {
        headers: { 'user-agent': program },
        // Another address means that this champion is not to be found here.
        moved: 'notFound',
        ...(signal && { signal }),
      })
      return readLanes(body, key)
    },
  }
}

/** "+1,256", "−5.9" or "0". Undefined: something else. */
function numberIn(text: string | undefined): number | undefined {
  if (text === undefined || !/^[+−-]?\d{1,3}(,?\d{3})*(\.\d+)?$/.test(text)) return undefined
  // 0 - 0 is 0, but -0 would be another number.
  const size = Number(text.replace(/[+−,-]/g, ''))
  return /^[−-]/.test(text) ? 0 - size : size
}

/**
 * Every part of the page has to be as it was when it was checked against real matches (ADR-0011). Anything else is no
 * answer, so that a changed page never becomes a wrong number. spec: CNTR-019.S5
 */
export function readLanes(html: string, key: string): LanePage {
  const wrong = () => new SourceError('unexpected')
  const text = html.replace(/<script\b[\s\S]*?<\/script>/g, '')
  const fact = (name: string) => new RegExp(`<dt\\b[^>]*>${name}</dt><dd\\b[^>]*>([^<]*)</dd>`).exec(text)?.[1]
  const page = `${METABOT_URL}${pathOf(key)}`
  const role = ROLES[LANES.indexOf(fact('Lane') ?? '')]
  const [, year, number] = /^(\d{1,2})\.(\d{1,2})$/.exec(fact('Patch') ?? '') ?? []
  const elo = fact('Tier') ?? ''
  const [, tier, opponents, all] = />([^<>·]+) · ([\d,]+) lane opponents? · ([\d,]+) games?</.exec(text) ?? []
  if (!text.includes(`<link rel="canonical" href="${page}"`) || !WHOSE.test(text) || !role || !year || !/^[A-Z][\w +]{1,30}$/.test(elo) || tier !== elo) throw wrong()

  const found = new Map<string, OpponentLead>()
  for (const [row] of text.matchAll(/<tr\b[\s\S]*?<\/tr>/g)) {
    const cells = new Map([...row.matchAll(/<td\b[^>]*\bdata-label="([^"]*)"[^>]*>([\s\S]*?)<\/td>/g)].map(([, label, cell]) => [label!, cell!.replace(/<[^>]*>/g, '').trim()]))
    // A table of another kind.
    if (!cells.has(LABELS.cs)) continue
    const [, whose, opponent] = /href="\/en\/league\/champion\/(\w+)\/matchups\/(\w+)"/.exec(row) ?? []
    const lead = (measure: keyof typeof LABELS) => {
      const cell = cells.get(LABELS[measure])
      if (cell === '—') return null
      const value = numberIn(cell)
      if (value === undefined || Math.abs(value) > LIMITS[measure]) throw wrong()
      return value
    }
    const games = numberIn(cells.get('Games'))
    if (whose !== key || !opponent || opponent === key || !games || games < 0 || !Number.isInteger(games)) throw wrong()
    const record = { key: opponent, games, gold: lead('gold'), cs: lead('cs'), xp: lead('xp') }
    // The page has several tables, and some opponents are in two of them.
    const before = found.get(opponent)
    if (before && JSON.stringify(before) !== JSON.stringify(record)) throw wrong()
    found.set(opponent, record)
  }
  const records = [...found.values()]
  // The page says itself how many there are, so a table that is missing or read by half is noticed.
  if (records.length === 0 || records.length !== numberIn(opponents) || records.reduce((sum, { games }) => sum + games, 0) !== numberIn(all)) throw wrong()
  const season = Number(year) >= FIRST_YEAR_NAMED ? Number(year) - YEARS : Number(year)
  return { role, patch: `${season}.${Number(number)}`, elo, page, records }
}

export type Metabot = ReturnType<typeof createMetabot>
