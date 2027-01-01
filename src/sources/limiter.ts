/** Time as the limiter sees it, so that tests do not have to wait. */
export interface Clock {
  now(): number
  wait(ms: number, signal?: AbortSignal): Promise<void>
}

interface Limit {
  count: number
  ms: number
}

/** Development and personal keys. Riot's answers correct it if a key allows something else. */
const DEFAULT: Limit[] = [
  { count: 20, ms: 1_000 },
  { count: 100, ms: 120_000 },
]
/** Riot's clock starts a little later than ours. */
const MARGIN = 500
/** spec: A-25 — what may use how much of the limits: `now` is what the player waits for. */
const SHARE = { now: 1, match: 0.9, course: 0.8, team: 0.7, kills: 0.6 }
export type Priority = keyof typeof SHARE

/** "20:1,100:120" means 20 in 1 second and 100 in 120 seconds. */
function readLimits(header: string | null): Limit[] {
  return (header ?? '')
    .split(',')
    .map((part) => part.split(':').map(Number))
    .filter(([count, seconds]) => count! >= 0 && seconds! > 0)
    .map(([count, seconds]) => ({ count: count!, ms: seconds! * 1_000 }))
}

/** Sends when it is its turn. */
export type Turn = <T>(send: () => Promise<T>, signal?: AbortSignal) => Promise<T>

/** spec: ADR-0003 — one question at a time, and `pause` between the starts of two, for a source without limits of its own. */
export function createTurn(clock: Clock, pause: number): Turn {
  let sentAt = -Infinity
  let last: Promise<unknown> = Promise.resolve()
  return (send, signal) => {
    const mine = last.then(async () => {
      const wait = sentAt + pause - clock.now()
      if (wait > 0) await clock.wait(Math.min(wait, pause), signal)
      signal?.throwIfAborted()
      sentAt = clock.now()
      return send()
    })
    last = mine.catch(() => {})
    return mine
  }
}

/** spec: ACC-011 — keeps to the limits of one address of Riot. */
export function createLimiter(clock: Clock) {
  let limits = DEFAULT
  let sent: number[] = []

  const share = (limit: Limit, priority: Priority) => Math.max(1, Math.floor(limit.count * SHARE[priority]))
  const within = (ms: number) => sent.filter((at) => at > clock.now() - ms - MARGIN)

  function delay(priority: Priority): number {
    let wait = 0
    for (const limit of limits) {
      const used = within(limit.ms)
      const allowed = share(limit, priority)
      const blocking = used[used.length - allowed]
      if (blocking !== undefined) wait = Math.max(wait, blocking + limit.ms + MARGIN - clock.now())
    }
    return wait
  }

  return {
    /** How long until one more request may be sent, in milliseconds. */
    delay,

    /** Resolves when one more request may be sent, and counts it. */
    async take(priority: Priority, signal?: AbortSignal): Promise<void> {
      for (let ms = delay(priority); ms > 0; ms = delay(priority)) await clock.wait(ms, signal)
      const longest = Math.max(...limits.map((limit) => limit.ms))
      sent = [...within(longest), clock.now()]
    },

    /** Takes over limits and counts from Riot's answer, for example after the app was restarted. */
    learn(headers: Headers): void {
      const allowed = readLimits(headers.get('x-app-rate-limit')).filter((limit) => limit.count > 0)
      if (allowed.length > 0) limits = allowed
      for (const { count, ms } of readLimits(headers.get('x-app-rate-limit-count'))) {
        const missing = count - within(ms).length
        if (missing > 0) sent = [...sent, ...Array<number>(missing).fill(clock.now())]
      }
    },

    /** How long so many requests will take, in milliseconds. */
    timeFor(requests: number, priority: Priority): number {
      const times = [...sent]
      let at = clock.now()
      for (let i = 0; i < requests; i++) {
        for (const limit of limits) {
          const blocking = times[times.length - share(limit, priority)]
          if (blocking !== undefined) at = Math.max(at, blocking + limit.ms + MARGIN)
        }
        times.push(at)
      }
      return at - clock.now()
    },
  }
}

export type Limiter = ReturnType<typeof createLimiter>
