// The AI of the player: where it can be, what is sent to it, and where its key lies. spec: ASK-007, ASK-008
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { ADDRESSES, checkAddress, makerOf } from '../../src/core/ownAi'
import { createAiStore } from '../../src/main/aiStore'
import type { Cipher } from '../../src/main/keyStore'
import { closeLog, openLog } from '../../src/main/log'
import type { Fetch } from '../../src/sources/http'
import { createOwnAi } from '../../src/sources/ownAi'

const AI_KEY = 'made-up-key-of-nobody-9876'
const ELSEWHERE = 'https://ai.example/v1'

let folder: string
let file: string
let canEncrypt: boolean
/** Turned around, so that a key that lies there as it is would be seen. */
const cipher: Cipher = {
  isAvailable: () => canEncrypt,
  encrypt: (text) => Buffer.from([...text].reverse().join('')),
  decrypt: (data) => [...data.toString()].reverse().join(''),
}
/** Everything that was sent, and what comes back. */
let sent: { url: string; init: RequestInit }[]
let answer: (url: string) => Response | Promise<Response>
const fetch: Fetch = async (url, init = {}) => {
  sent.push({ url, init })
  return answer(url)
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status })
const models = (...ids: string[]) => json({ data: ids.map((id) => ({ id })) })
const store = () => createAiStore(file, cipher, createOwnAi(fetch))
const ask = (address: string, signal = new AbortController().signal) => createOwnAi(fetch).ask({ address, key: AI_KEY }, 'model-x', 'The prompt.', signal)

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'ltp-own-ai-'))
  file = join(folder, 'own-ai.bin')
  openLog(join(folder, 'planner.log'))
  canEncrypt = true
  sent = []
  answer = () => models('b-model', 'a-model')
})
afterEach(() => {
  closeLog()
  rmSync(folder, { recursive: true, force: true })
})

describe('the address', () => {
  it('@spec ASK-007.S4 has to begin with https, except on this PC', () => {
    expect(checkAddress(' https://ai.example/v1/ ')).toEqual({ ok: true, address: ELSEWHERE, isHere: false })
    expect(checkAddress('http://localhost:11434/v1')).toEqual({ ok: true, address: ADDRESSES.local, isHere: true })
    expect(checkAddress('http://127.0.0.1:1234/v1')).toMatchObject({ ok: true, isHere: true })
    for (const other of ['http://ai.example/v1', 'http://192.168.1.5:11434/v1', 'http://localhost.ai.example/v1', 'http://localhost@ai.example/v1', 'file:///C:/x', 'ftp://ai.example']) {
      expect(checkAddress(other), other).toEqual({ ok: false, reason: 'notHttps' })
    }
    for (const none of ['', 'ai.example/v1', 'https://', 'https://name:secret@ai.example/v1', 'https://ai.example/v1?key=secret', 'https://ai.example/#x']) {
      expect(checkAddress(none), none).toMatchObject({ ok: false })
    }
  })

  it('@spec ASK-007.S1 of the known makers is filled in and known again', () => {
    for (const maker of ['claude', 'openai', 'local'] as const) {
      expect(checkAddress(ADDRESSES[maker])).toMatchObject({ ok: true, address: ADDRESSES[maker] })
      expect(makerOf(ADDRESSES[maker])).toBe(maker)
    }
    expect(makerOf('http://127.0.0.1:1234/v1')).toBe('local')
    expect(makerOf(ELSEWHERE)).toBe('other')
    // However the address of Claude is entered, it is asked in the same place; a whole address of a request works as well.
    expect(checkAddress('https://api.anthropic.com')).toMatchObject({ address: ADDRESSES.claude })
    expect(checkAddress('https://ai.example/v1/chat/completions')).toMatchObject({ address: ELSEWHERE })
  })
})

describe('checking and storing', () => {
  it('@spec ASK-007.S2 ASK-007.S3 asks for the models with the key, stores what was accepted, and shows only the end of the key', async () => {
    const ai = store()
    expect(ai.getOwnAi()).toBeNull()
    expect(await ai.saveOwnAi({ address: ELSEWHERE, key: ` ${AI_KEY}\n`, model: null })).toEqual({ ok: true })
    expect(sent.map(({ url }) => url)).toEqual([`${ELSEWHERE}/models`])
    expect(sent[0]!.init).toMatchObject({ headers: { authorization: `Bearer ${AI_KEY}` }, redirect: 'error', credentials: 'omit' })
    expect(sent[0]!.init.body).toBeUndefined()
    expect(ai.getOwnAi()).toEqual({ address: ELSEWHERE, keyEnd: '9876', model: null, models: ['a-model', 'b-model'] })
    // Without a model nothing can be asked. One that the address does not offer is not taken.
    expect(ai.connected()).toBeNull()
    expect(ai.chooseModel('c-model')).toBe(false)
    expect(ai.connected()).toBeNull()
    expect(ai.chooseModel('b-model')).toBe(true)
    expect(store().connected()?.model).toBe('b-model')
    expect(sent).toHaveLength(1)

    expect(ai.removeOwnAi()).toBe(true)
    expect(ai.getOwnAi()).toBeNull()
    expect(readdirSync(folder).filter((name) => name.startsWith('own-ai'))).toEqual([])
  })

  it('@spec ASK-007.S2 stores nothing when the key is refused or nobody answers, and keeps what was there', async () => {
    const ai = store()
    const input = { address: ELSEWHERE, key: AI_KEY, model: null }
    answer = () => json({ error: { message: `Incorrect key ${AI_KEY}` } }, 401)
    expect(await ai.saveOwnAi(input)).toEqual({ ok: false, reason: 'rejected' })
    answer = () => Promise.reject(new TypeError('net::ERR_NAME_NOT_RESOLVED'))
    expect(await ai.saveOwnAi(input)).toEqual({ ok: false, reason: 'offline' })
    answer = () => Promise.reject(new TypeError('net::ERR_FAILED', { cause: new Error('Redirect was cancelled') }))
    expect(await ai.saveOwnAi(input)).toEqual({ ok: false, reason: 'moved' })
    expect(existsSync(file)).toBe(false)
    answer = () => models('a-model')
    await ai.saveOwnAi(input)
    answer = () => json({}, 403)
    expect(await ai.saveOwnAi({ ...input, key: 'another-key' })).toEqual({ ok: false, reason: 'rejected' })
    expect(ai.getOwnAi()).toMatchObject({ keyEnd: '9876' })
  })

  it('@spec ASK-007.S2 says when the address has no list of models, and saves with a typed one', async () => {
    const ai = store()
    for (const none of [() => json({ error: 'no such page' }, 404), () => json({ data: [] }), () => new Response('<html>')]) {
      answer = none
      expect(await ai.saveOwnAi({ address: ELSEWHERE, key: AI_KEY, model: null })).toEqual({ ok: false, reason: 'noList' })
      expect(ai.getOwnAi()).toBeNull()
    }
    expect(await ai.saveOwnAi({ address: ELSEWHERE, key: AI_KEY, model: ' my-model ' })).toEqual({ ok: true })
    expect(ai.getOwnAi()).toMatchObject({ model: 'my-model', models: [] })
    expect(ai.connected()?.model).toBe('my-model')
  })

  it('@spec ASK-007.S4 needs no key for a program on this PC, and sends none then', async () => {
    const ai = store()
    expect(await ai.saveOwnAi({ address: ELSEWHERE, key: ' ', model: null })).toEqual({ ok: false, reason: 'noKey' })
    expect(await ai.saveOwnAi({ address: 'http://ai.example/v1', key: AI_KEY, model: null })).toEqual({ ok: false, reason: 'notHttps' })
    expect(sent).toEqual([])
    expect(await ai.saveOwnAi({ address: ADDRESSES.local, key: '', model: null })).toEqual({ ok: true })
    expect(sent[0]!.init.headers).toEqual({})
    expect(ai.getOwnAi()).toMatchObject({ keyEnd: null })
  })

  it('@spec ASK-007.S5 stores nothing without encryption', async () => {
    canEncrypt = false
    expect(await store().saveOwnAi({ address: ELSEWHERE, key: AI_KEY, model: null })).toEqual({ ok: false, reason: 'notStored' })
    expect(existsSync(file)).toBe(false)
  })

  it('@spec ASK-007.S5 says that a model was not stored, and keeps the one before', async () => {
    const ai = store()
    await ai.saveOwnAi({ address: ELSEWHERE, key: AI_KEY, model: null })
    ai.chooseModel('a-model')
    canEncrypt = false
    expect(ai.chooseModel('b-model')).toBe(false)
    expect(ai.connected()?.model).toBe('a-model')
  })

  it('@spec ASK-007.S3 says that something is left when it cannot be removed', async () => {
    // A folder in its place stands for a file that Windows does not let go.
    mkdirSync(join(file, 'inside'), { recursive: true })
    expect(store().removeOwnAi()).toBe(false)
    rmSync(file, { recursive: true })
    expect(store().removeOwnAi()).toBe(true)
  })

  it('@spec ASK-007.S2 tests the key at OpenRouter in a place of its own, because its list of models is public', async () => {
    const ai = store()
    const input = { address: 'https://openrouter.ai/api/v1', key: AI_KEY, model: null }
    let status = 401
    answer = (url) => (url.endsWith('/key') ? json({ error: { code: status, message: 'x' } }, status) : models('a/model'))
    expect(await ai.saveOwnAi(input)).toEqual({ ok: false, reason: 'rejected' })
    expect(existsSync(file)).toBe(false)
    expect(sent.map(({ url }) => url)).toEqual(['https://openrouter.ai/api/v1/models', 'https://openrouter.ai/api/v1/key'])
    expect(sent[1]!.init).toMatchObject({ headers: { authorization: `Bearer ${AI_KEY}` }, redirect: 'error', credentials: 'omit' })
    status = 200
    expect(await ai.saveOwnAi(input)).toEqual({ ok: true })
    expect(ai.getOwnAi()).toMatchObject({ models: ['a/model'] })
    // Nobody else is asked for it.
    sent = []
    await ai.saveOwnAi({ ...input, address: ELSEWHERE })
    expect(sent).toHaveLength(1)
  })

  it('@spec ASK-007.S6 the key lies nowhere as it is, whatever the maker answers', async () => {
    const ai = store()
    answer = () => json({ error: { message: `What is "${AI_KEY}"? And ${AI_KEY.slice(0, 10)}***?`, type: 'odd' } }, 418)
    const refused = await ai.saveOwnAi({ address: ELSEWHERE, key: AI_KEY, model: null })
    expect(refused).toEqual({ ok: false, reason: 'unexpected', said: 'What is … And …' })
    answer = () => models('a-model')
    await ai.saveOwnAi({ address: ELSEWHERE, key: AI_KEY, model: null })
    expect(readdirSync(folder)).toContain('own-ai.bin')
    for (const name of readdirSync(folder)) expect(readFileSync(join(folder, name), 'utf8'), name).not.toContain(AI_KEY.slice(0, 10))
  })
})

describe('asking', () => {
  it('@spec ASK-008.S2 ASK-008.S3 sends the general form exactly the text and the model, and nothing else', async () => {
    answer = () => json({ choices: [{ message: { role: 'assistant', content: 'Here.' }, finish_reason: 'stop' }], usage: {} })
    expect(await ask(ELSEWHERE)).toEqual({ text: 'Here.', isCut: false, tokens: null })
    expect(sent).toHaveLength(1)
    const { url, init } = sent[0]!
    expect(url).toBe(`${ELSEWHERE}/chat/completions`)
    expect(init).toMatchObject({ method: 'POST', redirect: 'error', credentials: 'omit' })
    expect(init.headers).toEqual({ 'content-type': 'application/json', authorization: `Bearer ${AI_KEY}` })
    expect(JSON.parse(init.body as string)).toEqual({ model: 'model-x', messages: [{ role: 'user', content: 'The prompt.' }] })
  })

  it('@spec ASK-008.S2 ASK-008.S3 asks Claude in its own form, and leaves out what it thought', async () => {
    answer = () => json({ content: [{ type: 'thinking', thinking: 'Hm.', signature: 'x' }, { type: 'text', text: 'Here ' }, { type: 'text', text: 'it is.' }], stop_reason: 'end_turn' })
    expect(await ask(ADDRESSES.claude)).toEqual({ text: 'Here it is.', isCut: false, tokens: null })
    const { url, init } = sent[0]!
    expect(url).toBe('https://api.anthropic.com/v1/messages')
    expect(init.headers).toEqual({ 'content-type': 'application/json', authorization: `Bearer ${AI_KEY}`, 'anthropic-version': '2026-10-21' })
    expect(JSON.parse(init.body as string)).toEqual({ model: 'model-x', max_tokens: 20_000, messages: [{ role: 'user', content: 'The prompt.' }] })

    answer = () => models('claude-new', 'claude-a')
    expect(await createOwnAi(fetch).models({ address: ADDRESSES.claude, key: AI_KEY })).toEqual(['claude-new', 'claude-a'])
    expect(sent[1]!.url).toBe('https://api.anthropic.com/v1/models?limit=1000')
  })

  it.each([
    ['rejected', 401, { error: { type: 'authentication_error', message: 'x' } }],
    ['rejected', 403, 'no json'],
    ['model', 404, { error: { type: 'not_found_error' } }],
    ['model', 400, { error: { code: 'model_not_found' } }],
    ['credit', 402, { error: { type: 'billing_error' } }],
    ['credit', 429, { error: { type: 'rate_limit_error', details: { error_code: 'enforced_spend_limit_reached' } } }],
    ['credit', 429, { error: { type: 'insufficient_quota', code: 'credit_balance_exhausted' } }],
    // platform.claude.com/docs/en/api/rate-limits: a limit the player has set there comes as a bad request.
    ['credit', 400, { error: { type: 'invalid_request_error', message: 'You have reached your specified API usage limits. You will regain access on 2027-01-01 at 00:00 UTC.' } }],
    ['credit', 400, { error: { type: 'invalid_request_error', message: 'You have reached your specified workspace API usage limits.' } }],
    ['credit', 400, { error: { type: 'invalid_request_error', message: 'Your credit balance is too low to access the Anthropic API.' } }],
    ['unexpected', 400, { error: { type: 'invalid_request_error', message: 'max_tokens: You have reached your specified end.' } }],
    ['limit', 429, { error: { type: 'rate_limit_error' } }],
    ['server', 529, { error: { type: 'overloaded_error' } }],
  ])('@spec ASK-008.S5 says "%s" for %i', async (problem, status, body) => {
    answer = () => json(body, status)
    await expect(ask(ELSEWHERE)).rejects.toMatchObject({ problem })
  })

  it('@spec ASK-008.S5 knows an answer that was declined, cut off or is none', async () => {
    const chat = (content: unknown, finish_reason: string, refusal?: string) => json({ choices: [{ message: { content, refusal }, finish_reason }] })
    answer = () => json({ content: [], stop_reason: 'refusal' })
    await expect(ask(ADDRESSES.claude)).rejects.toMatchObject({ problem: 'declined' })
    answer = () => chat(null, 'stop', 'I cannot.')
    await expect(ask(ELSEWHERE)).rejects.toMatchObject({ problem: 'declined' })
    answer = () => chat('', 'content_filter')
    await expect(ask(ELSEWHERE)).rejects.toMatchObject({ problem: 'declined' })
    answer = () => json({ content: [{ type: 'thinking' }], stop_reason: 'max_tokens' })
    await expect(ask(ADDRESSES.claude)).rejects.toMatchObject({ problem: 'cutOff' })
    // What there is of it is not lost.
    answer = () => chat('Half', 'length')
    expect(await ask(ELSEWHERE)).toEqual({ text: 'Half', isCut: true, tokens: null })
    for (const odd of [() => new Response('<html>'), () => json({}), () => chat(' ', 'stop')]) {
      answer = odd
      await expect(ask(ELSEWHERE)).rejects.toMatchObject({ problem: 'unexpected' })
    }
  })

  it('stops when it is told to', async () => {
    const stop = new AbortController()
    answer = () => new Promise((_done, fail) => stop.signal.addEventListener('abort', () => fail(stop.signal.reason)))
    const asked = ask(ELSEWHERE, stop.signal)
    stop.abort()
    await expect(asked).rejects.toBe(stop.signal.reason)
  })
})

describe('a chat', () => {
  const turns = [
    { role: 'user' as const, content: 'The data.\nThe first question.' },
    { role: 'assistant' as const, content: 'The first answer.' },
    { role: 'user' as const, content: 'The second question.' },
  ]
  const chat = (address: string) => createOwnAi(fetch).chat({ address, key: AI_KEY }, 'model-x', turns, new AbortController().signal)
  const body = () => JSON.parse(sent.at(-1)!.init.body as string)
  const ofClaude = (usage?: unknown) => json({ content: [{ type: 'text', text: 'Yes.' }], stop_reason: 'end_turn', usage })
  const ofOthers = (usage?: unknown) => json({ choices: [{ message: { content: 'Yes.' }, finish_reason: 'stop' }], usage })

  it('@spec ASK-009.S3 sends every turn unchanged, and asks only Claude to keep what was sent', async () => {
    answer = () => ofOthers()
    await chat(ELSEWHERE)
    expect(sent.at(-1)!.url).toBe(`${ELSEWHERE}/chat/completions`)
    expect(body()).toEqual({ model: 'model-x', messages: turns })
    answer = () => ofClaude()
    await chat(ADDRESSES.claude)
    expect(sent.at(-1)!.url).toBe('https://api.anthropic.com/v1/messages')
    expect(body()).toEqual({ model: 'model-x', max_tokens: 20_000, messages: turns, cache_control: { type: 'ephemeral' } })
    // One question alone, as on SCR-facts, stays as it was.
    await ask(ADDRESSES.claude)
    expect(body()).not.toHaveProperty('cache_control')
    answer = () => ofOthers()
    await ask(ELSEWHERE)
    expect(body()).toEqual({ model: 'model-x', messages: [{ role: 'user', content: 'The prompt.' }] })
  })

  it('@spec ASK-009.S3 counts at Claude what was kept from before as sent', async () => {
    const tokensFor = async (usage: unknown) => {
      answer = () => ofClaude(usage)
      return (await chat(ADDRESSES.claude)).tokens
    }
    expect(await tokensFor({ input_tokens: 10, output_tokens: 7, cache_creation_input_tokens: 100, cache_read_input_tokens: 1_000 })).toEqual({ sent: 1_110, received: 7 })
    expect(await tokensFor({ input_tokens: 10, output_tokens: 7 })).toEqual({ sent: 10, received: 7 })
    expect(await tokensFor({ input_tokens: 10, output_tokens: 7, cache_creation_input_tokens: null, cache_read_input_tokens: 'many' })).toEqual({ sent: 10, received: 7 })
    for (const odd of [undefined, null, 'none', {}, { input_tokens: 10 }, { output_tokens: 7, cache_read_input_tokens: 5 }, { input_tokens: -1, output_tokens: 7 }, { input_tokens: 1.5, output_tokens: 7 }, { input_tokens: '10', output_tokens: 7 }]) {
      expect(await tokensFor(odd), JSON.stringify(odd)).toBeNull()
    }
  })

  it('@spec ASK-009.S3 reads the tokens of the general form, and none when they are missing or odd', async () => {
    const found = async (usage: unknown) => {
      answer = () => ofOthers(usage)
      return chat(ELSEWHERE)
    }
    expect(await found({ prompt_tokens: 900, completion_tokens: 40, total_tokens: 940 })).toEqual({ text: 'Yes.', isCut: false, tokens: { sent: 900, received: 40 } })
    expect((await found({ prompt_tokens: 0, completion_tokens: 0 })).tokens).toEqual({ sent: 0, received: 0 })
    for (const odd of [undefined, null, 5, {}, { prompt_tokens: 900 }, { completion_tokens: 40 }, { prompt_tokens: -1, completion_tokens: 40 }, { prompt_tokens: 'x', completion_tokens: 40 }]) {
      // The answer is not lost over it.
      expect(await found(odd), JSON.stringify(odd)).toEqual({ text: 'Yes.', isCut: false, tokens: null })
    }
  })
})
