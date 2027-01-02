// What a copied page of the Prime League says about a team or a match. It is read as text: no script runs, nothing is loaded, and
// only the parts below leave this file. Everything else of the page, such as the name, the accounts and the security token of the
// person who copied it, is never looked at. spec: IMP-001, IMP-002, IMP-006, IMP-007, ADR-0016
import { REGIONS, type RegionId } from './regions'
import { readRiotIds } from './riotIds'
import { parseRiotId } from './rules'

/** A team as a page of a league names it. */
export interface PageTeam {
  /** The number or the address that the league gives it. Null when the page does not tell. */
  key: string | null
  name: string
  /** Of the accounts. Null when nothing says so. */
  region: RegionId | null
  /** Everybody the page lists for the team. */
  riotIds: string[]
  /** Those who play in this match. Null: not handed in yet, or only by names that say nothing. spec: IMP-004 */
  five: string[] | null
}

/** A match as a page of a league tells it. */
export interface PageMatch {
  /** The number at the league. Null when the page does not tell. */
  key: string | null
  startsAt: number | null
  bestOf: number | null
  teams: [PageTeam, PageTeam]
}

/** The page of a team, with everybody who is registered for it. */
export interface PageOfTeam extends Omit<PageTeam, 'riotIds' | 'five'> {
  /** `riotId`: null when the page names none. spec: IMP-001.S3 */
  members: { name: string; riotId: string | null }[]
}

export interface ReadPages {
  match: PageMatch | null
  team: PageOfTeam | null
  /** It is from the Prime League, whatever was found in it. spec: IMP-007.S2 */
  isLeague: boolean
}

const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß' }
/** What stands between tags, as a person reads it. */
export function textOf(html: string): string {
  return html
    .replace(/<[^>]*>/g, '')
    .replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z]+));/gi, (all, decimal?: string, hex?: string, name?: string) => {
      if (name) return NAMED[name] ?? all
      const code = decimal ? Number(decimal) : parseInt(hex!, 16)
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all
    })
    .replace(/\s+/g, ' ')
    .trim()
}

/** Without what is never read, so that nothing in it can look like a part of the page. */
export const withoutScripts = (html: string) => html.replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, '').replace(/<!--[\s\S]*?-->/g, '')

/** From an element with this in its attributes up to the next `end`. */
function partOf(html: string, tag: string, mark: string, end: string): string | null {
  const start = new RegExp(`<${tag}\\b[^>]*${mark}[^>]*>`, 'i').exec(html)
  if (!start) return null
  const rest = html.slice(start.index + start[0].length)
  const stop = rest.search(new RegExp(end, 'i'))
  return stop < 0 ? rest : rest.slice(0, stop)
}
const classed = (name: string) => `class="[^"]*\\b${name}(?![\\w-])[^"]*"`

const ACCOUNT = new RegExp(`<span\\b[^>]*${classed('gameaccount-name')}[^>]*>([\\s\\S]*?)</span>`, 'gi')
/** The first one that is a Riot ID. The others are accounts of other games. */
function riotIdIn(html: string): string | null {
  for (const [, text = ''] of html.matchAll(ACCOUNT)) {
    const id = parseRiotId(textOf(text))
    if (id) return `${id.name}#${id.tag}`
  }
  return null
}

const SEARCH = /op\.gg\/(?:lol\/)?(?:summoners|multisearch)\/([a-z0-9]{2,5})\b/i
function regionIn(html: string): RegionId | null {
  const short = SEARCH.exec(html)?.[1]?.toLowerCase()
  return REGIONS.find(({ name }) => name.toLowerCase() === short)?.id ?? null
}

const itemsOf = (list: string) => list.split(/<li\b[^>]*>/i).slice(1)
const TEAM_LINK = /\/teams\/(\d{1,12})(?:-[^"'/?#]*)?["'?#]/i

/** spec: IMP-001 */
function readTeam(html: string): PageOfTeam | null {
  const head = partOf(html, 'ul', classed('content-portrait-head-info'), '</ul')
  const link = head && /<a\b[^>]*\/teams\/(\d{1,12})[^>]*>([\s\S]*?)<\/a>/i.exec(head)
  const name = link ? textOf(link[2]!) : ''
  if (!name) return null
  const list = partOf(html, 'ul', classed('content-portrait-grid-l'), '</ul')
  const members = itemsOf(list ?? '').flatMap((item) => {
    const shown = textOf(/<h3\b[^>]*>([\s\S]*?)<\/h3>/i.exec(item)?.[1] ?? '')
    const riotId = riotIdIn(item)
    return shown || riotId ? [{ name: shown || riotId!.split('#')[0]!, riotId }] : []
  })
  if (members.length > 0) return { key: link![1]!, name, region: regionIn(list!), members }
  // The list has another form by now, but the page also links to OP.GG with all of them. spec: IMP-007.S2
  const [search] = html.match(/https?:\/\/(?:www\.)?op\.gg\/(?:lol\/)?multisearch\/[^"'<>]*/i) ?? []
  const { riotIds, region } = readRiotIds(search ? textOf(search).replace(/ /g, '%20') : '')
  return { key: link![1]!, name, region, members: riotIds.map((riotId) => ({ name: riotId.split('#')[0]!, riotId })) }
}

const WORDS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, seven: 7 }

/** spec: IMP-002, IMP-004 */
function readMatch(html: string): PageMatch | null {
  const score = new RegExp(`<div\\b[^>]*${classed('content-match-head-score')}`, 'i')
  const heads = html.split(new RegExp(`<div\\b[^>]*${classed('content-match-head-team')}[^>]*>`, 'i')).slice(1)
  if (heads.length !== 2) return null
  const teams = heads.map((rest, i): PageTeam => {
    // The second one ends with the line-ups, so that nobody's own team further down is read.
    const head = rest.slice(0, 6_000).split(i === 0 ? score : /<(?:ul|section)\b/i)[0]!
    const picture = /<img\b[^>]*\balt="([^"]*)"/i.exec(head)?.[1]
    const short = /<h2\b[^>]*>([\s\S]*?)<\/h2>/i.exec(head)?.[1]
    const list = partOf(html, 'ul', `id="league-match-lineup${i + 1}"`, '</ul') ?? ''
    const riotIds = [...new Set(itemsOf(list).flatMap((item) => riotIdIn(item) ?? []))]
    return {
      ...{ key: TEAM_LINK.exec(head)?.[1] ?? null, name: textOf(picture ?? '') || textOf(short ?? ''), region: regionIn(list), riotIds },
      five: riotIds.length === 5 ? riotIds : null,
    }
  }) as [PageTeam, PageTeam]
  // Somebody who is not known yet, such as the winner of another match.
  if (teams.some(({ name }) => !name)) return null
  const time = Number(/<div\b[^>]*id="league-match-time"[^>]*>[\s\S]{0,300}?\bdata-time="(\d{9,11})"/i.exec(html)?.[1])
  const best = /\bbest\s+of\s+(\w+)/i.exec(textOf(heads[0]!.slice(heads[0]!.search(score)).slice(0, 3_000).replace(/</g, ' <')))?.[1]?.toLowerCase() ?? ''
  const bestOf = WORDS[best] ?? Number(best)
  return {
    key: (/\bdata-match-id="(\d{1,12})"/i.exec(html) ?? /\bleague_match_id=(\d{1,12})/i.exec(html) ?? /<body\b[^>]*\bbody-matches\s+body-(\d{1,12})\b/i.exec(html))?.[1] ?? null,
    startsAt: time > 0 ? time * 1000 : null,
    bestOf: Number.isInteger(bestOf) && bestOf > 0 && bestOf < 10 ? bestOf : null,
    teams,
  }
}

/** `text`: the source of a page, or what a browser puts into the clipboard of it. Both pages can be in it. */
export function readLeaguePages(text: string): ReadPages {
  const html = withoutScripts(text)
  return { match: readMatch(html), team: readTeam(html), isLeague: /\bprimeleague\.gg\b/i.test(html) }
}

/** Copied from the page, its source stands in the HTML of the clipboard; copied from the source, in the text. spec: IMP-001, IMP-002 */
export function readCopied(html: string, text: string): ReadPages {
  const [page, source] = [readLeaguePages(html), readLeaguePages(text)]
  const found = page.match || page.team ? page : source
  return { ...found, isLeague: page.isLeague || source.isLeague }
}

/** The source of some page: nothing that could be typed into a field. */
export const isSource = (text: string) => /<(?:!doctype|html|head|body|div|section|ul|table)\b/i.test(text)
