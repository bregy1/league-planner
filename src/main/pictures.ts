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

/** The small square one, and the large one behind the key numbers (STAT-021). */
export type PictureKind = 'portrait' | 'artwork'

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
      const [champion, version] = [await store.champion(id), await store.championVersion()]
      if (!champion || !version) return null
      const picture = await (kind === 'portrait' ? dataDragon.portrait(version, champion.key) : dataDragon.artwork(champion.key))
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
        await store.recordError('dataDragon', clock.now(), error.problem)
      } else logError('pictures', error)
      return null
    } finally {
      changed()
    }
  }

  return {
    /** Null when the picture is neither stored nor available now. */
    async get(kind: PictureKind, id: number): Promise<Uint8Array | null> {
      const file = join(folder, kind === 'portrait' ? `${id}.png` : `${id}-artwork.jpg`)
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
