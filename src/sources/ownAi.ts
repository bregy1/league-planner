// The AI of the player: one text in, one text out, by two plain forms of request. spec: ASK-007, ASK-008, ADR-0012
import { z } from 'zod'
import type { Tokens } from '../core/chat'
import { AI_LIMITS, isClaude, isOpenRouter, type AiProblem } from '../core/ownAi'
import { getAny, onlyKnownSources, SourceError, type Fetch } from './http'

/** Where it is and what opens it. An empty key: none is needed. */
export interface AiAccess {
  address: string
  key: string
}

export class AiError extends Error {
  constructor(
    readonly problem: AiProblem,
    /** What the maker says about it, for a refusal the app does not know. Never with the key. */
    readonly said?: string,
  ) {
    super(problem)
  }
}

export interface AiAnswer {
  text: string
  /** It ends before the AI was done. */
  isCut: boolean
  /** Null when the maker does not say it. */
  tokens: Tokens | null
}
/** What the player wrote, or an earlier answer. */
export interface Turn {
  role: 'user' | 'assistant'
  content: string
}

/** platform.claude.com/docs: the newest version. The key goes in the same header as at every other maker. */
const CLAUDE_VERSION = '2026-10-21'
/** Claude has to be told a limit, and what it thinks before it writes counts as well. */
const CLAUDE_TOKENS = 20_000
/** A list of models comes at once or not at all. */
const LIST_TIME = 20_000
const SAID_LENGTH = 300

const listed = z.object({ data: z.array(z.object({ id: z.string().min(1).max(AI_LIMITS.model) })).min(1) })
/** A text, or pieces of which only those of the kind "text" are the answer; the others are what it thought. */
const written = z.union([z.string(), z.array(z.object({ type: z.string(), text: z.string().optional() }))]).nullish()
const number = z.number().int().nonnegative().nullish().catch(null)
/** platform.claude.com/docs: what was kept from before is counted beside the input. */
const claudeUsage = z.object({ input_tokens: number, output_tokens: number, cache_creation_input_tokens: number, cache_read_input_tokens: number }).nullish().catch(null)
const chatUsage = z.object({ prompt_tokens: number, completion_tokens: number }).nullish().catch(null)
const claudeAnswer = z.object({ content: written, stop_reason: z.string().nullish(), usage: claudeUsage })
const chatAnswer = z.object({
  choices: z.array(z.object({ message: z.object({ content: written, refusal: z.string().nullish() }), finish_reason: z.string().nullish() })).min(1),
  usage: chatUsage,
})
const refusal = z.object({
  error: z.object({
    message: z.string().nullish().catch(null),
    code: z.string().nullish().catch(null),
    type: z.string().nullish().catch(null),
    details: z.object({ error_code: z.string() }).nullish().catch(null),
  }),
})

/** Words of Claude and OpenAI for "nothing left to pay with". Both send them with the status of a limit. */
const NO_CREDIT = [
  ...['billing_error', 'enforced_spend_limit_reached', 'contract_spend_limit_reached'],
  ...['insufficient_quota', 'credit_balance_exhausted', 'organization_spend_limit_exceeded', 'project_spend_limit_exceeded', 'api_key_spend_limit_exceeded', 'organization_usage_limit_exceeded'],
]
/** Claude tells these two only in words: a limit the player has set there, and a balance that is used up. */
const NO_CREDIT_SAID = /^(You have reached your specified |Your credit balance is too low)/
const CUT = ['max_tokens', 'model_context_window_exceeded', 'length']
const DECLINED = ['refusal', 'content_filter']

function parsed<T>(form: z.ZodType<T>, text: string): T | null {
  try {
    return form.safeParse(JSON.parse(text)).data ?? null
  } catch {
    return null
  }
}

const textOf = (content: z.infer<typeof written>) =>
  typeof content === 'string' ? content : (content ?? []).flatMap(({ type, text }) => (type === 'text' ? (text ?? []) : [])).join('')

/** Every word with a part of the key goes, because some makers repeat it. */
const withoutKey = (said: string, key: string) =>
  said
    .split(/(\s+)/)
    .map((word) => (key.length > 0 && word.includes(key.slice(0, 8)) ? '…' : word))
    .join('')

/** spec: ASK-008.S5 */
function refused(status: number, text: string, key: string): AiError {
  const error = parsed(refusal, text)?.error
  const codes = [error?.code, error?.type, error?.details?.error_code]
  const has = (known: string[]) => codes.some((code) => code != null && known.includes(code))
  if (status === 402 || has(NO_CREDIT) || NO_CREDIT_SAID.test(error?.message ?? '')) return new AiError('credit')
  if (status === 401 || status === 403) return new AiError('rejected')
  if (status === 404 || has(['model_not_found'])) return new AiError('model')
  if (status === 429) return new AiError('limit')
  if (status >= 500) return new AiError('server')
  const said = withoutKey(error?.message ?? '', key).replace(/\s+/g, ' ').trim()
  return new AiError('unexpected', said.length > SAID_LENGTH ? `${said.slice(0, SAID_LENGTH - 1)}…` : said || undefined)
}

const FAULTS: Partial<Record<string, AiProblem>> = { offline: 'offline', timeout: 'timeout', notFound: 'moved' }

/** Null when one of the two was not said. */
const tokensOf = (sent: number | null | undefined, received: number | null | undefined): Tokens | null => (sent == null || received == null ? null : { sent, received })

function ofClaude(text: string) {
  const answer = parsed(claudeAnswer, text)
  if (!answer) return null
  const { input_tokens, output_tokens, cache_creation_input_tokens, cache_read_input_tokens } = answer.usage ?? {}
  const sent = input_tokens == null ? null : input_tokens + (cache_creation_input_tokens ?? 0) + (cache_read_input_tokens ?? 0)
  return { content: answer.content, ended: answer.stop_reason, tokens: tokensOf(sent, output_tokens) }
}
function ofOthers(text: string) {
  const answer = parsed(chatAnswer, text)
  if (!answer) return null
  const { message, finish_reason } = answer.choices[0]!
  return { content: message.content, ended: message.refusal ? 'refusal' : finish_reason, tokens: tokensOf(answer.usage?.prompt_tokens, answer.usage?.completion_tokens) }
}

export function createOwnAi(fetch: Fetch) {
  /** Only ever to the address the player entered: a way on to another one is refused, so the key stays there. */
  async function request({ address, key }: AiAccess, path: string, signal: AbortSignal, body?: object) {
    const known = onlyKnownSources(fetch, [new URL(address).origin])
    try {
      return await getAny(known, `${address}${path}`, {
        ...(body && { method: 'POST' as const, body: JSON.stringify(body) }),
        headers: {
          ...(body && { 'content-type': 'application/json' }),
          ...(key && { authorization: `Bearer ${key}` }),
          ...(isClaude(address) && { 'anthropic-version': CLAUDE_VERSION }),
        },
        moved: 'notFound',
        signal,
      })
    } catch (error) {
      if (error instanceof SourceError) throw new AiError(FAULTS[error.problem] ?? 'unexpected')
      throw error
    }
  }

  /** `willGoOn`: the same will be sent again with more at its end. */
  async function send(access: AiAccess, model: string, messages: Turn[], signal: AbortSignal, { willGoOn = false } = {}): Promise<AiAnswer> {
    const isOfClaude = isClaude(access.address)
    const { status, text } = isOfClaude
      ? // platform.claude.com/docs: with this, what was sent before costs a tenth. Other makers do it by themselves.
        await request(access, '/messages', signal, { model, max_tokens: CLAUDE_TOKENS, messages, ...(willGoOn && { cache_control: { type: 'ephemeral' } }) })
      : await request(access, '/chat/completions', signal, { model, messages })
    if (status !== 200) throw refused(status, text, access.key)
    const answer = isOfClaude ? ofClaude(text) : ofOthers(text)
    if (!answer) throw new AiError('unexpected')
    const ended = answer.ended ?? ''
    if (DECLINED.includes(ended)) throw new AiError('declined')
    const found = { text: textOf(answer.content), isCut: CUT.includes(ended), tokens: answer.tokens }
    if (found.text.trim() === '') throw new AiError(found.isCut ? 'cutOff' : 'unexpected')
    return found
  }

  return {
    /** Null: this address has no such list. spec: ASK-007.S2 */
    async models(access: AiAccess): Promise<string[] | null> {
      const isOfClaude = isClaude(access.address)
      const signal = AbortSignal.timeout(LIST_TIME)
      const look = (path: string) =>
        request(access, path, signal).catch((error: unknown) => {
          throw signal.aborted ? new AiError('timeout') : error
        })
      const { status, text } = await look(isOfClaude ? '/models?limit=1000' : '/models')
      if ([404, 405, 501].includes(status)) return null
      if (status !== 200) throw refused(status, text, access.key)
      if (isOpenRouter(access.address)) {
        // openrouter.ai/docs: what a key may do. It costs nothing and is refused without a right key.
        const about = await look('/key')
        if (about.status !== 200) throw refused(about.status, about.text, access.key)
      }
      const models = parsed(listed, text)?.data.map(({ id }) => id).slice(0, AI_LIMITS.models)
      // Claude's come with the newest first; the others in no order at all.
      return models ? (isOfClaude ? models : models.sort((a, b) => a.localeCompare(b))) : null
    },

    /** spec: ASK-008.S2 — one text and the name of the model, and nothing else. */
    ask: (access: AiAccess, model: string, prompt: string, signal: AbortSignal): Promise<AiAnswer> => send(access, model, [{ role: 'user', content: prompt }], signal),

    /** A whole chat, the last question at the end. spec: ASK-009 */
    chat: (access: AiAccess, model: string, turns: Turn[], signal: AbortSignal): Promise<AiAnswer> => send(access, model, turns, signal, { willGoOn: true }),
  }
}

export type AiSource = ReturnType<typeof createOwnAi>
