import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { openStore } from '../../src/data/store'
import { createPictures } from '../../src/main/pictures'
import { createDataDragon } from '../../src/sources/dataDragon'
import { SourceError } from '../../src/sources/http'

async function start(picture: (key: string) => Promise<Uint8Array>) {
  const folder = mkdtempSync(join(tmpdir(), 'ltp-pictures-'))
  const opened = openStore(join(folder, 'planner.sqlite'), 'drizzle')
  if (!opened.ok) throw new Error(opened.problem)
  const { store } = opened
  await store.saveChampions('16.24.1', [1, 2, 3].map((id) => ({ id, key: `C${id}`, name: `C${id}` })), 1)
  const fetched = vi.fn(picture)
  const dataDragon = {
    portrait: (_version: string, key: string) => fetched(key),
    artwork: (key: string) => fetched(`${key}-artwork`),
  } as unknown as Parameters<typeof createPictures>[0]['dataDragon']
  const clock = { now: Date.now, wait: () => Promise.resolve() }
  const pictures = createPictures({ folder: join(folder, 'pictures'), store, dataDragon, clock, changed: () => {} })
  return { pictures, fetched, close: () => store.close() }
}

it('asks for one picture at a time, and for each only once', async () => {
  let running = 0
  let most = 0
  const { pictures, fetched, close } = await start(async () => {
    most = Math.max(most, ++running)
    await new Promise((done) => setTimeout(done, 5))
    running--
    return new Uint8Array([1, 2, 3])
  })
  const answers = await Promise.all([1, 2, 3, 1, 2, 99].map((id) => pictures.get('portrait', id)))
  expect(answers.map((answer) => answer?.length ?? null)).toEqual([3, 3, 3, 3, 3, null])
  expect(most).toBe(1)
  await pictures.get('portrait', 1)
  expect(fetched).toHaveBeenCalledTimes(3)
  close()
})

it('@spec NFR-OFFL-001.S2 does not try every picture when there is no internet', async () => {
  let problem: 'timeout' | 'rejected' | 'unexpected' | null = 'timeout'
  const { pictures, fetched, close } = await start(async () => {
    if (problem) throw new SourceError(problem)
    return new Uint8Array([1])
  })
  expect(await Promise.all([1, 2, 3].map((id) => pictures.get('portrait', id)))).toEqual([null, null, null])
  expect(fetched).toHaveBeenCalledTimes(1)
  // One missing picture says nothing about the others.
  problem = 'rejected'
  await Promise.all([1, 2, 3].map((id) => pictures.get('portrait', id)))
  expect(fetched).toHaveBeenCalledTimes(4)
  // Nor does a damaged one.
  problem = 'unexpected'
  await Promise.all([1, 2, 3].map((id) => pictures.get('portrait', id)))
  expect(fetched).toHaveBeenCalledTimes(7)
  problem = null
  expect((await Promise.all([1, 2, 3].map((id) => pictures.get('portrait', id)))).every(Boolean)).toBe(true)
  close()
})

it('@spec STAT-021.S2 keeps the large picture next to the small one, each fetched once', async () => {
  const { pictures, fetched, close } = await start(async (key) => new TextEncoder().encode(key))
  const text = async (kind: 'portrait' | 'artwork') => new TextDecoder().decode((await pictures.get(kind, 2))!)
  for (let i = 0; i < 2; i++) {
    expect(await text('artwork')).toBe('C2-artwork')
    expect(await text('portrait')).toBe('C2')
  }
  expect(fetched).toHaveBeenCalledTimes(2)
  close()
})

it('refuses an answer that is not a picture of the expected kind', async () => {
  const answers: Record<string, number[]> = { png: [0x89, 0x50, 0x4e, 0x47, 1], jpg: [0xff, 0xd8, 0xff, 1] }
  let kind = 'png'
  const asked: string[] = []
  const dragon = createDataDragon(async (url) => {
    asked.push(new URL(url).pathname)
    return new Response(new Uint8Array(answers[kind]!))
  })
  expect(await dragon.portrait('16.24.1', 'Ahri')).toHaveLength(5)
  await expect(dragon.artwork('Ahri')).rejects.toThrow('unexpected')
  kind = 'jpg'
  expect(await dragon.artwork('Ahri')).toHaveLength(4)
  await expect(dragon.portrait('16.24.1', 'Ahri')).rejects.toThrow('unexpected')
  expect(new Set(asked)).toEqual(new Set(['/cdn/16.24.1/img/champion/Ahri.png', '/cdn/img/champion/splash/Ahri_0.jpg']))
})

it('leaves the data alone when the app closes while a picture is on its way', async () => {
  let arrive = (_picture: Uint8Array) => {}
  const { pictures, fetched, close } = await start(() => new Promise((resolve) => (arrive = resolve)))
  const said = vi.spyOn(console, 'error').mockImplementation(() => {})
  const coming = pictures.get('portrait', 1)
  await vi.waitFor(() => expect(fetched).toHaveBeenCalled())
  void pictures.stop()
  close()
  arrive(new Uint8Array([1]))
  expect(await coming).toBeNull()
  expect(said).not.toHaveBeenCalled()
  said.mockRestore()
})
