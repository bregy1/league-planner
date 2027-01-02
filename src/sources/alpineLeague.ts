// The public pages of the Alpine League: the one of our team, and those of its coming matches. spec: IMP-008, IMP-009, ADR-0016
import { textOf, withoutScripts, type PageMatch, type PageTeam } from '../core/leaguePage'
import { readRiotIds } from '../core/riotIds'
import type { Problem } from '../core/types'
import { getText, SourceError, type Fetch, type Request } from './http'
import type { Turn } from './limiter'

export const ALPINE_URL = 'https://www.alpineleague.gg'
/** Between two pages. spec: IMP-009.S2 */
export const ALPINE_PAUSE = 2_000

const MATCH = '/tournament/[\\w-]+/match/([0-9a-f-]{8,64})'

/** A match on the page of a team. */
export interface ListedMatch {
  /** The address of its page, without the site. */
  path: string
  id: string
  startsAt: number
}

export function createAlpineLeague(fetch: Fetch, program: string, turn: Turn, baseUrl = ALPINE_URL) {
  const page = (path: string, { signal }: Request, moved: Problem = 'notFound') =>
    turn(async () => {
      const request = { headers: { 'user-agent': program }, moved, ...(signal && { signal }) }
      return (await getText(fetch, `${baseUrl}${path}`, request)).body
    }, signal)

  return {
    /** Whether the site leaves this page to programs. Without a file of rules it does, but not when the rules stand somewhere else now. spec: IMP-009.S3 */
    async rules(request: Request = {}): Promise<(path: string) => boolean> {
      try {
        const rules = await page('/robots.txt', request, 'rejected')
        return (path) => mayRead(rules, path)
      } catch (error) {
        if (error instanceof SourceError && error.problem === 'notFound') return () => true
        throw error
      }
    },
    /** The matches that are listed there, in no particular order. */
    async team(slug: string, request: Request = {}): Promise<ListedMatch[]> {
      const path = teamPath(slug)
      return readTeamPage(await page(path, request), path)
    },
    async match({ path, id }: Pick<ListedMatch, 'path' | 'id'>, request: Request = {}): Promise<PageMatch | null> {
      return readMatchPage(await page(path, request), path, id)
    },
  }
}
export type AlpineLeague = ReturnType<typeof createAlpineLeague>

export const teamPath = (slug: string) => `/team/${slug}`

/** By the part of the rules that is for everybody. Of several that fit, the longest one counts. */
export function mayRead(rules: string, path: string): boolean {
  let isForAll = false
  /** Several names in a row share the rules below them. */
  let isNaming = false
  let best = { length: -1, allowed: true }
  for (const line of rules.split(/\r?\n/)) {
    const [, key, value = ''] = /^\s*([\w-]+)\s*:\s*([^#]*)/.exec(line) ?? []
    const [name, rule] = [key?.toLowerCase(), value.trim()]
    if (name === 'user-agent') {
      isForAll = (isNaming && isForAll) || rule === '*'
      isNaming = true
      continue
    }
    if (name) isNaming = false
    if (!isForAll || rule === '' || (name !== 'allow' && name !== 'disallow')) continue
    const fits = new RegExp(`^${rule.replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}`).test(path)
    const allowed = name === 'allow'
    if (fits && (rule.length > best.length || (rule.length === best.length && allowed))) best = { length: rule.length, allowed }
  }
  return best.allowed
}

/** Only a page that says itself which one it is. Anything else is no answer, so that a changed page never becomes a wrong match. */
function partsOf(html: string, path: string): string {
  const text = withoutScripts(html).replace(/<svg\b[\s\S]*?<\/svg\s*>/gi, '')
  if (!text.includes(`<link rel="canonical" href="${ALPINE_URL}${path}"`) || !/<h1\b/i.test(text)) throw new SourceError('unexpected')
  return text
}
function timeIn(html: string): number | null {
  const time = Date.parse(/<time\b[^>]*\bdatetime="([^"]+)"/i.exec(html)?.[1] ?? '')
  return Number.isNaN(time) ? null : time
}

export function readTeamPage(html: string, path: string): ListedMatch[] {
  const text = partsOf(html, path)
  // Without this part nobody knows whether there is no match, or whether it has another form by now.
  if (!/>\s*matches\s*</i.test(text)) throw new SourceError('unexpected')
  return [...text.matchAll(new RegExp(`<a\\b[^>]*href="(${MATCH})"[^>]*>([\\s\\S]*?)</a>`, 'gi'))].flatMap(([, path, id, inside]) => {
    const startsAt = timeIn(inside!)
    return startsAt === null ? [] : [{ path: path!, id: id!, startsAt }]
  })
}

/** To a team, or to everybody of a team at OP.GG. */
const LINKS = /<a\b[^>]*href="(?:\/team\/([\w-]+)|(https:\/\/(?:www\.)?op\.gg\/[^"]*multisearch[^"]*))"[^>]*>([\s\S]*?)<\/a>/gi

/** Null: both teams are not known yet. spec: IMP-008.S7 */
export function readMatchPage(html: string, path: string, id: string): PageMatch | null {
  const text = partsOf(html, path)
  const teams = new Map<string, PageTeam>()
  let last: PageTeam | undefined
  // The link to OP.GG with everybody of a team stands behind the name of that team.
  for (const [, slug, search, inside] of text.matchAll(LINKS)) {
    if (slug) {
      const name = textOf([...inside!.matchAll(/<span\b[^>]*>([^<]*)<\/span>/gi)].at(-1)?.[1] ?? '')
      last = teams.get(slug) ?? { key: slug, name, region: null, riotIds: [], five: null }
      last.name ||= name
      teams.set(slug, last)
    } else if (last && last.riotIds.length === 0) Object.assign(last, peopleOf(search!))
  }
  const [one, other, more] = teams.values()
  if (!one?.name || !other?.name) return null
  if (more) throw new SourceError('unexpected')
  const best = Number(/\bBO\s*(\d)\b/.exec(textOf(text.slice(text.search(/<h1\b/i)).replace(/<[^>]*>/g, ' ')))?.[1])
  return { key: id, startsAt: timeIn(text.slice(text.search(/<h1\b/i))), bestOf: best > 0 ? best : null, teams: [one, other] }
}

function peopleOf(link: string): Pick<PageTeam, 'riotIds' | 'region'> {
  const { riotIds, region } = readRiotIds(textOf(link))
  return { riotIds, region }
}

