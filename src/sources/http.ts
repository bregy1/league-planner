import type { Problem } from '../core/types'

export type Fetch = (url: string, init?: RequestInit) => Promise<Response>

export class SourceError extends Error {
  constructor(
    readonly problem: Problem,
    /** How long the source asks to wait. */
    readonly waitSeconds?: number,
    /** False when the request cannot have left this PC. */
    readonly sent = true,
  ) {
    super(problem)
  }
}

/**
 * spec: NFR-PRIV-001 — refuses every address that is not on the list.
 * Redirects are refused too: they could carry the Riot key to another address.
 * Cookies are neither kept nor sent, so that no source can recognise the player.
 */
export function onlyKnownSources(fetch: Fetch, origins: string[]): Fetch {
  return async (url, init) => {
    if (!origins.includes(new URL(url).origin)) throw new Error(`Not a known source: ${new URL(url).origin}`)
    return fetch(url, { ...init, redirect: 'error', credentials: 'omit' })
  }
}

export interface Request {
  method?: 'POST'
  body?: string
  headers?: Record<string, string>
  signal?: AbortSignal
  /** What a refused redirect means. Otherwise it counts as no connection. */
  moved?: Problem
}

/** In bytes. No real answer comes near this. Anything longer would only keep the app busy and fill the memory. */
const LONGEST = 10_000_000

/** Taken piece by piece, so that an answer that is too long is left as soon as it is. */
async function bytesOf({ body }: Response): Promise<Uint8Array> {
  const pieces: Uint8Array[] = []
  let length = 0
  const reader = body?.getReader()
  for (let next = await reader?.read(); next && !next.done; next = await reader!.read()) {
    length += next.value.byteLength
    if (length > LONGEST) {
      // Not waited for: the source may not answer to that either.
      reader!.cancel().catch(() => {})
      throw new SourceError('unexpected')
    }
    pieces.push(next.value)
  }
  const whole = new Uint8Array(length)
  let at = 0
  for (const piece of pieces) {
    whole.set(piece, at)
    at += piece.byteLength
  }
  return whole
}

const textOf = async (response: Response) => new TextDecoder().decode(await bytesOf(response))

/** What Chromium calls it when there is no way to the internet, other than a server that hangs up. */
const NO_NETWORK = /ERR_(INTERNET_DISCONNECTED|NETWORK_|NAME_|DNS_|ADDRESS_|PROXY_)/

/** What it means when no answer came at all, or not all of it. */
function broken(error: unknown, { signal, moved }: Request, isLate = false): unknown {
  if (signal?.aborted) return signal.reason
  if (error instanceof SourceError) return error
  const { name, message, cause } = error as Error
  if (moved && /redirect/i.test(`${message} ${(cause as Error | undefined)?.message}`)) return new SourceError(moved)
  if (isLate || name === 'TimeoutError') return new SourceError('timeout')
  return new SourceError('offline', undefined, !NO_NETWORK.test(message))
}

/** Returns only complete, successful answers. Everything else is a SourceError, or the reason of `signal`. */
async function get<T>(fetch: Fetch, url: string, { headers = {}, signal, moved, ...rest }: Request, read: (r: Response) => Promise<T>) {
  const timeout = AbortSignal.timeout(10_000)
  try {
    const response = await fetch(url, { ...rest, headers, signal: signal ? AbortSignal.any([timeout, signal]) : timeout })
    const { status } = response
    if (status === 401 || status === 403) throw new SourceError('rejected')
    // Riot answers 400 for a player ID that belongs to another key.
    if (status === 400 || status === 404) throw new SourceError('notFound')
    if (status === 429) throw new SourceError('limit', Number(response.headers.get('retry-after')) || undefined)
    if (status >= 500) throw new SourceError('server')
    if (!response.ok) throw new SourceError('unexpected')
    return { body: await read(response), headers: response.headers }
  } catch (error) {
    throw broken(error, { ...(signal && { signal }), ...(moved && { moved }) }, timeout.aborted)
  }
}

/** Any complete answer, also one that refuses: what it says is for the caller to read, and `signal` is the only limit of time. */
export async function getAny(fetch: Fetch, url: string, { moved, ...request }: Request & { signal: AbortSignal }): Promise<{ status: number; text: string }> {
  try {
    const response = await fetch(url, request)
    return { status: response.status, text: await textOf(response) }
  } catch (error) {
    throw broken(error, { signal: request.signal, ...(moved && { moved }) })
  }
}

export function getText(fetch: Fetch, url: string, request: Request = {}) {
  return get(fetch, url, request, textOf)
}

export function getBytes(fetch: Fetch, url: string) {
  return get(fetch, url, {}, bytesOf)
}

export function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    throw new SourceError('unexpected')
  }
}

export async function getJson(fetch: Fetch, url: string, request: Request = {}): Promise<unknown> {
  return parseJson((await getText(fetch, url, request)).body)
}
