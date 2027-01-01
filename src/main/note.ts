import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import type { z } from 'zod'

/** One small choice in a file of its own. It is `standard` as long as nothing can be read. */
export function createNote<T>(file: string, shape: z.ZodType<T>, standard: T) {
  return {
    read(): T {
      try {
        return shape.parse(JSON.parse(readFileSync(file, 'utf8')))
      } catch {
        return standard
      }
    },
    /** Happens completely or not at all. */
    write(value: T): void {
      writeFileSync(`${file}.new`, JSON.stringify(value), { flush: true })
      renameSync(`${file}.new`, file)
    },
  }
}
