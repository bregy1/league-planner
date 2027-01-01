import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { LANGUAGES, type Language } from '../core/types'

const note = z.object({ language: z.enum(LANGUAGES) })

/** Kept in the Windows profile (`home`), not with the data, because it is needed before any data is open. spec: SET-025.S3 */
export function createLanguageNote(home: string) {
  const file = join(home, 'language.json')
  return {
    /** English when nothing can be read, whatever Windows says. spec: SET-025.S1, SET-025.S7 */
    read(): Language {
      try {
        return note.parse(JSON.parse(readFileSync(file, 'utf8'))).language
      } catch {
        return 'en'
      }
    },
    /** Happens completely or not at all. */
    write(language: Language): void {
      writeFileSync(`${file}.new`, JSON.stringify({ language }), { flush: true })
      renameSync(`${file}.new`, file)
    },
  }
}
