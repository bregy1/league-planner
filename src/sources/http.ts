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

/** No real answer comes near this. Anything longer would only keep the app busy. */
const LONGEST = 10_000_000

/** What Chromium calls it when there is no way to the internet, other than a server that hangs up. */
const NO_NETWORK = /ERR_(INTERNET_DISCONNECTED|NETWORK_|NAME_|DNS_|ADDRESS_|PROXY_)/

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
    if (signal?.aborted) throw signal.reason
    if (error instanceof SourceError) throw error
    const { message, cause } = error as Error
    if (moved && /redirect/i.test(`${message} ${(cause as Error | undefined)?.message}`)) throw new SourceError(moved)
    if (timeout.aborted || (error as Error).name === 'TimeoutError') throw new SourceError('timeout')
    throw new SourceError('offline', undefined, !NO_NETWORK.test(message))
  }
}

export function getText(fetch: Fetch, url: string, request: Request = {}) {
  return get(fetch, url, request, async (response) => {
    const text = await response.text()
    if (text.length > LONGEST) throw new SourceError('unexpected')
    return text
  })
}

export function getBytes(fetch: Fetch, url: string) {
  return get(fetch, url, {}, async (response) => new Uint8Array(await response.arrayBuffer()))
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
