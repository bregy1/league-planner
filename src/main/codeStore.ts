// The activation code of this PC: stored encrypted in a file of its own, never in the data file. spec: TEAM-001.S4
import { readCode, type Access } from '../core/activation'
import { keyEnd } from '../core/rules'
import { createKeyStore, type Cipher } from './keyStore'
import { logWord } from './log'

export function createCodeStore(file: string, cipher: Cipher) {
  const kept = createKeyStore(file, cipher)
  return {
    /** What the app logs in with. Null without a code, and with one that cannot be read any more. */
    access(): Access | null {
      const code = kept.load()
      if (code === null) return null
      const read = readCode(code)
      if (read.ok) return read.access
      logWord('sharing', 'unexpected')
      return null
    },
    /** All that is ever shown of it. */
    end(): string | null {
      const code = kept.load()
      return code === null ? null : keyEnd(code)
    },
    /** False when it was not stored. It is never stored without encryption. */
    save: (code: string): boolean => kept.save(code.replace(/\s+/g, '')),
    remove: (): boolean => kept.remove(),
  }
}

export type CodeStore = ReturnType<typeof createCodeStore>
