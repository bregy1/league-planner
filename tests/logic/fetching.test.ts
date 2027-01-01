// Which one thing the status bar names. spec: SET-028
import { describe, expect, it, vi } from 'vitest'
import type { SourceId } from '../../src/core/types'
import { createFetching } from '../../src/main/fetching'

/** What is on the way. Everything is quiet unless it is named. */
function fetching(now: { own?: boolean; asked?: string[]; team?: string; enemy?: string; sources?: SourceId[] } = {}) {
  const accounts = [
    { id: 'mine', own: true },
    { id: 'theirs', own: false },
  ]
  const store = {
    allAccounts: vi.fn(async () => accounts),
    progress: vi.fn(async () => ({ stored: 40, open: 80, unavailable: 0 })),
    teams: { list: vi.fn(async () => [{ name: 'Nordlicht', players: [{ accounts: [{ id: 'theirs' }] }] }]) },
  }
  const ask = createFetching({
    store: store as never,
    sync: { isFetching: () => now.own ?? false },
    teamLoad: { fetching: () => (now.team === undefined ? null : { name: now.team, accountIds: ['theirs'] }) },
    resultLoad: { fetching: () => now.enemy ?? null },
    accountLoads: [{ fetching: () => now.asked ?? [] }],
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

  it('@spec SET-028.S3 each public source is named once', async () => {
    expect(await fetching({ sources: ['opgg', 'lolalytics', 'opgg'] }).ask()).toEqual({ kind: 'public', sources: ['opgg', 'lolalytics'] })
  })
})
