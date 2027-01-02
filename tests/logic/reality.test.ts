// The reality check: its sums, its sentences, and working it out. spec: REAL
import Database from 'better-sqlite3'
import { gzipSync } from 'node:zlib'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { comparisonsOf, createSums, durationParts, hoursOf, lifeOf, playMode, REALITY_NAMES, resultOf, SCALES, sentenceOf, SENTENCES, sizeOf, type PlayedGame, type RealityName, type SentenceName } from '../../src/core/reality'
import { figureOf, pictured, questionMark, shares, squareOf, squaresOf, towerOf, weekOf } from '../../src/core/realityPictures'
import { createReality } from '../../src/main/reality'
import de from '../../src/ui/i18n/de.reality.json' with { type: 'json' }
import en from '../../src/ui/i18n/en.reality.json' with { type: 'json' }
import type { NormalsState } from '../../src/core/types'
import type { FakePlayer, GameOptions } from '../fakeRiot'
import { createWorld, HOUR, KEY, MINUTE, type World } from './world'

const TEXTS: Record<string, Record<string, string>> = { en, de }

describe('the sums', () => {
  type Player = Partial<PlayedGame['players'][number]> & { account: string }
  type Game = Partial<Omit<PlayedGame, 'players'>> & Pick<PlayedGame, 'startedAt' | 'seconds'> & { players: Player[] }
  const azir = { id: 268, name: 'Azir' }
  const game = ({ players, ...rest }: Game): PlayedGame => ({ id: 'EUW1_1', mode: 'solo', people: [], ...rest, players: players.map((player) => ({ champion: azir, win: true, ...player })) })
  const keptOf = (...games: Game[]) => {
    const sums = createSums()
    games.forEach((each) => sums.add(game(each)))
    return sums.result(5)!
  }
  const chosenOf = (chosen: string[], ...games: Game[]) => {
    const result = resultOf(keptOf(...games), chosen)
    if (!result) return null
    const { at, games: played, since, numbers } = result
    return { at, games: played, since, ...Object.fromEntries(numbers.map(({ name, ...number }) => [name, number])) } as Record<string, unknown>
  }
  const sumsOf = (...games: Game[]) => chosenOf(['birke', 'buche'], ...games)!
  const two = [
    { startedAt: 200, seconds: 30 * 60, players: [{ account: 'birke', deaths: 4 }] },
    { startedAt: 100, seconds: 45 * 60, players: [{ account: 'birke', deaths: 9 }, { account: 'buche', deaths: 2 }] },
  ]

  it('@spec REAL-002.S1 REAL-002.S3 a game of two own accounts counts its time once and everything else twice', () => {
    const found = sumsOf(...two)
    expect(found).toEqual({
      ...{ at: 5, games: 2, since: 100 },
      time: { sum: 75 * 60, most: 45 * 60, games: 2 },
      // The most of one player, not of both together.
      deaths: { sum: 15, most: 9, games: 2 },
    })
  })

  it('@spec REAL-002.S4 a number that Riot did not send adds nothing, and one it never sent is not there', () => {
    const found = sumsOf(
      { startedAt: 1, seconds: 60, players: [{ account: 'birke', pings: 7, kills: 0 }] },
      { startedAt: 2, seconds: 60, players: [{ account: 'birke', pings: undefined, kills: 3 }] },
    )
    expect(found.pings).toEqual({ sum: 7, most: 7, games: 1 })
    expect(found.kills).toEqual({ sum: 3, most: 3, games: 2 })
    expect(found).not.toHaveProperty('gold')
  })

  it('@spec REAL-002.S9 the time spent dead in Arena is left out, and everything else of it counts', () => {
    const arena = { mode: 'arena' as const, startedAt: 2, seconds: 20 * 60, players: [{ account: 'birke', dead: 65 * 60, deaths: 9 }] }
    const found = sumsOf({ startedAt: 1, seconds: 30 * 60, players: [{ account: 'birke', dead: 90, deaths: 2 }] }, arena)
    expect(found).toMatchObject({ dead: { sum: 90, most: 90, games: 1 }, deaths: { sum: 11, most: 9, games: 2 }, time: { sum: 50 * 60 } })
    expect(sumsOf(arena)).not.toHaveProperty('dead')
  })

  it('@spec REAL-002.S6 one account alone has its own numbers, also from a game in which both played', () => {
    expect(chosenOf(['buche'], ...two)).toEqual({ at: 5, games: 1, since: 100, time: { sum: 45 * 60, most: 45 * 60, games: 1 }, deaths: { sum: 2, most: 2, games: 1 } })
    expect(chosenOf(['birke'], ...two)).toMatchObject({ games: 2, time: { sum: 75 * 60 }, deaths: { sum: 13, most: 9, games: 2 } })
  })

  it('@spec REAL-002.S7 a chosen account without a game adds nothing, and with none that has one there is no result', () => {
    expect(chosenOf(['buche', 'ahorn'], ...two)).toEqual(chosenOf(['buche'], ...two))
    expect(chosenOf(['ahorn'], ...two)).toBeNull()
    expect(chosenOf([], ...two)).toBeNull()
  })

  it('@spec REAL-001.S9 games of the same accounts are kept together, whatever their order', () => {
    const swapped = { ...two[1]!, players: two[1]!.players.toReversed() }
    expect(keptOf(...two, two[1]!, swapped).groups.map(({ games }) => games)).toEqual([1, 3])
  })

  it('without a game there is no result', () => expect(createSums().result(1)).toBeNull())

  it('@spec REAL-002.S5 a duration has the two largest units that are not zero', () => {
    const minute = 60
    const day = 24 * 60 * minute
    expect(durationParts(75 * minute)).toEqual([['hours', 1], ['minutes', 15]])
    expect(durationParts(3 * day + 5 * 60 * minute + 12 * minute)).toEqual([['days', 3], ['hours', 5]])
    expect(durationParts(3 * day + 12 * minute + 59)).toEqual([['days', 3], ['minutes', 12]])
    expect(durationParts(2 * day)).toEqual([['days', 2]])
    expect(durationParts(59)).toEqual([])
  })
})

describe('the chapters', () => {
  type Player = Partial<PlayedGame['players'][number]> & { account: string }
  const [azir, lux, jinx] = [{ id: 268, name: 'Azir' }, { id: 99, name: 'Lux' }, { id: 222, name: 'Jinx' }]
  const at = (day: number, hour: number, minute = 0) => new Date(2026, 5, day, hour, minute).getTime()
  const game = (startedAt: number, minutes: number, players: Player[], more: Partial<PlayedGame> = {}): PlayedGame => ({
    ...{ id: `EUW1_${startedAt}`, mode: 'solo', startedAt, seconds: minutes * 60, people: [] },
    ...more,
    players: players.map((player) => ({ champion: azir, win: true, ...player })),
  })
  const resultFor = (chosen: string[], games: PlayedGame[], mastery: Record<string, number> = {}) => {
    const sums = createSums()
    games.forEach(sums.add)
    // As it is kept.
    return resultOf(JSON.parse(JSON.stringify(sums.result(5, mastery))), chosen)!
  }
  const birke = [{ account: 'birke' }]

  it('@spec REAL-006.S1 REAL-002.S8 every game has its mode, and one without a game is left out', () => {
    const modeOf = (queueId: number, tournament = false, place: number | null = null) => playMode({ queueId, tournament, place })
    expect([420, 440, 710, 700, 400, 450, 1700, 900, 0, 9_999].map((queue) => modeOf(queue))).toEqual(['solo', 'flex', 'team', 'team', 'normal', 'aram', 'arena', 'other', 'other', 'other'])
    expect([modeOf(0, true), modeOf(9_999, false, 3)]).toEqual(['team', 'arena'])
    const { modes } = resultFor(['birke'], [game(at(1, 9), 20, birke, { mode: 'aram' }), game(at(1, 12), 30, birke), game(at(1, 15), 25, birke, { mode: 'aram' })])
    expect(modes).toEqual([{ mode: 'solo', games: 1, seconds: 1_800 }, { mode: 'aram', games: 2, seconds: 2_700 }])
  })

  it('@spec REAL-006.S2 a square is ten minutes, an hour or ten hours, and together they are the whole time', () => {
    const hour = 3_600
    expect([1, 59.9, 60, 1_800, 1_801].map((hours) => squareOf(hours * hour))).toEqual([600, 600, hour, hour, 10 * hour])
    const modes = (['solo', 'flex', 'aram'] as const).map((mode) => ({ mode, games: 1, seconds: 30.4 * hour }))
    // 91.2 hours: each alone would be rounded down.
    expect(squaresOf(modes, hour).map(({ squares }) => squares)).toEqual([30, 31, 30])
  })

  it('@spec REAL-007.S1 the area of each champion is its share of the hours, and the small ones are counted with the others', () => {
    const boxes = shares([50, 30, 15, 5], 2.4)
    expect(boxes.map(({ w, h }) => Math.round(w * h) / 100)).toEqual([50, 30, 15, 5])
    // None of them is a strip.
    for (const { w, h } of shares([187, 77, 61, 51, 45, 41, 36, 34, 32], 2.4)) expect(Math.max((w * 2.4) / h, h / (w * 2.4))).toBeLessThan(2.1)
    for (const { x, y, w, h } of boxes) expect([x >= 0, y >= 0, x + w <= 100.001, y + h <= 100.001]).toEqual([true, true, true, true])
    const games = Array.from({ length: 12 }, (_, i) => game(at(1 + i, 12), i === 0 ? 300 : 30 - i * 2, [{ account: 'birke', champion: { id: i, name: `C${i}` } }]))
    const result = resultFor(['birke'], games)
    expect([result.champions.length, result.champions[0]!.champion.id, result.otherChampions]).toEqual([9, 0, { champions: 3, seconds: (12 + 10 + 8) * 60 }])
    const { shown, others } = pictured(result)
    expect(shown.length + others.champions).toBe(12)
    expect(shown.length).toBeLessThan(9)
    expect([...shown, others].reduce((sum, { seconds }) => sum + seconds, 0)).toBe(games.reduce((sum, { seconds }) => sum + seconds, 0))
  })

  it('@spec REAL-007.S2 the last four pentas are kept, the newest first', () => {
    const games = [3, 1, 5, 2, 4].map((day) => game(at(day, 12), 30, [{ account: 'birke', pentas: 1 }]))
    const { pentas } = resultFor(['birke'], [...games, game(at(9, 12), 30, [{ account: 'birke', pentas: 0 }])])
    expect(pentas.map(({ startedAt }) => new Date(startedAt).getDate())).toEqual([5, 4, 3, 2])
  })

  it('@spec REAL-007.S4 the tower has a metre for each Long Sword, and up to four landmarks at the same scale that are apart', () => {
    for (const gold of [0, 300, 12_000, 600_000, 3_000_000, 15_190_000, 60_000_000]) {
      const { metres, marks } = towerOf(gold)
      expect(metres).toBe(Math.floor(gold / 350))
      expect(marks.length).toBeLessThanOrEqual(4)
      marks.forEach((mark, i) => {
        expect(mark.share).toBeCloseTo(mark.metres / metres)
        expect(mark.share).toBeLessThanOrEqual(1)
        if (i > 0) expect(marks[i - 1]!.share - mark.share).toBeGreaterThanOrEqual(0.075)
      })
    }
    expect(towerOf(12_000).marks.map(({ name }) => name)).toEqual(['giraffe'])
    expect(towerOf(15_190_000)).toMatchObject({ metres: 43_400, marks: [{ name: 'jump' }, { name: 'airliner' }, { name: 'matterhorn' }] })
  })

  it('@spec REAL-007.S5 a figure stands for a round number, so that there are never too many', () => {
    expect([1, 1_500, 1_501, 3_001, 7_501, 15_001, 70_000].map((count) => figureOf(count, 1_500))).toEqual([1, 1, 2, 5, 10, 20, 50])
    for (const count of [1, 2, 7, 40, 311, 480]) {
      const { places } = questionMark(count)
      expect(new Set(places.map(String)).size, String(count)).toBe(count)
      for (const [x, y] of places) expect([x > 0, x < 100, y > 0, y < 150]).toEqual([true, true, true, true])
    }
  })

  it('@spec REAL-008.S1 a game is divided among the hours it was played in, by the clock of the PC', () => {
    // 1 June 2026 is a Monday.
    expect(hoursOf(at(1, 20, 50), 30 * 60)).toEqual([[20, 600], [21, 1_200]])
    // Over midnight from Sunday to Monday.
    expect(hoursOf(at(7, 23, 30), 45 * 60)).toEqual([[6 * 24 + 23, 1_800], [0, 900]])
  })

  it('@spec REAL-008.S2 REAL-008.S3 REAL-008.S4 the hour, the biggest day, the longest row of days and the night shift', () => {
    const days = [1, 2, 3, 3, 3, 6, 8, 9]
    const games = days.map((day, i) => game(at(day, 20) + i * 60_000, 30, birke))
    const night = [game(at(20, 0, 30), 30, birke), game(at(21, 4, 59), 30, birke), game(at(22, 5), 30, birke)]
    const result = resultFor(['birke'], [...games, ...night])
    expect(result.days).toEqual({ played: 9, most: { day: '2026-06-03', games: 3, seconds: 90 * 60 }, longestRun: 3 })
    expect(result.night).toBe(2)
    const few = weekOf(result)
    // Wednesday evening.
    expect([few.parts, few.days.map((row) => row.length), few.top]).toEqual([4, Array(7).fill(4), { day: 2, part: 3, seconds: 5_400 }])
    const many = weekOf({ ...result, games: 50 })
    expect([many.parts, many.top]).toEqual([24, { day: 2, part: 20, seconds: 5_400 }])
  })

  it('@spec REAL-009.S1 REAL-009.S2 REAL-002.S6 people are counted over all games of the chosen accounts', () => {
    const games = [
      ...Array.from({ length: 10 }, (_, i) => game(at(1 + i, 12), 30, birke, { people: ['a', `x${i}`] })),
      game(at(12, 12), 30, [...birke, { account: 'buche' }], { people: ['x0', 'b'] }),
      game(at(13, 12), 30, [{ account: 'buche' }], { people: ['a', 'c'] }),
      game(at(14, 12), 30, [{ account: 'buche' }]),
    ]
    expect(resultFor(['birke', 'buche'], games).people).toEqual({ met: 13, again: 2, often: 1, most: 11 })
    expect(resultFor(['buche'], games).people).toEqual({ met: 4, again: 0, often: 0, most: 1 })
    expect(resultFor(['birke'], [game(at(1, 12), 30, birke)]).people).toBeNull()
  })

  it('@spec REAL-010 REAL-010.S2 REAL-010.S3 the best game of each kind, and the deaths only of one that was won', () => {
    const games = [
      game(at(1, 12), 50, [{ account: 'birke', kills: 3, deaths: 9, assists: 4, pings: 0 }]),
      game(at(2, 12), 30, [{ account: 'birke', champion: lux, kills: 21, deaths: 12, win: false }], { mode: 'flex' }),
      game(at(3, 12), 20, [{ account: 'birke', champion: jinx, deaths: 15 }], { mode: 'arena' }),
    ]
    const { best } = resultFor(['birke'], games)
    expect(best.map(({ name, value, champion, mode }) => [name, value, champion.name, mode])).toEqual([['time', 3_000, 'Azir', 'solo'], ['kills', 21, 'Lux', 'flex'], ['deaths', 9, 'Azir', 'solo']])
    expect(best[0]).toMatchObject({ match: games[0]!.id, startedAt: at(1, 12), score: { kills: 3, deaths: 9, assists: 4 } })
  })

  it('@spec REAL-011.S1 REAL-011.S3 the guess from the mastery points, only when it is clearly more than what is known', () => {
    expect(lifeOf(600_000, 100, 100 * 1_800)).toEqual({ points: 600_000, games: 1_000, seconds: 500 * 3_600 })
    expect(lifeOf(0, 100, 100 * 1_800)).toBeNull()
    expect([lifeOf(65_900, 100, 100 * 1_800), lifeOf(66_100, 100, 100 * 1_800)?.games]).toEqual([null, 110])
    // Of the chosen accounts only.
    const games = [game(at(1, 12), 30, [...birke, { account: 'buche' }])]
    const points = { birke: 6_000, buche: 60_000 }
    expect([['birke'], ['birke', 'buche'], ['buche']].map((chosen) => resultFor(chosen, games, points).life?.games)).toEqual([10, 110, 100])
  })
})

describe('the sentences', () => {
  const keys = (name: SentenceName) => SCALES[name].sizes.flatMap((_, size) => Array.from({ length: SENTENCES }, (_, i) => `reality.${name}.${size}.${i}`))
  const TOLD = Object.keys(SCALES) as SentenceName[]
  const all = TOLD.flatMap(keys)
  const gaps = (text: string) => [...text.matchAll(/{{(\w+)}}/g)].map(([, gap]) => gap!)

  it('@spec REAL-003.S1 REAL-003.S5 every number has at least three sizes with two sentences each, in both languages', () => {
    for (const name of TOLD) {
      const { sizes } = SCALES[name]
      expect(sizes.length, name).toBeGreaterThanOrEqual(3)
      expect(sizes, name).toEqual(sizes.toSorted((a, b) => a - b))
      expect(sizes[0], name).toBe(0)
    }
    expect(SENTENCES).toBeGreaterThanOrEqual(2)
    for (const [language, texts] of Object.entries(TEXTS)) {
      const written = Object.keys(texts).filter((key) => /^reality\.\w+\.\d+\.\d+$/.test(key))
      expect(written.toSorted(), language).toEqual(all.toSorted())
      // No joke twice.
      expect(new Set(all.map((key) => texts[key])).size, language).toBe(all.length)
      for (const name of REALITY_NAMES) expect(texts[`reality.${name}`], `${language} ${name}`).toBeTruthy()
    }
    for (const key of all) expect(TEXTS.de![key], key).not.toBe(TEXTS.en![key])
  })

  it('@spec REAL-003.S1 REAL-003.S2 the size decides which, and the time of the click which of them', () => {
    expect([0, 999, 1_000, 7_499, 7_500, 90_000].map((deaths) => sizeOf('deaths', deaths))).toEqual([0, 0, 1, 1, 2, 2])
    const at = 1_798_500_000_000
    expect(sentenceOf('deaths', 1_200, at)).toBe(sentenceOf('deaths', 1_201, at))
    for (const name of TOLD) {
      const clicks = Array.from({ length: 100 }, (_, i) => sentenceOf(name, 0, at + i * 61_337))
      expect(new Set(clicks), name).toEqual(new Set([`reality.${name}.0.0`, `reality.${name}.0.1`]))
    }
    // One click does not choose the same place everywhere.
    expect(new Set(REALITY_NAMES.map((name) => sentenceOf(name, 0, at).at(-1))).size).toBe(2)
  })

  it('@spec REAL-003.S3 what a sentence compares is worked out from the number', () => {
    const hour = 3_600
    // 115 hours: 14 days of 8 hours are 112 hours, and 57 films are 114.
    expect(comparisonsOf('time', 115 * hour)).toMatchObject({ workDays: 14, films: 57 })
    // 650 hours: 16 weeks of 40 hours are 640, and 4 trips of 144 hours are 576.
    expect(comparisonsOf('time', 650 * hour)).toMatchObject({ workWeeks: 16, moon: 4 })
    expect(comparisonsOf('dead', 12.5 * hour)).toMatchObject({ eggs: 125 })
    expect(comparisonsOf('dead', 81 * hour)).toMatchObject({ workDays: 10 })
    expect(comparisonsOf('deaths', 1_203)).toEqual({ gold: 360_900, aces: 240 })
    expect(comparisonsOf('kills', 1_999)).toEqual({ gold: 599_700, aces: 399 })
    expect([comparisonsOf('doubles', 742), comparisonsOf('triples', 96), comparisonsOf('pentas', 3)]).toEqual([{ kills: 1_484 }, { kills: 288 }, { kills: 15 }])
    expect(comparisonsOf('turrets', 230)).toEqual({ teams: 20 })
    expect(comparisonsOf('gold', 3_000_100)).toEqual({ wards: 40_001, swords: 8_571 })
    expect(comparisonsOf('minions', 30_005)).toEqual({ waves: 5_000 })
    expect(comparisonsOf('damage', 4_003_000)).toEqual({ bars: 2_001 })
    // 16,000 × 90 seconds are 400 hours.
    expect(comparisonsOf('wards', 16_000)).toEqual({ hours: 400, days: 16 })
    expect(comparisonsOf('controlWards', 401)).toEqual({ gold: 30_075 })
    expect(comparisonsOf('pings', 6_113)).toEqual({ minutes: 101, pages: 3 })
    // 12 in an hour.
    expect(comparisonsOf('flash', 3_000)).toEqual({ days: 10 })
    expect(comparisonsOf('people', 10_260)).toEqual({ buses: 205 })
  })

  it('@spec REAL-003.S3 every gap is filled, and from the smallest number of its size on there are at least two', () => {
    for (const [language, texts] of Object.entries(TEXTS)) {
      for (const name of TOLD) {
        SCALES[name].sizes.forEach((from, size) => {
          for (let i = 0; i < SENTENCES; i++) {
            const key = `reality.${name}.${size}.${i}`
            for (const gap of gaps(texts[key]!)) expect(comparisonsOf(name, from)[gap], `${language} ${key} ${gap}`).toBeGreaterThanOrEqual(2)
          }
        })
      }
    }
    // Nothing is worked out for no sentence.
    for (const name of TOLD) {
      const used = keys(name).flatMap((key) => gaps(en[key as keyof typeof en]))
      expect(new Set(used), name).toEqual(new Set(Object.keys(SCALES[name].comparisons ?? {})))
    }
  })

  it('@spec REAL-003.S6 nothing says that it was too much, that the time was lost, or what could have been done instead', () => {
    const never = {
      en: /too (much|many|long)|wast(e|ed|ing)|(could|should) have (been|learn\w*|done|made|read)|\bregret|\blost (time|hours|days)|no longer a hobby|uncomfortabl|\binstead\b|take a break|play less/i,
      de: /(?<!einer )\bzu (viel|viele|lange|oft)\b|verschwend|vergeudet|verlorene (zeit|stunden)|hättest du|stattdessen|\bbereu|kein hobby|unangenehm|mach(e)? (eine|mal) pause|spiel(e)? weniger/i,
    }
    for (const [language, texts] of Object.entries(TEXTS)) for (const [key, text] of Object.entries(texts)) expect(text, key).not.toMatch(never[language as 'en' | 'de'])
  })

  it('@spec REAL-003.S4 short, and nothing about the body, illness, origin, other people, or a real name', () => {
    const never = {
      en: /\b(fat|weight|eyes?|sleep|tired|old|ugly|sick|ill|disease|doctor|therap\w*|addict\w*|blind|deaf|crazy|insane|stupid|idiots?|mother|father|parents|wife|husband|girlfriend|boyfriend|friends?|jungler|supporter|country|nation\w*|riot|apple|google|amazon|netflix|tiktok)\b/i,
      de: /\b(dick|gewicht|augen|schlaf\w*|müde|alt|hässlich|krank\w*|arzt|therap\w*|süchtig|sucht|blind|taub|verrückt|dumm|idiot\w*|mutter|vater|eltern|frau|mann|freund\w*|jungler|supporter|land|nation\w*|riot|apple|google|amazon|netflix|tiktok)\b/i,
    }
    for (const [language, texts] of Object.entries(TEXTS)) {
      for (const key of all) {
        const text = texts[key]!
        expect(text, key).not.toMatch(never[language as 'en' | 'de'])
        expect(text, key).not.toMatch(/—|–|ß|!/)
        expect(text.length, key).toBeLessThanOrEqual(125)
      }
    }
  })
})

describe('working it out', () => {
  let world: World
  let check: ReturnType<typeof createReality>
  let birke: FakePlayer
  let buche: FakePlayer
  /** Every state the pages were told about. */
  let seen: Awaited<ReturnType<typeof check.getReality>>['working'][]

  const start = () =>
    createReality({
      more: async () => MORE,
      store: world.store,
      clock: {
        now: world.now,
        async wait(_ms, signal) {
          await new Promise((done) => setTimeout(done))
          signal?.throwIfAborted()
        },
      },
      changed: () => void check.getReality().then(({ working }) => seen.push(working)),
      changedOften: () => void check.getReality().then(({ working }) => seen.push(working)),
    })
  const MORE: NormalsState = { state: 'offer', waiting: false, hasKey: true, loaded: 0, expected: 0, doneAt: null, listing: false, next: { games: 100, ms: 1 } }
  /** Everything about a game that a sentence stands beside. */
  const ALL = {
    ...{ totalTimeSpentDead: 100, doubleKills: 4, tripleKills: 3, quadraKills: 2, pentaKills: 1, turretKills: 5, goldEarned: 12_000 },
    ...{ totalDamageDealtToChampions: 20_000, wardsPlaced: 10, visionWardsBoughtInGame: 2, objectivesStolen: 1, enemyMissingPings: 8 },
    ...{ spell1Casts: 90, spell2Casts: 60, spell3Casts: 50, spell4Casts: 10, summoner1Id: 4, summoner1Casts: 3, summoner2Id: 14, summoner2Casts: 5 },
    ...{ onMyWayPings: 7, getBackPings: 6, assistMePings: 2 },
    challenges: { soloKills: 2, outnumberedKills: 3, survivedSingleDigitHpCount: 1, skillshotsDodged: 40, skillshotsHit: 30 },
    gameEndedInSurrender: false,
  }
  const play = (options: GameOptions = {}, players = [birke]) => world.riot.play(players, { startedAt: world.now() - HOUR, more: players.map(() => ALL), ...options })
  async function workOut() {
    await check.workOutReality()
    while ((await check.getReality()).working) await new Promise((done) => setTimeout(done))
    return check.getReality()
  }
  const sum = ({ result }: Awaited<ReturnType<typeof workOut>>, name: RealityName) => result!.numbers.find((number) => number.name === name)?.sum
  const database = () => new Database(world.keyFile.replace('riot-key.bin', 'planner.sqlite'))

  beforeEach(async () => {
    world = createWorld()
    seen = []
    await world.service.submitKey(KEY)
    birke = world.riot.player('Birke')
    buche = world.riot.player('Buche')
    check = start()
  })
  afterEach(async () => {
    await check.stop()
    await world.close()
  })

  it('@spec REAL-002 every number comes from its own place in the answer of Riot', async () => {
    play({ minutes: 30, kills: 6, deaths: 7, assists: 9, cs: 180 })
    play({ minutes: 40, kills: 1, deaths: 2, assists: 3, cs: 200, win: false, more: [{ ...ALL, totalTimeSpentDead: 260, gameEndedInSurrender: true }] })
    // Won, because the others gave up.
    play({ minutes: 20, kills: 0, deaths: 0, assists: 0, cs: 100, more: [{ ...ALL, gameEndedInSurrender: true }] })
    await world.add('Birke#EUW')
    const { result } = await workOut()
    expect(result!.games).toBe(3)
    expect(result!.numbers.map(({ name, sum, most }) => [name, sum, most])).toEqual([
      ...[['time', 5_400, 2_400], ['dead', 460, 260], ['deaths', 9, 7], ['kills', 7, 6], ['assists', 12, null]],
      ...[['doubles', 12, null], ['triples', 9, null], ['quadras', 6, null], ['pentas', 3, null], ['soloKills', 6, null], ['turrets', 15, 5]],
      ...[['gold', 36_000, 12_000], ['minions', 480, 200], ['damage', 60_000, 20_000]],
      ...[['casts', 630, 210], ['flash', 9, null], ['dodged', 120, null], ['wards', 30, null]],
      ...[['controlWards', 6, null], ['stolen', 3, null], ['pings', 24, 8], ['surrendered', 1, null]],
      // Of one chapter only.
      ...[['q', 270, 90], ['w', 180, null], ['e', 150, null], ['r', 30, null], ['d', 9, null], ['f', 15, null], ['hit', 90, null]],
      ...[['outnumbered', 9, null], ['narrow', 3, null], ['onMyWay', 21, null], ['getBack', 18, null], ['assistMe', 6, null]],
    ])
  })

  it('@spec REAL-002.S1 REAL-002.S2 REAL-002.S3 the click reads all own accounts, ticked or not, and nothing else', async () => {
    const stranger = world.riot.player('Stranger')
    play({ minutes: 30 })
    play({ minutes: 45 }, [buche])
    play({ minutes: 60, remake: true })
    play({ minutes: 60, result: 'Abort_Unexpected' })
    play({ minutes: 50 }, [stranger])
    const [first, second] = await world.add('Birke#EUW', 'Buche#EUW')
    await world.service.selectAccounts([])
    // As the loader of the teams does it.
    const id = await world.store.addAccount({ name: 'Stranger', tag: 'EUW', region: 'euw1', puuid: world.riot.puuid(stranger, KEY) }, world.now())
    await world.update()
    await world.store.changeAccount(id, { own: false }, world.now())
    expect(await world.store.storedMatches([id])).toEqual(new Map([[id, 1]]))
    expect(await workOut()).toMatchObject({ games: 2, worked: true, result: null })
    // Ticked afterwards, both are there without another click.
    await world.service.selectAccounts([first!, second!])
    const found = await check.getReality()
    expect([found.games, sum(found, 'time')]).toEqual([2, 75 * 60])

    play({ minutes: 20 }, [birke, buche])
    await world.update()
    const both = await workOut()
    expect([both.games, sum(both, 'time'), sum(both, 'gold')]).toEqual([3, 95 * 60, 4 * 12_000])

    // An account that was removed leaves these numbers like all others.
    await world.service.removeAccount(second!)
    expect(sum(await workOut(), 'time')).toBe(50 * 60)
  })

  it('@spec REAL-009.S4 what is kept holds fingerprints of the people, and no name and no id of anybody', async () => {
    play()
    play({}, [birke, buche])
    await world.add('Birke#EUW')
    expect((await workOut()).result!.people).toMatchObject({ met: 10 })
    const kept = (await world.store.reality.last())!.result
    const people = kept.groups.flatMap((group) => Object.keys(group.people))
    expect(new Set(people).size).toBe(10)
    for (const person of people) expect(person).toMatch(/^[\w-]{8}$/)
    expect(JSON.stringify(kept)).not.toMatch(/stranger|buche|birke/i)
  })

  it('@spec REAL-001.S1 REAL-001.S3 REAL-001.S4 it changes with a click only, and says how many games are new', async () => {
    play({ startedAt: world.now() - 50 * HOUR })
    play({ startedAt: world.now() - 90 * HOUR })
    const [, second] = await world.add('Birke#EUW', 'Buche#EUW')
    const names = { own: 2, ticked: ['Birke', 'Buche'] }
    expect(await check.getReality()).toEqual({ games: 2, fresh: 0, worked: false, ...names, result: null, working: null, failed: false, more: MORE })
    const oldest = world.now()
    const first = await workOut()
    expect(first).toMatchObject({ games: 2, fresh: 0, result: { at: oldest, games: 2 } })
    expect(first.result!.since).toBeLessThan(oldest - 90 * HOUR)

    world.pass(MINUTE)
    play()
    play({}, [buche])
    play({}, [buche])
    await world.update()
    expect(await check.getReality()).toEqual({ ...first, games: 5, fresh: 3 })
    // Those of a removed account are not new, and do not hide the one that is.
    await world.service.removeAccount(second!)
    const after = { ...first, own: 1, ticked: ['Birke'], games: 3, fresh: 1 }
    expect(await check.getReality()).toEqual(after)

    await check.stop()
    await world.restart()
    check = start()
    expect(await check.getReality()).toEqual(after)
    world.pass(MINUTE)
    const next = await workOut()
    expect(next).toMatchObject({ fresh: 0, result: { games: 3 } })
    expect(next.result!.at).toBeGreaterThan(first.result!.at)
  })

  it('@spec REAL-001.S2 REAL-001.S9 REAL-002.S1 REAL-002.S3 REAL-002.S6 REAL-002.S7 the ticks choose the numbers at once, without a new click', async () => {
    play({ minutes: 30, startedAt: world.now() - 50 * HOUR })
    play({ minutes: 45, startedAt: world.now() - 40 * HOUR }, [birke, buche])
    world.riot.player('Ahorn')
    const [first, second, third] = await world.add('Birke#EUW', 'Buche#EUW', 'Ahorn#EUW')
    const all = await workOut()
    expect(all).toMatchObject({ own: 3, ticked: ['Birke', 'Buche', 'Ahorn'], result: { games: 2 } })
    expect([sum(all, 'time'), sum(all, 'gold')]).toEqual([75 * 60, 3 * 12_000])

    const choose = async (...ids: string[]) => {
      await world.service.selectAccounts(ids)
      return check.getReality()
    }
    const one = await choose(second!)
    expect(one).toMatchObject({ own: 3, ticked: ['Buche'], worked: true, result: { at: all.result!.at, games: 1 } })
    expect([sum(one, 'time'), sum(one, 'gold')]).toEqual([45 * 60, 12_000])
    expect(one.result!.since).toBeGreaterThan(all.result!.since)
    expect(await choose(second!, third!)).toEqual({ ...one, ticked: ['Buche', 'Ahorn'] })
    expect(await choose(third!)).toEqual({ ...one, ticked: ['Ahorn'], result: null })
    // Without an account there is nothing to load either.
    expect(await choose()).toEqual({ ...one, ticked: [], result: null, more: null })
    expect(await choose(first!, second!, third!)).toEqual(all)
  })

  it('@spec REAL-004.S3 two accounts with the same name have their tags', async () => {
    world.riot.player('Birke', 'NA1')
    await world.add('Birke#EUW', 'Buche#EUW', 'Birke#NA1')
    expect((await check.getReality()).ticked).toEqual(['Birke#EUW', 'Buche', 'Birke#NA1'])
  })

  it('@spec REAL-001.S10 a result of an older version is like none', async () => {
    play()
    await world.add('Birke#EUW')
    await workOut()
    const db = database()
    const old = { at: world.now(), games: 1, since: 1, numbers: [{ name: 'time', sum: 1, most: 1, games: 1 }] }
    db.prepare('update reality set result = ?').run(JSON.stringify(old))
    db.close()
    expect(await check.getReality()).toMatchObject({ worked: false, result: null, fresh: 0 })
  })

  it('@spec REAL-001.S5 it says how far it is, a second click changes nothing, and closing the data ends it', async () => {
    for (let i = 0; i < 18; i++) play()
    await world.add('Birke#EUW')
    await check.workOutReality()
    await check.workOutReality()
    while ((await check.getReality()).working) await new Promise((done) => setTimeout(done))
    const all = 18
    expect(seen).toEqual([...[0, 5, 10, 15].map((done) => ({ done, all })), null])

    const { result } = await check.getReality()
    world.pass(MINUTE)
    await check.workOutReality()
    await check.stop()
    expect(await check.getReality()).toMatchObject({ result, working: null, failed: false })
    // The data is closed after this, so nothing may begin again.
    await check.workOutReality()
    expect((await check.getReality()).working).toBeNull()
  })

  it('@spec REAL-001.S8 a game that cannot be read is left out, and nothing about the games is written', async () => {
    const [broken, strange, foreign] = [play(), play(), play()]
    play({ more: [{ ...ALL, goldEarned: 'a lot', wardsPlaced: undefined }] })
    play()
    await world.add('Birke#EUW')
    const db = database()
    const set = (id: string, body: Buffer) => db.prepare('update match_raw set body = ? where match_id = (select id from match where riot_id = ?)').run(body, id)
    set(broken, Buffer.from('not packed'))
    set(strange, gzipSync('{"info":{}}'))
    set(foreign, gzipSync('{"info":{"participants":[{"participantId":7}]}}'))
    const games = () => JSON.stringify(['match', 'match_player', 'match_raw', 'match_course'].map((table) => db.prepare(`select * from ${table} order by id`).all()))
    const before = games()

    const found = await workOut()
    expect(found).toMatchObject({ games: 5, fresh: 0, failed: false, result: { games: 2 } })
    expect([sum(found, 'time'), sum(found, 'gold'), sum(found, 'wards')]).toEqual([3_600, 12_000, 10])
    expect(found.result!.numbers.find(({ name }) => name === 'gold')!.games).toBe(1)
    expect(games()).toBe(before)

    // With none that can be read there is no result, and the last one stays.
    db.prepare('update match_raw set body = ?').run(Buffer.from('not packed'))
    world.pass(MINUTE)
    expect(await workOut()).toEqual({ ...found, failed: true })
    // A result that cannot be read is like none.
    db.prepare(`update reality set result = '{'`).run()
    expect(await check.getReality()).toMatchObject({ worked: false, result: null, fresh: 0 })
    db.close()
  })

  it('@spec REAL-001.S7 Riot is never asked', async () => {
    play()
    await world.add('Birke#EUW')
    const asked = world.fetch.mock.calls.length
    world.offline = true
    expect((await workOut()).result!.games).toBe(1)
    expect(world.fetch.mock.calls.length).toBe(asked)
  })
})
