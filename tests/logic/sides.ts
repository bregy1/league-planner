// Invented players with their games, for the maths that compares two teams.
import { adviseDraft } from '../../src/core/advice'
import { compareTeams, type CompareInput, type ComparePlayer } from '../../src/core/compare'
import type { StoredValue } from '../../src/core/counters'
import { playedTogether, withHeld } from '../../src/core/draft'
import { ROLES, type Role } from '../../src/core/match'
import type { Game } from '../../src/core/stats'
import type { Champion } from '../../src/core/types'

export const DAY = 24 * 60 * 60 * 1000
export const NOW = 1_000 * DAY

const ids = new Map<string, number>()
export const champions = new Map<number, Champion>()
export function named(name: string): Champion {
  let id = ids.get(name)
  if (id === undefined) {
    ids.set(name, (id = ids.size + 1))
    champions.set(id, { id, name })
  }
  return champions.get(id)!
}

let count = 0
/** `wins` won and the rest lost, on one champion. */
export function record(champion: string, games: number, wins: number, role: Role | null = 'TOP', ageDays = 0): Game[] {
  return Array.from({ length: games }, (_, i) => ({
    ...{ id: `g${++count}`, matchId: `m${count}`, accountId: 'a', queue: 'solo' as const, patch: '16.24', seconds: 1_800, opponent: null },
    ...{ kills: 1, deaths: 1, assists: 1, cs: 100, vision: 10, gold: null },
    champion: named(champion),
    role,
    startedAt: NOW - ageDays * DAY,
    win: i < wins,
  }))
}

export const person = (name: string, games: Game[], change: Partial<ComparePlayer> = {}): ComparePlayer => ({
  ...{ id: name, name, me: false, substitute: false, accounts: [], mastery: new Map(), loading: false, lookedAt: NOW },
  games,
  ...change,
})

/** A matchup with so many games is taken as it is. The general strength of the enemy is part of what it changes. */
export const value = (own: string, enemy: string, points: number, general: number, role: Role): StoredValue => ({
  ...{ source: 'opgg', role, opponentRole: role, games: 1e12, patch: '16.24' },
  championId: named(own).id,
  opponentId: named(enemy).id,
  edge: points + general,
})
export const strengthOf = (general: Record<string, number>): CompareInput['strength'] => ({
  of: (id) => general[champions.get(id)!.name] ?? null,
  record: () => null,
  usualRole: () => null,
  common: () => [],
  share: () => 0,
})

type Team = Partial<Record<Role, ComparePlayer>>
export interface TwoTeams {
  them?: Team
  us?: Team
  gone?: string[]
  /** Matchup of our champion against theirs, in the role. */
  matchups?: [role: Role, own: string, enemy: string, points: number][]
  /** How strong champions are in general, in points. */
  general?: Record<string, number>
  /** What the player of the app is bad at. */
  bad?: string[]
}
/** Marked as bad at it. */
export const badAt = (names: string[]) => new Map(names.map((name) => [named(name).id, 'bad' as const]))
/** Both teams the way the page gets them, together with what the facts need. */
export function twoTeams({ them = {}, us = {}, gone = [], matchups = [], general = {}, bad = [] }: TwoTeams) {
  const playing = ROLES.map((role) => ({ role, them: them[role] ?? null, us: us[role] ?? null }))
  const known = {
    values: matchups.map(([role, own, enemy, points]) => value(own, enemy, points, 0, role)),
    strength: strengthOf(general),
    champions,
    now: NOW,
  }
  const out = gone.map((name) => named(name).id)
  const found = compareTeams({ ...known, lanes: playing.map((lane) => ({ ...lane, choice: { them: [], us: [] } })), gone: new Set(out) })
  // The draft of the second game of a match; what is gone was picked in the first one.
  const game = { first: 'us' as const, result: null, roles: {}, notes: {} }
  const picked = out.map((champion) => ({ kind: 'pick' as const, side: 'us' as const, champion }))
  const fixture = {
    ...{ id: 'f', team: { id: 't', name: 'T' }, date: '2027-01-16', league: 'alpine' as const, withDraft: true, fearless: true, lineup: [] },
    games: [{ ...game, number: 1, log: picked }, { ...game, number: 2, log: [] }],
  }
  const advice = adviseDraft({ ...known, fixture, number: 2, lanes: playing, damage: new Map(), ownResults: true, held: badAt(bad) })
  return { ...found, lanes: withHeld(found.lanes, badAt(bad)), advice, playing, pairs: playedTogether(playing) }
}

/** The same games for a second player of the same side, on another champion. */
export const beside = (games: Game[], champion: string, role: Role): Game[] => games.map((game) => ({ ...game, id: `${game.id}b`, accountId: 'b', champion: named(champion), role }))
