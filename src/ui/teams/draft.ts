// A team while it is being entered. spec: SCOUT-001 to SCOUT-004
import { useEffect, useState } from 'react'
import { alpineAddress, alpineTeamOf } from '../../core/leagueMatch'
import type { PageOfTeam } from '../../core/leaguePage'
import { readRiotIds } from '../../core/riotIds'
import { limitsOf, TEAM_LIMITS, teamProblem, type PlayerInput, type Team, type TeamInput, type TeamKind, type TeamProblem } from '../../core/team'

export interface PlayerDraft extends PlayerInput {
  /** Stays the same while other players come and go. */
  key: number
  /** Stands in the field for another account and was not taken over yet. */
  typed: string
  /** What the pasted page says: it has them and the team did not, or the other way round. spec: IMP-001.S2 */
  mark?: 'new' | 'gone'
}

/** What was taken from a pasted page, for the line under the field. spec: IMP-001 */
export interface PageNote {
  name: string
  added: number
  /** Were in the team already. */
  known: number
  /** Names without a Riot ID on the page. spec: IMP-001.S3 */
  without: string[]
  /** More than a team can have. spec: IMP-001.S5 */
  over: string[]
}

export interface Draft extends TeamInput {
  players: PlayerDraft[]
  /** Stands in the field for pasted Riot IDs and was not taken over yet. */
  typed: string
  /** The address of the own team at the Alpine League, as it stands in its field. spec: IMP-008 */
  alpine: string
  page?: PageNote
}

export interface Editing {
  key: number
  /** To know whether anything was entered. */
  first: Draft
  now: Draft
}

/** `accounts`: more accounts than a player can have. */
export type DraftProblem = TeamProblem | 'accounts' | 'format' | 'existed' | 'alpine'

let last = 0
const newKey = () => ++last

/** The form stays as it is while another page is open, so that nothing entered is lost. spec: SCOUT-004.S5 */
let kept: Editing | null = null
export function useEditing() {
  const [editing, setEditing] = useState(kept)
  useEffect(
    () => () => {
      // A team that was only looked at.
      if (kept && kept.first.id !== null && !isChanged(kept)) kept = null
    },
    [],
  )
  function edit(next: Editing | null) {
    kept = next
    setEditing(next)
  }
  return [editing, edit] as const
}
export const editingOf = (draft: Draft): Editing => ({ key: newKey(), first: draft, now: draft })
export const isChanged = ({ first, now }: Editing) => JSON.stringify(first) !== JSON.stringify(now)

/** spec: SCOUT-003 — in the own team the person using the app is there from the start. */
export function newDraft(kind: TeamKind, me: string): Draft {
  return {
    ...{ id: null, kind, name: '', typed: '', alpine: '' },
    region: 'euw1',
    players: kind === 'enemy' ? [] : [mePlayer(me)],
  }
}

export const mePlayer = (name: string): PlayerDraft => ({ ...newPlayer(name, []), me: true })

export const newPlayer = (name: string, riotIds: string[]): PlayerDraft => ({
  ...{ key: newKey(), id: null, me: false, role: null, substitute: false, captain: false, typed: '' },
  name: name.slice(0, TEAM_LIMITS.name),
  riotIds,
})

/** spec: SCOUT-004 — a change starts with what is stored. */
export function draftOf({ id, kind, name, pages, players }: Team): Draft {
  return {
    ...{ id, kind, name, typed: '', alpine: pages?.alpine ? alpineAddress(pages.alpine) : '', ...(pages && { pages }) },
    region: players.find(({ me }) => !me)?.accounts[0]?.region ?? 'euw1',
    players: players.map(({ id, name, me, captain, chosen, accounts }) => ({
      ...{ key: newKey(), id, name, me, captain, ...chosen, typed: '' },
      riotIds: me ? [] : accounts.map(({ name, tag }) => `${name}#${tag}`),
    })),
  }
}

export function inputOf({ typed: _, alpine, page: __, pages, players, name, ...team }: Draft): TeamInput {
  const { alpine: before, ...others } = pages ?? {}
  // The address is only in the form of the own team. An enemy keeps what the app knows.
  const link = team.kind === 'own' ? alpineTeamOf(alpine) : (before ?? null)
  const known = { ...others, ...(link !== null && { alpine: link }) }
  return {
    ...team,
    ...((pages || link !== null) && { pages: known }),
    name: name.trim(),
    players: players.map(({ key: _, typed: __, mark: ___, name, ...player }) => ({ ...player, name: name.trim() })),
  }
}

/** spec: SCOUT-001.S2 — `key`: the player it is about. */
export function problemOf(draft: Draft): { reason: DraftProblem; key?: number } | null {
  const found = teamProblem(inputOf(draft))
  // spec: IMP-008.S4
  if (!found) return draft.alpine.trim() && alpineTeamOf(draft.alpine) === null ? { reason: 'alpine' } : null
  const { reason, player } = found
  if (player === undefined) return { reason }
  return { reason: reason === 'tooMany' ? 'accounts' : reason, key: draft.players[player]?.key }
}

/** spec: SCOUT-001.S4 */
function notYetIn({ players }: Draft, riotIds: string[]): string[] {
  const there = new Set(players.flatMap((player) => player.riotIds.map((id) => id.toLowerCase())))
  return riotIds.filter((id) => !there.has(id.toLowerCase()))
}

/** New players from a pasted text. What is no Riot ID stays in the field. spec: SCOUT-002 */
export function withPlayers(draft: Draft, text: string): { draft: Draft; added: number; unreadable: string[] } {
  const { riotIds, unreadable, region } = readRiotIds(text)
  const added = notYetIn(draft, riotIds).map((id) => newPlayer(id.split('#')[0]!, [id]))
  const next = { ...draft, typed: unreadable.join('\n'), region: region ?? draft.region, players: [...draft.players, ...added] }
  return { draft: next, added: added.length, unreadable }
}

/** What the draft becomes with the page of its team. `mine`: the accounts of the one who uses the app. spec: IMP-001 */
export function withPage(draft: Draft, page: PageOfTeam, mine: string[]): Draft {
  const keyOf = (riotId: string) => riotId.toLowerCase()
  const on = new Set(page.members.flatMap(({ riotId }) => (riotId ? keyOf(riotId) : [])))
  const own = new Set(draft.players.some(({ me }) => me) ? mine.map(keyOf) : [])
  const there = new Set([...own, ...draft.players.flatMap(({ riotIds }) => riotIds.map(keyOf))])
  const wanted = page.members.filter(({ riotId }) => riotId !== null && !there.has(keyOf(riotId)))
  const added = wanted.slice(0, Math.max(0, TEAM_LIMITS.players - draft.players.length))
  const isGone = ({ me, riotIds }: PlayerDraft) => on.size > 0 && !me && !riotIds.some((riotId) => on.has(keyOf(riotId)))
  const pages = { ...draft.pages, ...(page.key !== null && { prime: page.key }) }
  return {
    ...draft,
    name: draft.name.trim() ? draft.name : page.name.slice(0, TEAM_LIMITS.name),
    region: page.region ?? draft.region,
    pages,
    players: [
      ...draft.players.map(({ mark, ...player }): PlayerDraft => (isGone(player) ? { ...player, mark: 'gone' } : mark === 'new' ? { ...player, mark } : player)),
      ...added.map(({ name, riotId }): PlayerDraft => ({ ...newPlayer(name, [riotId!]), mark: 'new' })),
    ],
    page: {
      name: page.name,
      added: added.length,
      known: on.size - wanted.length,
      without: page.members.flatMap(({ name, riotId }) => (riotId === null ? name : [])),
      over: wanted.slice(added.length).map(({ name }) => name),
    },
  }
}
/**
 * Whether this is the page of another team than the one in the form: it has another number there, or, as long as none is known,
 * nobody in common and another name. `mine`: the accounts of the sidebar. spec: IMP-001.S8
 */
export function isOtherTeam({ name, pages, players }: Draft, page: PageOfTeam, mine: string[]): boolean {
  if (pages?.prime !== undefined && page.key !== null) return pages.prime !== page.key
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()
  const here = players.flatMap(({ me, riotIds }) => (me ? [...riotIds, ...mine] : riotIds))
  return here.length > 0 && !same(name, page.name) && !here.some((riotId) => page.members.some((each) => each.riotId !== null && same(each.riotId, riotId)))
}
/** spec: IMP-001.S2 */
export const withoutGone = (draft: Draft): Draft => ({ ...draft, players: draft.players.filter(({ mark }) => mark !== 'gone') })

export const withPlayer = (draft: Draft, key: number, change: Partial<PlayerDraft>): Draft => ({
  ...draft,
  players: draft.players.map((player) => (player.key === key ? { ...player, ...change } : player)),
})
export const withoutPlayer = (draft: Draft, key: number): Draft => ({ ...draft, players: draft.players.filter((player) => player.key !== key) })

/** Null: nobody. spec: SCOUT-024 */
export const withCaptain = (draft: Draft, key: number | null): Draft => ({
  ...draft,
  players: draft.players.map((player) => ({ ...player, captain: player.key === key })),
})

/** Takes over what was typed as another account of a player, or says why not. */
export function withTyped(draft: Draft, { key, typed, riotIds }: PlayerDraft): Draft | 'format' | 'existed' | 'accounts' {
  const read = readRiotIds(typed)
  if (read.unreadable.length > 0 || read.riotIds.length === 0) return 'format'
  const added = notYetIn(draft, read.riotIds)
  if (added.length === 0) return 'existed'
  if (riotIds.length + added.length > limitsOf(draft.kind).accounts) return 'accounts'
  return withPlayer(draft, key, { riotIds: [...riotIds, ...added], typed: '' })
}

/** Two entries turn out to be one person. spec: SCOUT-001.S3 */
export function together(draft: Draft, from: PlayerDraft, to: PlayerDraft): Draft {
  const both = { riotIds: [...to.riotIds, ...from.riotIds], captain: to.captain || from.captain }
  return withPlayer(withoutPlayer(draft, from.key), to.key, both)
}
