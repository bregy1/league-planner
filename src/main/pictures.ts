import { existsSync, mkdirSync } from 'node:fs'
import { readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Store } from '../data/store'
import type { DataDragon } from '../sources/dataDragon'
import { SourceError } from '../sources/http'
import type { Clock } from '../sources/limiter'

interface Parts {
  folder: string
  store: Store
  dataDragon: DataDragon
  clock: Clock
  changed(): void
}

/** spec: NFR-OFFL-001.S2 — every champion picture is fetched once and then kept on this PC. */
export function createPictures({ folder, store, dataDragon, clock, changed }: Parts) {
  const loading = new Map<number, Promise<Uint8Array | null>>()
  /** One request at a time, as the constitution asks. */
  let last: Promise<unknown> = Promise.resolve()
  let failures = 0

  async function fetchPicture(id: number, file: string): Promise<Uint8Array | null> {
    const before = failures
    await last
    // The one before got no answer, so this one would not get one either.
    if (failures !== before) return null
    try {
      const [champion, version] = [await store.champion(id), await store.championVersion()]
      if (!champion || !version) return null
      const picture = await dataDragon.picture(version, champion.key)
      await store.recordSuccess('dataDragon', clock.now())
      mkdirSync(folder, { recursive: true })
      await writeFile(`${file}.new`, picture)
      await rename(`${file}.new`, file)
      return picture
    } catch (error) {
      if (error instanceof SourceError) {
        if (error.problem !== 'notFound' && error.problem !== 'rejected') failures++
        await store.recordError('dataDragon', clock.now(), error.problem)
      } else console.error(error)
      return null
    } finally {
      changed()
    }
  }

  return {
    /** Null when the picture is neither stored nor available now. */
    async get(id: number): Promise<Uint8Array | null> {
      const file = join(folder, `${id}.png`)
      if (existsSync(file)) return readFile(file)
      const started = loading.get(id)
      if (started) return started
      const running = fetchPicture(id, file).finally(() => loading.delete(id))
      loading.set(id, running)
      last = running
      return running
    },
  }
}
