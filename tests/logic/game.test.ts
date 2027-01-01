import Database from 'better-sqlite3'
import { dirname, join } from 'node:path'
import { gzipSync } from 'node:zlib'
import { beforeEach, describe, expect, it } from 'vitest'
import { formsOf, GAME_NUMBERS, GAME_VALUE_NAMES, hasLanes, opponentOf, placeOf, usualNumbers, valueOf, type GameNumber, type NumbersOfGame } from '../../src/core/game'
import { ROLES } from '../../src/core/match'
import { READ, pack, reduced } from '../../src/data/shared/forms'
import type { FakePlayer, GameOptions } from '../fakeRiot'
import { ALL_GAMES, createWorld, HOUR, KEY, type World } from './world'

const AHRI = 103
const ZED = 238

const none = Object.fromEntries(GAME_NUMBERS.map((name) => [name, 0])) as Record<GameNumber, number | null>
/** Ten players in their lanes. `of`: the numbers by Riot's number, from 1. */
const game = (of: Record<number, Partial<Record<GameNumber, number | null>>> = {}, seconds = 1_800): NumbersOfGame => ({
  seconds,
  players: Array.from({ length: 10 }, (_, i) => ({ number: i + 1, side: i < 5 ? 100 : 200, role: ROLES[i % 5]!, numbers: { ...none, ...of[i + 1] } })),
})
const first = ({ players }: NumbersOfGame) => players[0]!

describe('the values of a game', () => {
  it('@spec GAME-003.S2 in total, per minute and as the share of the team', () => {
    const one = game({ 1: { gold: 12_000 }, 2: { gold: 36_000 }, 6: { gold: 50_000 } })
    expect(formsOf('gold').map((form) => valueOf(one, first(one), 'gold', form))).toEqual([12_000, 400, 25])
    // What cannot be added up has one form only.
    expect(formsOf('kp')).toEqual(['total'])
    expect(formsOf('dead')).toEqual(['total'])
  })

  it('works out damage per gold and kill participation', () => {
    const one = game({ 1: { damage: 15_000, gold: 10_000, kills: 3, assists: 6 }, 2: { kills: 9 }, 6: { kills: 30 } })
    expect(valueOf(one, first(one), 'perGold')).toBe(1.5)
    expect(valueOf(one, first(one), 'kp')).toBe(75)
    // A team without a kill.
    expect(valueOf(game(), first(game()), 'kp')).toBe(0)
  })

  it('@spec GAME-002.S4 what is not known is never 0', () => {
    const one = game({ 1: { turrets: null, damage: null, gold: 10_000 }, 2: { gold: null } })
    expect(valueOf(one, first(one), 'turrets')).toBeNull()
    expect(valueOf(one, first(one), 'perGold')).toBeNull()
    expect(valueOf(one, first(one), 'gold', 'share')).toBeNull()
    expect(valueOf(one, first(one), 'gold')).toBe(10_000)
    expect(placeOf(one, first(one), 'gold')).toBeNull()
    // Nobody of the team has any: no share of nothing.
    expect(valueOf(one, first(one), 'help', 'share')).toBeNull()
  })

  it('@spec GAME-003.S1 1 is the highest number, and equal ones share a place', () => {
    const one = game({ 1: { deaths: 4 }, 2: { deaths: 9 }, 7: { deaths: 6 }, 8: { deaths: 4 } })
    expect(placeOf(one, first(one), 'deaths')).toBe(3)
    expect(placeOf(one, one.players[7]!, 'deaths')).toBe(3)
  })

  it('@spec GAME-003.S3 finds the lane opponent, and no lanes in ARAM', () => {
    const one = game()
    expect(opponentOf(one, first(one))?.number).toBe(6)
    expect(hasLanes(one)).toBe(true)
    const aram = { ...one, players: one.players.map((player) => ({ ...player, role: null })) }
    expect(hasLanes(aram)).toBe(false)
    expect(opponentOf(aram, first(aram))).toBeNull()
  })
})

describe('what is usual for me', () => {
  const games = (golds: number[]) => golds.map((gold) => ({ game: game({ 1: { gold }, 2: { gold: 10_000 } }, gold / 10), number: 1 }))

  it('@spec GAME-004.S1 GAME-004.S3 brings each game into the form first', () => {
    const { gold } = usualNumbers(games([10_000, 10_000, 10_000, 10_000, 30_000]))
    expect(gold.total).toEqual({ games: 5, value: 14_000 })
    // Each of them lasted so long that it is 600 gold per minute.
    expect(gold.minute!.value).toBeCloseTo(600)
    // Four times a half and once three quarters, not 70 of 120.
    expect(gold.share!.value).toBeCloseTo(55)
  })

  it('@spec GAME-004.S2 says nothing from fewer than five games with this value', () => {
    expect(usualNumbers(games([1, 2, 3, 4])).gold.total).toEqual({ games: 4, value: null })
    const some = games([10, 10, 10, 10, 10]).map((each, i) => (i ? each : { ...each, game: game({ 1: { gold: 10, turrets: null } }) }))
    expect(usualNumbers(some).turrets.total).toEqual({ games: 4, value: null })
  })
})

describe('a stored game', () => {
  let world: World
  let a: FakePlayer
  beforeEach(async () => {
    world = createWorld()
    a = world.riot.player('A')
    await world.service.submitKey(KEY)
    return () => world.close()
  })
  const SENT = {
    ...{ goldEarned: 13_000, totalDamageDealtToChampions: 26_000, damageDealtToTurrets: 4_000, damageDealtToObjectives: 9_500, totalDamageTaken: 16_000 },
    ...{ damageSelfMitigated: 9_000, timeCCingOthers: 19, wardsPlaced: 11, wardsKilled: 3, visionWardsBoughtInGame: 2, totalTimeSpentDead: 95 },
    ...{ totalHealsOnTeammates: 100, totalDamageShieldedOnTeammates: 50, challenges: { soloKills: 2, maxCsAdvantageOnLaneOpponent: 27 } },
  }
  const mid: GameOptions = { championId: AHRI, role: 'MIDDLE', minutes: 14, against: { MIDDLE: ZED }, kills: 9, deaths: 2, assists: 8, cs: 231, vision: 24, more: [SENT] }
  let hours = 0
  const play = (options: GameOptions = {}, who = [a]) => world.riot.play(who, { ...mid, startedAt: world.now() - ++hours * HOUR, ...options })
  const recent = async () => (await world.service.getOverview(ALL_GAMES, 100)).recent
  const newest = async () => (await world.service.getGame((await recent())[0]!.id))!

  it('@spec GAME-001.S1 GAME-002.S1 has all ten with names and numbers, and asks nobody', async () => {
    hours = 0
    play()
    await world.add('A#EUW')
    world.offline = true
    const before = world.riot.requests.length
    const shown = await newest()
    const me = shown.players.find(({ number }) => number === shown.me)!
    expect(shown).toMatchObject({ queue: 'solo', outcome: 'finished', seconds: 840 })
    expect(shown.players).toHaveLength(10)
    expect(me).toMatchObject({ name: 'A', champion: { id: AHRI, name: 'Ahri' }, role: 'MIDDLE' })
    expect(me.numbers).toEqual({
      ...{ gold: 13_000, cs: 231, csLead: 27, damage: 26_000, kills: 9, deaths: 2, assists: 8, soloKills: 2, dead: 95, turrets: 4_000, epics: 5_500 },
      ...{ taken: 16_000, blocked: 9_000, control: 19, vision: 24, wards: 11, cleared: 3, controlWards: 2, help: 150 },
    })
    expect(opponentOf(shown, me)!.champion).toEqual({ id: ZED, name: 'Zed' })
    expect(shown.won === me.side).toBe((await recent())[0]!.win)
    // The stand-in does not send these for the others.
    expect(shown.players.at(-1)!.numbers.turrets).toBeNull()
    expect(world.riot.requests).toHaveLength(before)
  })

  it('@spec GAME-004.S1 GAME-004.S4 GAME-004.S5 compares with the other counted games on the champion in the role', async () => {
    hours = 0
    const b = world.riot.player('B')
    play()
    for (let i = 0; i < 3; i++) play({ more: [{ ...SENT, goldEarned: 10_000 }] })
    for (let i = 0; i < 3; i++) play({ more: [{ ...SENT, goldEarned: 12_000 }] }, [b])
    // None of these count: another role, another champion, a remake.
    play({ role: 'TOP', more: [{ goldEarned: 1 }] })
    play({ championId: ZED, more: [{ goldEarned: 1 }] })
    play({ remake: true, more: [{ goldEarned: 1 }] })
    await world.add('A#EUW')
    await world.add('B#EUW')
    const { usual } = await newest()
    expect(usual!.gold.total).toEqual({ games: 6, value: 11_000 })
    expect(Object.keys(usual!)).toEqual(GAME_VALUE_NAMES)
    // Without B there are too few.
    const { accounts } = await world.service.getState()
    await world.service.selectAccounts(accounts.filter(({ name }) => name === 'A').map(({ id }) => id))
    expect((await newest()).usual!.gold.total).toEqual({ games: 3, value: null })
  })

  it('@spec GAME-004.S4 a game without my role is compared with none', async () => {
    hours = 0
    play({ role: '' })
    for (let i = 0; i < 6; i++) play()
    await world.add('A#EUW')
    expect((await newest()).usual).toBeNull()
  })

  it('@spec GAME-002.S3 GAME-002.S4 a shared copy keeps the numbers, and no name', () => {
    const id = play()
    const text = world.riot.matchText(id, KEY)
    const info = JSON.parse(reduced(text)).info
    expect(info.participants[0]).toMatchObject(SENT)
    expect(JSON.stringify(info)).not.toContain('riotIdGameName')
    // An app that reads it keeps the same.
    expect(JSON.parse(READ.match(pack(reduced(text)), world.now()).raw).info).toEqual(info)
  })

  it('@spec GAME-001.S6 GAME-002.S3 a stored copy with less says so, and one that cannot be read is none', async () => {
    hours = 0
    const id = play()
    await world.add('A#EUW')
    const row = (await recent())[0]!.id
    const answer = JSON.parse(world.riot.matchText(id, KEY))
    for (const player of answer.info.participants) for (const name of ['riotIdGameName', 'damageDealtToTurrets', 'challenges']) delete player[name]
    const write = (body: Buffer) => {
      const db = new Database(join(dirname(world.keyFile), 'planner.sqlite'))
      db.prepare('update match_raw set body = ?').run(body)
      db.close()
    }
    write(gzipSync(JSON.stringify(answer)))
    const shown = (await world.service.getGame(row))!
    const me = shown.players.find(({ number }) => number === shown.me)!
    expect(me).toMatchObject({ name: null, numbers: { turrets: null, epics: null, soloKills: null, csLead: null, gold: 13_000 } })
    write(Buffer.from('broken'))
    expect(await world.service.getGame(row)).toBeNull()
    expect(await world.service.getGame('nobody')).toBeNull()
  })
})
