import { join } from 'node:path'
import { z } from 'zod'
import { LANGUAGES, type Language } from '../core/types'
import { createNote } from './note'

/** Kept in the Windows profile (`home`), not with the data, because it is needed before any data is open. spec: SET-025.S3 */
export function createLanguageNote(home: string) {
  // English when nothing can be read, whatever Windows says. spec: SET-025.S1, SET-025.S7
  const note = createNote(join(home, 'language.json'), z.object({ language: z.enum(LANGUAGES) }), { language: 'en' as Language })
  return {
    read: () => note.read().language,
    write: (language: Language) => note.write({ language }),
  }
}
