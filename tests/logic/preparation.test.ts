// The draft preparation: what the questions are asked about, and what is written about an enemy.
import Database from 'better-sqlite3'
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Entry, Fixture, FixtureGame } from '../../src/core/fixture'
import { ANSWER_LENGTH, NOTES_LENGTH, preparedFixture } from '../../src/core/preparation'
import { addDays, dayOf } from '../../src/core/team'
import { openStore, type Store } from '../../src/data/store'
import { createComparison } from '../../src/main/comparison'
import { createFixtures } from '../../src/main/fixtures'
import { preparationInputs } from '../../src/main/inputs'
import { createPreparation } from '../../src/main/preparation'
import { createTeamService } from '../../src/main/teamService'
import { createWorld, KEY, type World } from './world'

const team = { id: 'owls', name: 'Owls' }
const pick = (champion: number, side: Entry['side'] = 'us'): Entry => ({ kind: 'pick', side, champion })
const game = (number: number, result: FixtureGame['result'], log: Entry[] = []): FixtureGame => ({ number, first: 'us', result, log, roles: {} })
const match = (id: string, date: string, games: FixtureGame[], change: Partial<Fixture> = {}): Fixture => ({
  ...{ id, team, date, league: 'prime', withDraft: true, fearless: true, lineup: ['old'], games },
  ...change,
})

describe('what the questions are asked about', () => {
  const TODAY = '2027-01-10'

  it('@spec DRAFT-023.S1 one empty game, with the substitutes of the page', () => {
    const made = preparedFixture([], team, ['sub'], TODAY)
    expect(made).toMatchObject({ team, date: TODAY, fearless: true, lineup: ['sub'] })
    expect(made.games).toEqual([{ number: 1, first: 'us', result: null, log: [], roles: {} }])
  })

  it('@spec DRAFT-023.S2 a fearless match still to come gives its games with a result, and nothing of the others', () => {
    const games = [game(1, 'won', [pick(1)]), game(2, null, [pick(2)]), game(3, 'lost', [pick(3)])]
    const made = preparedFixture([match('m', TODAY, games)], team, [], TODAY)
    expect(made).toMatchObject({ id: 'm', date: TODAY, lineup: [] })
    expect(made.games.map(({ number, result, log }) => [number, result, log.map(({ champion }) => champion)])).toEqual([
      [1, 'won', [1]],
      [2, 'lost', [3]],
      [3, null, []],
    ])
  })

  it('@spec DRAFT-023.S2 takes the next of several, and none that is past, without fearless, without a result or of another team', () => {
    const played = [game(1, 'won', [pick(1)])]
    const none = [
      match('past', '2027-01-09', played),
      match('open', '2027-01-12', played, { fearless: false }),
      match('unplayed', TODAY, [game(1, null, [pick(1)])]),
      match('other', TODAY, played, { team: { id: 'crows', name: 'Crows' } }),
    ]
    expect(preparedFixture(none, team, [], TODAY).id).toBe('preparation')
    expect(preparedFixture([...none, match('later', '2027-02-01', played), match('next', '2027-01-20', played)], team, [], TODAY).id).toBe('next')
  })
})

describe('what is written about an enemy', () => {
  let world: World
  beforeEach(async () => {
    world = createWorld({ withSources: true })
    await world.service.submitKey(KEY)
    await world.update()
  })
  afterEach(() => world.close())

  const clock = () => ({ now: world.now, wait: async () => {} })
  const preparation = () => createPreparation({ store: world.store, clock: clock() })
  const matches = () => createFixtures({ store: world.store, teamLoad: { start: () => world.teamLoad.start() }, clock: clock(), changed: world.changed })
  const comparison = () => createComparison({ store: world.store, sync: world.sync, teamLoad: world.teamLoad, counterLoad: world.counterLoad, clock: clock(), shipped: [] })
  const teams = () =>
    createTeamService({
      ...{ store: world.store, riot: world.riotClient, sync: world.sync, teamLoad: world.teamLoad, counterLoad: world.counterLoad },
      ...{ clock: clock(), changed: world.changed, reconnect: world.service.reconnectAccount },
    })
  async function add(name: string, kind: 'own' | 'enemy' = 'enemy'): Promise<string> {
    const players = [{ id: null, name: `${name}one`, me: false, role: null, substitute: false, riotIds: [`${name}one#EUW`] }]
    const saved = await teams().saveTeam({ id: null, kind, name: kind === 'own' ? '' : name, region: 'euw1', players })
    if (!saved.ok) throw new Error(saved.reason)
    return saved.id
  }
  const written = async (id: string) => (await teams().getTeams()).enemies.find((each) => each.id === id)!.hasNotes

  it('@spec DRAFT-024.S1 stands there again as written, also after a restart', async () => {
    const owls = await add('Owls')
    const text = '  Ban Ahri.\n\nZed: wir nehmen Lux.  \n'
    expect(await preparation().getPreparationNotes(owls)).toEqual({ text: '', answers: {} })
    expect(await written(owls)).toBe(false)
    await preparation().savePreparationNotes(owls, { text })
    await world.restart()
    expect(await preparation().getPreparationNotes(owls)).toEqual({ text, answers: {} })
    expect(await written(owls)).toBe(true)
  })

  it('@spec DRAFT-017.S1 DRAFT-017.S2 keeps an answer by question, takes an emptied one away, and leaves the notes alone', async () => {
    const owls = await add('Owls')
    await preparation().savePreparationNotes(owls, { text: 'Notes' })
    await preparation().savePreparationNotes(owls, { answers: { ban: ' Zed ' } })
    await preparation().savePreparationNotes(owls, { answers: { lose: 'Ahri' } })
    await world.restart()
    expect(await preparation().getPreparationNotes(owls)).toEqual({ text: 'Notes', answers: { ban: 'Zed', lose: 'Ahri' } })
    await preparation().savePreparationNotes(owls, { text: '', answers: { ban: '  ', lose: '' } })
    expect(await preparation().getPreparationNotes(owls)).toEqual({ text: '', answers: {} })
    expect(await written(owls)).toBe(false)
  })

  it('@spec DRAFT-024.S1 belongs to one enemy, and to nothing that is not one', async () => {
    const owls = await add('Owls')
    const crows = await add('Crows')
    const own = await add('Home', 'own')
    await preparation().savePreparationNotes(owls, { text: 'owls' })
    await preparation().savePreparationNotes(own, { text: 'own' })
    await preparation().savePreparationNotes('gone', { text: 'gone' })
    for (const id of [crows, own, 'gone']) expect(await preparation().getPreparationNotes(id), id).toEqual({ text: '', answers: {} })
  })

  it('@spec DRAFT-024.S5 goes with its team', async () => {
    const owls = await add('Owls')
    const crows = await add('Crows')
    await preparation().savePreparationNotes(owls, { text: 'owls', answers: { ban: 'Zed' } })
    await preparation().savePreparationNotes(crows, { text: 'crows' })
    await teams().removeTeam(owls)
    expect(await preparation().getPreparationNotes(owls)).toEqual({ text: '', answers: {} })
    expect((await preparation().getPreparationNotes(crows)).text).toBe('crows')
    const db = new Database(join(world.keyFile, '..', 'planner.sqlite'), { readonly: true })
    expect(db.prepare('select team_id from team_preparation').all()).toEqual([{ team_id: crows }])
    db.close()
  })

  it('@spec DRAFT-023.S1 DRAFT-023.S2 DRAFT-023.S3 asks about both teams, and without one there is nothing to ask', async () => {
    const owls = await add('Owls')
    expect(await comparison().getPreparation(owls, [], true)).toBeNull()
    const own = await add('Home', 'own')
    expect(await comparison().getPreparation('gone', [], true)).toBeNull()
    expect(await comparison().getPreparation(own, [], true)).toBeNull()
    const page = (await comparison().getPreparation(owls, [], true))!
    expect(page).toMatchObject({ number: 1, fixture: { team: { id: owls }, games: [{ log: [] }] }, advice: { gone: [] } })
    expect(page.comparison).toBeTruthy()

    const saved = await matches().saveFixture({ id: null, teamId: owls, date: addDays(dayOf(world.now()), 2), league: 'alpine', withDraft: true, fearless: true })
    if (!saved.ok) throw new Error(saved.reason)
    await matches().saveGame(saved.id, { number: 1, first: 'us', result: 'won', log: [pick(266), pick(103, 'them'), { kind: 'ban', side: 'us', champion: 238 }], roles: {} })
    const after = (await comparison().getPreparation(owls, [], true))!
    expect(after.number).toBe(2)
    // The picks are gone, the ban is not.
    expect(after.advice.gone.map(({ id }) => id).sort((a, b) => a - b)).toEqual([103, 266])
  })

  it('@spec DRAFT-024.S4 takes no more than 10,000 characters, and an answer no more than 500', () => {
    const ok = (change: unknown) => preparationInputs.savePreparationNotes.safeParse(['id', change]).success
    // The field ends there. Two who wrote at the same time may have twice as much together, and one of them shortens it. spec: TEAM-007.S10
    expect([NOTES_LENGTH, ANSWER_LENGTH]).toEqual([10_000, 500])
    expect(ok({ text: 'x'.repeat(20_000) })).toBe(true)
    expect(ok({ text: 'x'.repeat(20_001) })).toBe(false)
    expect(ok({ answers: { ban: 'x'.repeat(1_000) } })).toBe(true)
    expect(ok({ answers: { ban: 'x'.repeat(1_001) } })).toBe(false)
    expect(ok({ answers: { other: 'x' } })).toBe(false)
    expect(ok({ more: 1 })).toBe(false)
    expect(preparationInputs.getPreparation.safeParse(['id', [], true]).success).toBe(true)
    expect(preparationInputs.getPreparation.safeParse(['id', []]).success).toBe(false)
  })
})

describe('answers of an earlier version', () => {
  const open = (file: string, migrations = 'drizzle'): Store => {
    const result = openStore(file, migrations)
    if (!result.ok) throw new Error(result.problem)
    return result.store
  }

  it('@spec DRAFT-017.S3 those of the newest game with answers stand with the team', async () => {
    const folder = mkdtempSync(join(tmpdir(), 'ltp-preparation-'))
    const file = join(folder, 'planner.sqlite')
    const older = join(folder, 'drizzle')
    cpSync('drizzle', older, { recursive: true })
    const journalFile = join(older, 'meta/_journal.json')
    const journal = JSON.parse(readFileSync(journalFile, 'utf8')) as { entries: unknown[] }
    writeFileSync(journalFile, JSON.stringify({ ...journal, entries: journal.entries.slice(0, 26) }))
    open(file, older).close()

    const db = new Database(file)
    expect(db.pragma('user_version', { simple: true })).toBe(26)
    for (const id of ['owls', 'crows', 'larks']) db.prepare(`insert into team (id, updated_at, kind, name, kept, whole_season) values (?, 1, 'enemy', ?, 0, 0)`).run(id, id)
    const fixture = db.prepare(`insert into fixture (id, updated_at, team_id, team_name, date, league, with_draft, fearless, lineup) values (?, 1, ?, 'x', ?, 'prime', 1, 1, '[]')`)
    const row = db.prepare(`insert into fixture_game (id, updated_at, fixture_id, number, first, log, roles, notes) values (?, 7, ?, ?, 'us', '[]', '{}', ?)`)
    fixture.run('old', 'owls', '2026-12-01')
    fixture.run('new', 'owls', '2026-12-20')
    fixture.run('newest', 'owls', '2026-12-30')
    fixture.run('c', 'crows', '2026-12-20')
    fixture.run('l', 'larks', '2026-12-20')
    fixture.run('archived', null, '2026-12-31')
    row.run('1', 'old', 1, '{"ban":"old"}')
    row.run('2', 'new', 1, '{"ban":"first game","pair":"x"}')
    row.run('3', 'new', 2, '{"ban":"second game","lose":"Ahri"}')
    // Newer, and nothing written in them.
    row.run('4', 'new', 3, '{}')
    row.run('5', 'newest', 1, '{"ban":"  "}')
    row.run('6', 'c', 1, 'broken')
    row.run('7', 'l', 1, '{}')
    row.run('8', 'archived', 1, '{"ban":"nobody"}')
    db.close()

    const store = open(file)
    expect(await store.preparation.notes('owls')).toEqual({ text: '', answers: { ban: 'second game', lose: 'Ahri' } })
    for (const id of ['crows', 'larks']) expect(await store.preparation.notes(id), id).toEqual({ text: '', answers: {} })
    expect((await store.fixtures.list()).find(({ id }) => id === 'new')!.games).toHaveLength(3)
    store.close()
  })
})
