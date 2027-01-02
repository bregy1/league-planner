// Which one thing the status bar names. spec: SET-028
import { describe, expect, it, vi } from 'vitest'
import type { SharingProgress } from '../../src/core/sharing'
import type { SourceId } from '../../src/core/types'
import { createFetching } from '../../src/main/fetching'

/** What is on the way. Everything is quiet unless it is named. */
function fetching(now: { own?: boolean; asked?: string[]; team?: string; kind?: 'others' | 'guest'; guest?: string; enemy?: string; shared?: SharingProgress | true; sources?: SourceId[] } = {}) {
  const accounts = [
    { id: 'mine', own: true },
    { id: 'theirs', own: false },
  ]
  const store = {
    allAccounts: vi.fn(async () => accounts),
    progress: vi.fn(async () => ({ stored: 40, open: 80, unavailable: 0 })),
    teams: { list: vi.fn(async () => (now.guest === undefined ? [{ name: 'Nordlicht', players: [{ accounts: [{ id: 'theirs' }] }] }] : [])) },
    guests: { list: vi.fn(async () => (now.guest === undefined ? [] : [{ accounts: [{ id: 'theirs', name: now.guest }] }])) },
  }
  const ask = createFetching({
    store: store as never,
    sync: { isFetching: () => now.own ?? false },
    teamLoad: { fetching: () => (now.team === undefined ? null : { name: now.team, kind: now.kind ?? 'team', accountIds: ['theirs'] }) },
    resultLoad: { fetching: () => now.enemy ?? null },
    accountLoads: [{ fetching: () => now.asked ?? [] }],
    shared: { isRunning: () => now.shared !== undefined, progress: () => (now.shared === true ? null : (now.shared ?? null)) },
    publicSources: () => now.sources ?? [],
  })
  return { ask, store }
}

describe('what is being fetched', () => {
  it('@spec SET-028.S5 nothing, and nothing is read for it', async () => {
    const { ask, store } = fetching()
    expect(await ask()).toBeNull()
    expect([store.allAccounts, store.progress, store.teams.list].flatMap((each) => each.mock.calls)).toEqual([])
  })

  it('@spec SET-028.S4 own accounts come first, then teams, then public numbers', async () => {
    const everything = { own: true, team: 'Nordlicht', sources: ['opgg' as const] }
    expect(await fetching(everything).ask()).toEqual({ kind: 'own' })
    expect(await fetching({ ...everything, own: false }).ask()).toMatchObject({ kind: 'team', name: 'Nordlicht' })
    expect(await fetching({ sources: ['opgg'] }).ask()).toEqual({ kind: 'public', sources: ['opgg'] })
    // Games that were asked for, of an own account, before a team that is being loaded.
    expect(await fetching({ asked: ['mine'], team: 'Nordlicht' }).ask()).toEqual({ kind: 'own' })
  })

  it('@spec SET-028.S2 a team comes with its name and how far it is', async () => {
    expect(await fetching({ team: 'Nordlicht' }).ask()).toEqual({ kind: 'team', name: 'Nordlicht', progress: { stored: 40, open: 80, unavailable: 0 } })
    // The games of a match, and those that were asked for of one player of a team.
    expect(await fetching({ enemy: 'Nordlicht' }).ask()).toEqual({ kind: 'team', name: 'Nordlicht', progress: null })
    expect(await fetching({ asked: ['theirs'] }).ask()).toEqual({ kind: 'team', name: 'Nordlicht', progress: null })
  })

  it('@spec TEAM-011.S2 SET-028.S4 SET-028.S7 an exchange with the others comes after the teams and before public numbers', async () => {
    const progress = { way: 'giving' as const, done: 40, all: 5_000 }
    expect(await fetching({ shared: progress, sources: ['opgg'] }).ask()).toEqual({ kind: 'shared', progress })
    expect(await fetching({ shared: true }).ask()).toEqual({ kind: 'shared', progress: null })
    expect(await fetching({ shared: progress, team: 'Nordlicht' }).ask()).toMatchObject({ kind: 'team' })
  })

  it('@spec SET-028.S8 SET-028.S4 a guest comes with its name and how far it is, like a team', async () => {
    expect(await fetching({ team: 'Fern', kind: 'guest' }).ask()).toEqual({ kind: 'guest', name: 'Fern', progress: { stored: 40, open: 80, unavailable: 0 } })
    // The normal games that were asked for on the profile.
    expect(await fetching({ asked: ['theirs'], guest: 'Fern' }).ask()).toEqual({ kind: 'guest', name: 'Fern', progress: null })
    expect(await fetching({ team: 'Fern', kind: 'guest', sources: ['opgg'] }).ask()).toMatchObject({ kind: 'guest' })
  })

  it('@spec SET-028.S3 each public source is named once', async () => {
    expect(await fetching({ sources: ['opgg', 'lolalytics', 'opgg'] }).ask()).toEqual({ kind: 'public', sources: ['opgg', 'lolalytics'] })
  })
})
