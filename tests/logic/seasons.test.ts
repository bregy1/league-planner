import { describe, expect, test } from 'vitest'
import { countSeasons, offeredSeason, seasonsToTick, SHORT_SEASON, toggleSeason, yearsOf } from '../../src/core/seasons'
import { filterGames, type Game } from '../../src/core/stats'
import type { Period, Seasons } from '../../src/core/types'

const games = (patch: string | null, count: number) => Array.from({ length: count }, () => ({ patch, startedAt: 0, queue: 'solo', role: 'TOP' }) as Game)
const seasons = (current: number, ...stored: [number, number][]): Seasons => ({ current, seasons: stored.map(([season, games]) => ({ season, games })) })
const counted = (all: Game[], period: Period, current: number) => filterGames(all, { period, queue: null, role: null }, 0, current).length

describe('seasons as the period', () => {
  const stored = [...games('16.3', 2), ...games('14.20', 3), ...games('16.24.1', 1), ...games(null, 4)]

  test('@spec STAT-032.S1 the seasons with stored games, each with its number, the newest first', () => {
    expect(countSeasons(stored)).toEqual([{ season: 16, games: 3 }, { season: 14, games: 3 }])
  })

  test('@spec STAT-032.S2 two ticked seasons count the games of both, and are named by their years', () => {
    expect(counted(stored, [16, 14], 16)).toBe(6)
    expect(counted(stored, [14], 16)).toBe(3)
    expect(yearsOf([14, 16])).toBe('2026 + 2024')
  })

  test('@spec STAT-032.S3 STAT-032.S4 ticking and unticking', () => {
    const known = seasons(16, [16, 3], [14, 3])
    // "Season" has the current one ticked, so a second tick takes both.
    expect(toggleSeason('season', 14, known)).toEqual([16, 14])
    expect(toggleSeason('season', 16, known)).toBe('season')
    expect(toggleSeason([16, 14], 16, known)).toEqual([14])
    expect(toggleSeason([14], 14, known)).toBe('season')
    for (const single of ['days30', 'days60', 'all'] as const) expect(toggleSeason(single, 14, known)).toEqual([14])
    // A current season without a game is not ticked, so the other one stands alone.
    expect(toggleSeason('season', 14, seasons(17, [14, 3]))).toEqual([14])
    // What is chosen can be unticked, also without a game.
    expect(seasonsToTick([17, 14], known.seasons).map(({ season, games }) => [season, games])).toEqual([[17, 0], [16, 3], [14, 3]])
  })

  test('@spec STAT-032.S5 "Season" means the new one, ticked seasons stay', () => {
    const later = [...stored, ...games('17.1', 2)]
    expect(counted(stored, 'season', 16)).toBe(3)
    expect(counted(later, 'season', 17)).toBe(2)
    expect(counted(later, [16], 17)).toBe(3)
  })

  test('@spec STAT-032.S6 a short current season offers the one before', () => {
    expect(offeredSeason('season', seasons(17, [17, 8], [16, 400]))).toEqual({ current: 17, games: 8, before: 16 })
    expect(offeredSeason('season', seasons(17, [16, 1]))).toEqual({ current: 17, games: 0, before: 16 })
    expect(offeredSeason('season', seasons(17, [17, SHORT_SEASON - 1], [16, SHORT_SEASON]))).not.toBeNull()
    expect(offeredSeason('season', seasons(17, [17, SHORT_SEASON], [16, 400]))).toBeNull()
    // Not when the one before has no more, and not when something else is chosen.
    expect(offeredSeason('season', seasons(17, [17, 8], [16, 8]))).toBeNull()
    expect(offeredSeason('season', seasons(17, [17, 8], [15, 400]))).toBeNull()
    for (const other of ['all', 'days30', [17]] as Period[]) expect(offeredSeason(other, seasons(17, [17, 8], [16, 400]))).toBeNull()
  })
})
