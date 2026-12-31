import { existsSync, mkdirSync } from 'node:fs'
import { readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Store } from '../data/store'
import type { DataDragon } from '../sources/dataDragon'
import { SourceError } from '../sources/http'
import type { Clock } from '../sources/limiter'
import type { Problem } from '../core/types'
import { logError } from './log'

interface Parts {
  folder: string
  store: Store
  dataDragon: DataDragon
  clock: Clock
  changed(): void
}

/** Of a champion the small square one and the large one behind the key numbers (STAT-021), and the icon of a player (STAT-031). */
export type PictureKind = 'portrait' | 'artwork' | 'icon'

const fileName = (kind: PictureKind, id: number) => ({ portrait: `${id}.png`, artwork: `${id}-artwork.jpg`, icon: `icon-${id}.png` })[kind]

/** Answers that say something about this one picture only. The others can still be had. */
const ONLY_THIS: Problem[] = ['notFound', 'rejected', 'unexpected']

/** spec: NFR-OFFL-001.S2, STAT-021.S2 — every champion picture is fetched once and then kept on this PC. */
export function createPictures({ folder, store, dataDragon, clock, changed }: Parts) {
  const loading = new Map<string, Promise<Uint8Array | null>>()
  /** One request at a time, as the constitution asks. */
  let last: Promise<unknown> = Promise.resolve()
  let failures = 0
  let stopped = false

  async function fetchPicture(kind: PictureKind, id: number, file: string): Promise<Uint8Array | null> {
    const before = failures
    await last
    // The one before got no answer, so this one would not get one either.
    if (stopped || failures !== before) return null
    try {
      const version = await store.championVersion()
      if (!version) return null
      let picture
      if (kind === 'icon') picture = await dataDragon.profileIcon(version, id)
      else {
        const champion = await store.champion(id)
        if (!champion) return null
        picture = await (kind === 'portrait' ? dataDragon.portrait(version, champion.key) : dataDragon.artwork(champion.key))
      }
      // The app closes, and with it the data.
      if (stopped) return null
      await store.recordSuccess('dataDragon', clock.now())
      mkdirSync(folder, { recursive: true })
      await writeFile(`${file}.new`, picture)
      await rename(`${file}.new`, file)
      return picture
    } catch (error) {
      if (stopped) return null
      if (error instanceof SourceError) {
        if (!ONLY_THIS.includes(error.problem)) failures++
        // A very new icon is missing until the next patch. That is nothing wrong with the source (STAT-031.S2).
        if (kind !== 'icon' || !ONLY_THIS.includes(error.problem)) await store.recordError('dataDragon', clock.now(), error.problem)
      } else logError('pictures', error)
      return null
    } finally {
      changed()
    }
  }

  return {
    /** Null when the picture is neither stored nor available now. */
    async get(kind: PictureKind, id: number): Promise<Uint8Array | null> {
      const file = join(folder, fileName(kind, id))
      if (existsSync(file)) return readFile(file)
      const started = loading.get(file)
      if (started) return started
      const running = fetchPicture(kind, id, file).finally(() => loading.delete(file))
      loading.set(file, running)
      last = running
      return running
    },
    /** Fetches no more. Resolves when nothing is written any more. */
    async stop(): Promise<void> {
      stopped = true
      await Promise.allSettled([last])
    },
  }
}
