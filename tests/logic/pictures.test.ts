import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { openStore } from '../../src/data/store'
import { createPictures } from '../../src/main/pictures'
import { SourceError } from '../../src/sources/http'

async function start(picture: (key: string) => Promise<Uint8Array>) {
  const folder = mkdtempSync(join(tmpdir(), 'ltp-pictures-'))
  const opened = openStore(join(folder, 'planner.sqlite'), 'drizzle')
  if (!opened.ok) throw new Error(opened.problem)
  const { store } = opened
  await store.saveChampions('16.24.1', [1, 2, 3].map((id) => ({ id, key: `C${id}`, name: `C${id}` })), 1)
  const fetched = vi.fn(async (_version: string, key: string) => picture(key))
  const dataDragon = { picture: fetched } as unknown as Parameters<typeof createPictures>[0]['dataDragon']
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
  const answers = await Promise.all([1, 2, 3, 1, 2, 99].map((id) => pictures.get(id)))
  expect(answers.map((answer) => answer?.length ?? null)).toEqual([3, 3, 3, 3, 3, null])
  expect(most).toBe(1)
  await pictures.get(1)
  expect(fetched).toHaveBeenCalledTimes(3)
  close()
})

it('@spec NFR-OFFL-001.S2 does not try every picture when there is no internet', async () => {
  let problem: 'timeout' | 'rejected' | null = 'timeout'
  const { pictures, fetched, close } = await start(async () => {
    if (problem) throw new SourceError(problem)
    return new Uint8Array([1])
  })
  expect(await Promise.all([1, 2, 3].map((id) => pictures.get(id)))).toEqual([null, null, null])
  expect(fetched).toHaveBeenCalledTimes(1)
  // One missing picture says nothing about the others.
  problem = 'rejected'
  await Promise.all([1, 2, 3].map((id) => pictures.get(id)))
  expect(fetched).toHaveBeenCalledTimes(4)
  problem = null
  expect((await Promise.all([1, 2, 3].map((id) => pictures.get(id)))).every(Boolean)).toBe(true)
  close()
})
