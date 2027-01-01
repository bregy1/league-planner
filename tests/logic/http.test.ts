// What every source has in common: no answer may fill the memory of the PC. spec: NFR-SEC-001, ADR-0003
import { describe, expect, it } from 'vitest'
import { getAny, getBytes, getJson, getText, type Fetch } from '../../src/sources/http'

const MB = 1_000_000

/** An answer that never ends, and how much of it was taken. */
function endless(status = 200) {
  const taken = { pieces: 0, ended: false }
  const fetch: Fetch = async () =>
    new Response(
      new ReadableStream<Uint8Array>(
        {
          pull(controller) {
            taken.pieces++
            controller.enqueue(new Uint8Array(MB).fill(32))
          },
          cancel: () => void (taken.ended = true),
        },
        { highWaterMark: 0 },
      ),
      { status },
    )
  return { taken, fetch }
}
const signal = () => new AbortController().signal

describe('an answer that is too long', () => {
  it.each([
    ['text', (fetch: Fetch) => getText(fetch, 'https://a.example/')],
    ['JSON', (fetch: Fetch) => getJson(fetch, 'https://a.example/')],
    ['a picture', (fetch: Fetch) => getBytes(fetch, 'https://a.example/')],
    ['an answer of an own AI', (fetch: Fetch) => getAny(fetch, 'https://a.example/', { signal: signal() })],
  ])('is left as soon as it is, for %s', async (_what, get) => {
    const { taken, fetch } = endless()
    await expect(get(fetch)).rejects.toMatchObject({ problem: 'unexpected' })
    expect(taken.pieces).toBeLessThanOrEqual(12)
    await expect.poll(() => taken.ended).toBe(true)
  })

  it('is left as well when it refuses something', async () => {
    const { taken, fetch } = endless(400)
    await expect(getAny(fetch, 'https://a.example/', { signal: signal() })).rejects.toMatchObject({ problem: 'unexpected' })
    expect(taken.pieces).toBeLessThanOrEqual(12)
  })
})

it('puts the pieces of an answer together, also in the middle of a letter', async () => {
  const bytes = new TextEncoder().encode('{"name":"Bärenbiss 🐻"}')
  const fetch: Fetch = async () =>
    new Response(
      new ReadableStream({
        start(controller) {
          for (const byte of bytes) controller.enqueue(new Uint8Array([byte]))
          controller.close()
        },
      }),
    )
  expect(await getJson(fetch, 'https://a.example/')).toEqual({ name: 'Bärenbiss 🐻' })
  expect((await getBytes(fetch, 'https://a.example/')).body).toEqual(bytes)
  expect(await getAny(async () => new Response(null, { status: 204 }), 'https://a.example/', { signal: signal() })).toEqual({ status: 204, text: '' })
})

it('ends in the middle of an answer when it is told to', async () => {
  const stop = new AbortController()
  const fetch: Fetch = async (_url, init) =>
    new Response(new ReadableStream({ start: (controller) => init!.signal!.addEventListener('abort', () => controller.error(init!.signal!.reason)) }))
  const asked = getAny(fetch, 'https://a.example/', { signal: stop.signal })
  setTimeout(() => stop.abort(), 20)
  const failure: unknown = await asked.catch((error: unknown) => error)
  expect(failure).toBe(stop.signal.reason)
  expect(failure).toMatchObject({ name: 'AbortError' })
})
