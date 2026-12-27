import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { beforeEach, expect, it, vi } from 'vitest'
import { onlyKnownSources, type Fetch } from '../../src/sources/http'
import { RIOT_ORIGINS } from '../../src/sources/riot'
import type { Answer } from '../fakeRiot'
import { createWorld, HOUR, KEY, OTHER_KEY, type World } from './world'

let world: World
beforeEach(() => {
  world = createWorld()
  return () => world.close()
})

it('@spec SET-002.S1 stores a key that Riot accepts', async () => {
  expect(await world.service.submitKey(KEY)).toEqual({ ok: true })
  const state = await world.state()
  expect(state.keyEnd).toBe('1111')
  expect(state.status.sources[0]).toMatchObject({ source: 'riot', state: 'working' })
  expect(world.changed).toHaveBeenCalled()
})

it.each([401, 403])('@spec SET-002.S2 keeps the earlier key when Riot rejects the new one (%i)', async (status) => {
  await world.service.submitKey(KEY)
  world.riot.fault = () => ({ status })
  expect(await world.service.submitKey(OTHER_KEY)).toEqual({ ok: false, reason: 'rejected' })
  const state = await world.state()
  expect(state.keyEnd).toBe('1111')
  expect(state.keyRejected).toBe(false)
})

it('@spec SET-002.S2 does not ask Riot about something that cannot be a key', async () => {
  for (const input of ['', '   ', 'two words', 'schlüssel']) {
    expect(await world.service.submitKey(input)).toEqual({ ok: false, reason: 'rejected' })
  }
  expect(world.fetch).not.toHaveBeenCalled()
})

it('@spec SET-002.S3 stores nothing when the key could not be checked', async () => {
  const answers: [string, Partial<Answer>][] = [
    ['server', { status: 503 }],
    ['limit', { status: 429 }],
    ['notFound', { status: 404 }],
    ['unexpected', { status: 200, body: '{"hello":"login page"}' }],
    ['unexpected', { status: 200, body: '<html>' }],
  ]
  const faults: [string, () => void][] = [
    ['offline', () => (world.offline = true)],
    ['timeout', () => world.fetch.mockRejectedValueOnce(new DOMException('', 'TimeoutError'))],
    ...answers.map(([problem, answer]): [string, () => void] => [problem, () => (world.riot.fault = () => answer)]),
  ]
  for (const [problem, arrange] of faults) {
    world.offline = false
    arrange()
    world.pass(HOUR)
    expect(await world.service.submitKey(KEY)).toEqual({ ok: false, reason: 'notChecked' })
    const state = await world.state()
    expect(state.keyEnd).toBeNull()
    expect(state.status.sources[0]).toMatchObject({ state: 'failing', lastError: problem })
  }
  expect(existsSync(world.keyFile)).toBe(false)
})

it('@spec SET-002.S4 ignores spaces and line breaks around the key', async () => {
  expect(await world.service.submitKey(`  \r\n ${KEY} \n`)).toEqual({ ok: true })
  expect(world.fetch.mock.calls[0]?.[1]?.headers).toEqual({ 'X-Riot-Token': KEY })
})

it('@spec NFR-SEC-001.S1 the stored key is not readable, and without encryption it is not stored', async () => {
  await world.service.submitKey(KEY)
  expect(readFileSync(world.keyFile).includes('RGAPI')).toBe(false)
  world.encryption = false
  expect(await world.service.submitKey(OTHER_KEY)).toEqual({ ok: false, reason: 'notStored' })
  expect((await world.state()).keyEnd).toBe('1111')
})

it('@spec SET-002 says when an accepted key could not be saved', async () => {
  mkdirSync(`${world.keyFile}.new`)
  expect(await world.service.submitKey(KEY)).toEqual({ ok: false, reason: 'notStored' })
  expect((await world.state()).keyEnd).toBeNull()
})

it('@spec NFR-SEC-001.S3 NFR-PRIV-001 only Riot gets the key, at the right address', async () => {
  await world.service.submitKey(KEY)
  for (const server of ['euw1', 'na1', 'kr', 'oc1'] as const) {
    world.riot.play([world.riot.player('Rowan', server, server)])
    expect(await world.service.addAccount(`Rowan#${server}`, server)).toMatchObject({ ok: true })
  }
  await world.idle()
  await world.update()
  expect((await world.state()).sync).toMatchObject({ stored: 4, open: 0 })
  const hosts = new Set<string>()
  for (const [url, init] of world.fetch.mock.calls) {
    const { host } = new URL(url)
    hosts.add(host)
    expect(JSON.stringify([url, init]).includes('RGAPI'), url).toBe(host.endsWith('.api.riotgames.com'))
    expect(init?.redirect).toBe('error')
  }
  const riot = ['euw1', 'na1', 'kr', 'oc1', 'europe', 'americas', 'asia', 'sea'].map((name) => `${name}.api.riotgames.com`)
  expect([...hosts].sort()).toEqual([...riot, 'ddragon.leagueoflegends.com'].sort())
})

it('@spec NFR-PRIV-001 refuses every other address', async () => {
  const fetch = vi.fn<Fetch>()
  const guarded = onlyKnownSources(fetch, RIOT_ORIGINS)
  for (const url of ['https://tracker.example/x', 'https://euw1.api.riotgames.com.evil.example/x', 'http://euw1.api.riotgames.com/']) {
    await expect(guarded(url)).rejects.toThrow('Not a known source')
  }
  expect(fetch).not.toHaveBeenCalled()
})

it('@spec SET-005 asks for the patch at most once a day and keeps it when the source fails', async () => {
  const versions = () => world.fetch.mock.calls.filter(([url]) => url.endsWith('versions.json')).length
  const champions = () => world.fetch.mock.calls.filter(([url]) => url.endsWith('champion.json')).length
  await world.update()
  expect((await world.state()).status.patch).toBe('16.24')
  expect(await world.store.champion(62)).toMatchObject({ key: 'MonkeyKing', name: 'Wukong' })
  world.pass(23 * HOUR)
  await world.update()
  expect([versions(), champions()]).toEqual([1, 1])
  world.pass(2 * HOUR)
  world.riot.fault = () => ({ status: 500 })
  await world.update()
  const { status } = await world.state()
  expect(status.patch).toBe('16.24')
  expect(status.sources[1]).toMatchObject({ source: 'dataDragon', state: 'failing', lastError: 'server' })
})

it('fetches the champions again when this failed before', async () => {
  world.riot.fault = (_host, path) => (path.endsWith('champion.json') ? { status: 503 } : undefined)
  await world.update()
  expect(await world.store.champion(62)).toBeNull()
  world.riot.fault = undefined
  await world.update()
  expect(await world.store.champion(62)).toMatchObject({ name: 'Wukong' })
})
