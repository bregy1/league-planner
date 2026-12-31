// An AI of the player's own: where it can be, and what can go wrong with it. spec: ASK-007, ASK-008, ADR-0012

/** Claude, OpenAI, a program on this PC, or anything else that understands the same requests. */
export const MAKERS = ['claude', 'openai', 'local', 'other'] as const
export type Maker = (typeof MAKERS)[number]

/** What the choice of a maker fills in. The program on this PC is Ollama, in its own standard place. */
export const ADDRESSES: Record<Maker, string> = {
  claude: 'https://api.anthropic.com/v1',
  openai: 'https://api.openai.com/v1',
  local: 'http://localhost:11434/v1',
  other: '',
}

/** Claude is asked in a form of its own. */
export const isClaude = (address: string) => new URL(address).hostname === 'api.anthropic.com'

/** Shows its list of models to everybody, so that the list proves no key. */
export const isOpenRouter = (address: string) => new URL(address).hostname === 'openrouter.ai'

/** Two names of this PC. No request to them leaves it. */
const HERE = ['localhost', '127.0.0.1']

export type AddressCheck = { ok: true; address: string; isHere: boolean } | { ok: false; reason: 'address' | 'notHttps' }

/** The address as it is asked, or why it is refused. spec: ASK-007.S4 */
export function checkAddress(typed: string): AddressCheck {
  let url: URL
  try {
    url = new URL(typed.trim())
  } catch {
    return { ok: false, reason: 'address' }
  }
  const isHere = HERE.includes(url.hostname)
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && isHere)) return { ok: false, reason: 'notHttps' }
  // A name or a key inside the address would be shown and stored as a part of it.
  if (url.username || url.password || url.search || url.hash) return { ok: false, reason: 'address' }
  const address = `${url.origin}${url.pathname}`.replace(/\/+$/, '').replace(/\/chat\/completions$/, '')
  return { ok: true, address: isClaude(address) ? ADDRESSES.claude : address, isHere }
}

/** Whose address it is. */
export function makerOf(address: string): Maker {
  const known = MAKERS.find((maker) => ADDRESSES[maker] === address)
  if (known) return known
  const checked = checkAddress(address)
  return checked.ok && checked.isHere ? 'local' : 'other'
}

/** Why there is no answer. spec: ASK-008.S5 */
export type AiProblem = 'rejected' | 'model' | 'credit' | 'limit' | 'declined' | 'cutOff' | 'timeout' | 'offline' | 'server' | 'moved' | 'unexpected'

/** The own AI as the settings show it. Of the key only its end. spec: ASK-007.S3 */
export interface OwnAi {
  address: string
  /** Null: the address was entered without a key. */
  keyEnd: string | null
  /** Null until the player has chosen one. Nothing can be asked before that. */
  model: string | null
  /** What the address offers. Empty when it has no such list. */
  models: string[]
}

export interface OwnAiInput {
  address: string
  key: string
  /** Typed, because the address has no list of models: stored without a check. Null: ask for the list first. spec: ASK-007.S2 */
  model: string | null
}

export type OwnAiResult = { ok: true } | { ok: false; reason: Exclude<AddressCheck, { ok: true }>['reason'] | 'noKey' | 'noList' | 'notStored' | AiProblem; said?: string }

export const AI_LIMITS = { address: 500, key: 1_000, model: 200, models: 1_000 }
