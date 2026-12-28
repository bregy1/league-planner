import { expect, it } from 'vitest'
import { nextMatch, serverOf } from '../../src/core/match'
import { initials, keyEnd, parseRiotId, patchName, rankShort, shownName, withState } from '../../src/core/rules'
import type { SourceRecord } from '../../src/core/types'

const never: SourceRecord = { source: 'riot', lastSuccessAt: null, lastErrorAt: null, lastError: null, version: null, versionAt: null }

it('@spec SET-005 the state follows the latest answer', () => {
  expect(withState(never).state).toBe('never')
  expect(withState({ ...never, lastSuccessAt: 5 }).state).toBe('working')
  expect(withState({ ...never, lastErrorAt: 5, lastError: 'offline' }).state).toBe('failing')
  expect(withState({ ...never, lastSuccessAt: 5, lastErrorAt: 9, lastError: 'offline' }).state).toBe('failing')
  expect(withState({ ...never, lastSuccessAt: 9, lastErrorAt: 5, lastError: 'offline' }).state).toBe('working')
})

it('@spec SET-005.S4 a source that works shows no error, also when the data file still has one from before', () => {
  const works = { ...never, lastSuccessAt: 9, lastErrorAt: null, lastError: null, state: 'working' }
  expect(withState({ ...never, lastSuccessAt: 9, lastErrorAt: 5, lastError: 'offline' })).toEqual(works)
  expect(withState({ ...never, lastSuccessAt: 9, lastErrorAt: 9, lastError: 'offline' })).toMatchObject({ state: 'failing', lastError: 'offline' })
})

it('names the patch as players do', () => {
  expect(patchName('16.24.1')).toBe('16.24')
})

it('@spec NFR-SEC-001.S2 only the last four characters leave the core', () => {
  expect(keyEnd('RGAPI-12345678-abcd')).toBe('abcd')
})

it('@spec ACC-001.S3 splits a Riot ID, also one copied from the game', () => {
  expect(parseRiotId('Name#EUW')).toEqual({ name: 'Name', tag: 'EUW' })
  expect(parseRiotId('\u2066Hide on bush\u2069 #KR1 ')).toEqual({ name: 'Hide on bush', tag: 'KR1' })
  expect(parseRiotId('Über Käse#çà')).toEqual({ name: 'Über Käse', tag: 'çà' })
  for (const input of ['Name', 'Name#', '#EUW', 'a#b#c', `${'x'.repeat(40)}#EUW`]) expect(parseRiotId(input)).toBeNull()
})

it('@spec ACC-009.S3 merges matches of several servers by time', () => {
  // Numbers of different servers have nothing to do with each other.
  const games = [
    { id: 'EUW1_900', at: 90 },
    { id: 'EUW1_800', at: 50 },
    { id: 'EUW1_700', at: 10 },
    { id: 'NA1_30', at: 80 },
    { id: 'NA1_20', at: 70 },
    { id: 'NA1_9', at: 20 },
  ]
  let open = games.map(({ id }) => id)
  const order: number[] = []
  const lastLoaded = new Map<string, number>()
  for (let id = nextMatch(open, lastLoaded); id; id = nextMatch(open, lastLoaded)) {
    const { at } = games.find((game) => game.id === id)!
    order.push(at)
    lastLoaded.set(serverOf(id), at)
    open = open.filter((other) => other !== id)
  }
  expect(order).toEqual([90, 80, 50, 70, 20, 10])
})

it('@spec ACC-007.S1 ACC-007.S2 shortens ranks as players do', () => {
  const short = (tier: string, division: string) => rankShort({ tier, division, points: 0 }).text
  expect([short('IRON', 'IV'), short('GOLD', 'II'), short('EMERALD', 'I'), short('DIAMOND', 'III')]).toEqual(['I4', 'G2', 'E1', 'D3'])
  expect([short('MASTER', 'I'), short('GRANDMASTER', 'I'), short('CHALLENGER', 'I')]).toEqual(['M', 'GM', 'C'])
  expect(rankShort(null).text).toBe('')
})

it('@spec NFR-OFFL-001.S2 takes two letters from a champion name', () => {
  const names = ['Ahri', 'Jarvan IV', 'Dr. Mundo', 'Nunu & Willump', "Kai'Sa", "K'Sante", 'Aurelion Sol']
  expect(names.map(initials)).toEqual(['Ah', 'JI', 'DM', 'NW', 'Ka', 'KS', 'AS'])
})

it('tells accounts with the same name apart', () => {
  const accounts = [
    { id: '1', name: 'Bregy', tag: 'EUW' },
    { id: '2', name: 'bregy', tag: 'CH1' },
    { id: '3', name: 'Other', tag: 'EUW' },
  ]
  expect(accounts.map(({ id }) => shownName(id, accounts))).toEqual(['Bregy#EUW', 'bregy#CH1', 'Other'])
})
