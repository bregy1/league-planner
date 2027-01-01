// The activation code of this PC: stored encrypted in a file of its own, never in the data file. spec: TEAM-001.S4
import { z } from 'zod'
import { readCode, type Access } from '../core/activation'
import { keyEnd } from '../core/rules'
import { createKeyStore, type Cipher } from './keyStore'
import { logWord } from './log'

const stored = z.object({
  code: z.string(),
  /** For whom it was made. */
  name: z.string(),
  since: z.number(),
  /** It was refused after it had worked: nothing is asked with it any more. spec: TEAM-001.S5 */
  blocked: z.boolean(),
})
type Stored = z.infer<typeof stored>

export interface KeptCode extends Omit<Stored, 'code'> {
  /** All that is ever shown of it. */
  end: string
  /** What the app logs in with. */
  access: Access
}

export function createCodeStore(file: string, cipher: Cipher) {
  const kept = createKeyStore(file, cipher)

  function read(): (Stored & KeptCode) | null {
    const text = kept.load()
    if (text === null) return null
    try {
      const found = stored.parse(JSON.parse(text))
      const code = readCode(found.code)
      if (code.ok) return { ...found, end: keyEnd(found.code), access: code.access }
    } catch {
      // Not the error itself: it can repeat a piece of the text, and with it the code.
    }
    logWord('shared', 'unexpected')
    return null
  }

  return {
    /** Null without a code, and with one that cannot be read any more. */
    load(): KeptCode | null {
      const found = read()
      if (!found) return null
      const { code: _code, ...rest } = found
      return rest
    },
    /** False when it was not stored. It is never stored without encryption. */
    save: (code: string, name: string, since: number): boolean =>
      kept.save(JSON.stringify({ code: code.replace(/\s+/g, ''), name, since, blocked: false } satisfies Stored)),
    /** spec: TEAM-001.S5 */
    setBlocked(blocked: boolean): void {
      const found = read()
      if (!found || found.blocked === blocked) return
      const { code, name, since } = found
      kept.save(JSON.stringify({ code, name, since, blocked } satisfies Stored))
    },
    /** False when something of it is still there. */
    remove: (): boolean => kept.remove(),
  }
}

export type CodeStore = ReturnType<typeof createCodeStore>
