// Riot IDs from a pasted text. Links are only read, never opened.
import { REGIONS, type RegionId } from './regions'
import { parseRiotId } from './rules'

export interface PastedRiotIds {
  riotIds: string[]
  /** The parts that are no Riot ID, as they were pasted. */
  unreadable: string[]
  /** From a link. Null without one. */
  region: RegionId | null
}

/** OP.GG's page for several players, with or without protocol, "www", language and "lol". Group 1 is the region, 2 the query. */
const LINK = /(?:https?:\/\/)?(?:www\.)?op\.gg(?:\/[a-z]{2}(?:[-_][a-z]{2})?)?(?:\/lol)?\/multisearch\/([a-z0-9]+)\/?(?:\?([^\s"'<>]*))?/gi

/** A broken "%" stays as it is instead of stopping everything. */
const decode = (text: string) =>
  text.replace(/(%[0-9a-f]{2})+/gi, (run) => {
    try {
      return decodeURIComponent(run)
    } catch {
      // The ones that are plain characters can still be read, the separators among them.
      return run.replace(/%[0-7][0-9a-f]/gi, (one) => decodeURIComponent(one))
    }
  })

const partsOf = (text: string) => text.split(/[\n\r\t,;]+/).map((part) => part.trim()).filter(Boolean)

/** What stands in front of a name in a list: a number, a bullet, or a role with a colon. */
const LABEL =
  /^(?:\d{1,2}(?:\)|\.(?=\s|$))|[-–—*•·]|(?:top|oben|jungler?|jgl?|dschungel|dschungler|mid(?:dle|lane)?|mitte|bot(?:tom|lane)?|unten|ad ?c(?:arry)?|supp?(?:ort)?|unterstützer|unterstützung)\s*:)\s*/i

function withoutLabels(text: string): string {
  const rest = text.replace(LABEL, '')
  return rest === text ? text : withoutLabels(rest)
}

/** Between two Riot IDs that only spaces separate: behind a tag, when another "#" follows. */
const NEXT_ID = /(?<=#[\p{L}\p{N}]{3,5})\s+(?=[^#]*#)/u
/** A name, its tag of 3 to 5, and behind a space whatever else was on the line ("joined the lobby"). */
const PASTED = /^([^#]*?)\s*#([\p{L}\p{N}]{3,5})(?:\s[^#]*)?$/u
/** No name has these. They show that talk or a label is still in front of it. */
const TALK = /[:()[\]{}<>|/\\"=!?%]|^\d+\./

/**
 * spec: SCOUT-002.S4 — stricter than `parseRiotId`, which reads a field made for one Riot ID. In copied lines, what is
 * unclear is better shown as not readable than taken with a wrong name.
 */
function pastedRiotId(part: string): string | null {
  const [, name = '', tag = ''] = PASTED.exec(part) ?? []
  const length = [...name.normalize('NFC')].length
  if (length < 3 || length > 16 || TALK.test(name)) return null
  const id = parseRiotId(`${name}#${tag}`)
  return id && `${id.name}#${id.tag}`
}

/** The names in the query of a link. Some tools write "Name-TAG" for "Name#TAG". */
function namesIn(query: string): string[] {
  const found = /(?:^|&)summoners=([^&]*)/i.exec(query)?.[1] ?? ''
  return partsOf(decode(found.replace(/\+/g, ' '))).map((name) => (name.includes('#') ? name : name.replace(/-(?=[^-]*$)/, '#')))
}

/** spec: SCOUT-002 */
export function readRiotIds(text: string): PastedRiotIds {
  const riotIds = new Map<string, string>()
  const unreadable: string[] = []
  let region: RegionId | null = null
  const read = (part: string, shown = part) => {
    // The game client adds invisible characters when a name is copied.
    const text = withoutLabels(part.replace(/\p{Cf}/gu, '').trim())
    // Only a number or a role, as in a table that was copied.
    if (!text) return
    const ids = text.split(NEXT_ID)
    for (const each of ids) {
      const found = withoutLabels(each)
      const riotId = pastedRiotId(found)
      if (!riotId) unreadable.push(ids.length > 1 ? each : shown)
      else if (!riotIds.has(riotId.toLowerCase())) riotIds.set(riotId.toLowerCase(), riotId)
    }
  }

  const links = [...text.matchAll(LINK)]
  /** What stands around links is talk, unless it looks like a Riot ID. */
  const readText = (between: string) => {
    for (const part of partsOf(between)) {
      if (links.length === 0) read(part)
      else if (/#|%23/.test(part)) read(decode(part), part)
    }
  }

  let end = 0
  for (const link of links) {
    readText(text.slice(end, link.index))
    end = link.index + link[0].length
    const [whole, short = '', query = ''] = link
    region ??= REGIONS.find(({ name }) => name.toLowerCase() === short.toLowerCase())?.id ?? null
    // A full stop or a bracket behind the link belongs to the sentence.
    const names = namesIn(query.replace(/[.,;:!?)\]]+$/, ''))
    if (names.length === 0) unreadable.push(whole)
    for (const name of names) read(name)
  }
  readText(text.slice(end))
  return { riotIds: [...riotIds.values()], unreadable, region }
}
