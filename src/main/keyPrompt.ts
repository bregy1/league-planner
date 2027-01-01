import { join } from 'node:path'
import { z } from 'zod'
import { createNote } from './note'

/** Whether an ended Riot key is asked for on every page. Kept beside the key, in the Windows profile (`home`). spec: SET-030.S1, SET-030.S4 */
export function createKeyPrompt(home: string) {
  const note = createNote(join(home, 'key-prompt.json'), z.object({ always: z.boolean() }), { always: false })
  return {
    read: () => note.read().always,
    write: (always: boolean) => note.write({ always }),
  }
}
