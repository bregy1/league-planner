// The own AI of the player: checked, and stored encrypted in a file of its own, never in the data file. spec: ASK-007
import { z } from 'zod'
import { checkAddress, type OwnAi, type OwnAiInput, type OwnAiResult } from '../core/ownAi'
import { canBeSent, cleanKey, keyEnd } from '../core/rules'
import { AiError, type AiAnswer, type AiSource, type Turn } from '../sources/ownAi'
import { createKeyStore, type Cipher } from './keyStore'
import { logError, logWord } from './log'

const stored = z.object({ address: z.string(), key: z.string(), model: z.string().nullable(), models: z.array(z.string()) })
type Stored = z.infer<typeof stored>

export interface AskedAi {
  model: string
  ask(prompt: string, signal: AbortSignal): Promise<AiAnswer>
  /** spec: ASK-009 */
  chat(turns: Turn[], signal: AbortSignal): Promise<AiAnswer>
}

/** What stands on the page when no answer came. `isLate`: nobody waited any longer. spec: ASK-008.S5 */
export function failureOf(error: unknown, model: string, isLate: boolean) {
  if (!isLate && !(error instanceof AiError)) logError('ask', error)
  const { problem, said } = isLate ? new AiError('timeout') : error instanceof AiError ? error : new AiError('unexpected')
  logWord('ask', problem)
  return { kind: 'failed' as const, model, problem, ...(said && { said }) }
}

export function createAiStore(file: string, cipher: Cipher, source: AiSource) {
  const kept = createKeyStore(file, cipher)

  function load(): Stored | null {
    const text = kept.load()
    if (text === null) return null
    try {
      return stored.parse(JSON.parse(text))
    } catch {
      // Not the error itself: it can repeat a piece of the text, and with it the key.
      logWord('key', 'unexpected')
      return null
    }
  }

  return {
    getOwnAi(): OwnAi | null {
      const found = load()
      if (!found) return null
      const { address, key, model, models } = found
      return { address, keyEnd: key === '' ? null : keyEnd(key), model, models }
    },

    /** spec: ASK-007.S2, ASK-007.S4, ASK-007.S5 — nothing is stored unless the address took the key, or has no list to ask for. */
    async saveOwnAi({ address: typed, key: input, model }: OwnAiInput): Promise<OwnAiResult> {
      const checked = checkAddress(typed)
      if (!checked.ok) return checked
      const { address, isHere } = checked
      const key = cleanKey(input)
      if (key === '' && !isHere) return { ok: false, reason: 'noKey' }
      if (key !== '' && !canBeSent(key)) return { ok: false, reason: 'rejected' }
      let models: string[] | null
      try {
        models = await source.models({ address, key })
      } catch (error) {
        if (!(error instanceof AiError)) throw error
        logWord('ask', error.problem)
        return { ok: false, reason: error.problem, ...(error.said && { said: error.said }) }
      }
      const chosen = model?.trim() || null
      if (!models && !chosen) return { ok: false, reason: 'noList' }
      const isStored = kept.save(JSON.stringify({ address, key, model: models ? null : chosen, models: models ?? [] } satisfies Stored))
      return isStored ? { ok: true } : { ok: false, reason: 'notStored' }
    },

    /** One of the list of the address. False when it was not stored. spec: ASK-007.S5 */
    chooseModel(model: string): boolean {
      const found = load()
      return found !== null && found.models.includes(model) && kept.save(JSON.stringify({ ...found, model } satisfies Stored))
    },

    /** False when something of it is still there. spec: ASK-007.S3 */
    removeOwnAi: (): boolean => kept.remove(),

    /** Null until an address and a model are there. spec: ASK-008.S1 */
    connected(): AskedAi | null {
      const found = load()
      if (!found || found.model === null) return null
      const { address, key, model } = found
      return {
        model,
        ask: (prompt, signal) => source.ask({ address, key }, model, prompt, signal),
        chat: (turns, signal) => source.chat({ address, key }, model, turns, signal),
      }
    },
  }
}

export type AiStore = ReturnType<typeof createAiStore>
