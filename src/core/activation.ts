/** What an app needs to get into the shared database. */
export interface Access {
  /** The address, without the part for the pooled way in. */
  host: string
  database: string
  login: string
  password: string
}

export type ReadAccess = { ok: true; access: Access } | { ok: false; reason: 'notACode' | 'incomplete' }

/** The number is the version of the form. */
const START = 'LTP1-'
const DIGITS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'
const BASE = BigInt(DIGITS.length)
const BYTE = 256n
const CHECK_BYTES = 4

/**
 * Only there, and nowhere else, may an app be sent by a code or a login that was pasted.
 * spec: TEAM-012.S7
 */
const isNeon = (host: string) => /^ep-[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(host) && host.endsWith('.neon.tech')
const isName = (text: string) => /^[A-Za-z_][A-Za-z0-9_-]{0,62}$/.test(text)
const isUsable = ({ host, database, login, password }: Access) => isNeon(host) && isName(database) && isName(login) && /^[\x21-\x7e]+$/.test(password)

/** FNV-1a. It finds a code that was cut off or mistyped, and protects nothing. */
function checkOf(bytes: Uint8Array): number[] {
  let sum = 0x811c9dc5
  for (const byte of bytes) sum = Math.imul(sum ^ byte, 0x01000193) >>> 0
  return [24, 16, 8, 0].map((shift) => (sum >>> shift) & 0xff)
}

/** Only letters and digits, so that a double click marks nearly all of it and no chat changes it. spec: TEAM-012.S3 */
export function makeCode({ host, database, login, password }: Access): string {
  const bytes = new TextEncoder().encode([host, database, login, password].join('\n'))
  // The 1 in front keeps what would be zeros at the beginning.
  let number = 1n
  for (const byte of [...bytes, ...checkOf(bytes)]) number = number * BYTE + BigInt(byte)
  let text = ''
  for (; number > 0n; number /= BASE) text = DIGITS[Number(number % BASE)] + text
  return START + text
}

/** spec: TEAM-001.S2 */
export function readCode(input: string): ReadAccess {
  // A chat may break it into lines.
  const code = input.replace(/\s+/g, '')
  if (!code.startsWith(START)) return { ok: false, reason: 'notACode' }
  const incomplete = { ok: false, reason: 'incomplete' } as const
  let number = 0n
  for (const digit of code.slice(START.length)) {
    const value = DIGITS.indexOf(digit)
    if (value < 0) return incomplete
    number = number * BASE + BigInt(value)
  }
  const all: number[] = []
  for (; number > 1n; number /= BYTE) all.unshift(Number(number % BYTE))
  const bytes = Uint8Array.from(all.slice(0, -CHECK_BYTES))
  if (number !== 1n || checkOf(bytes).join() !== all.slice(-CHECK_BYTES).join()) return incomplete
  const [host, database, login, password, ...more] = new TextDecoder().decode(bytes).split('\n')
  if (host === undefined || database === undefined || login === undefined || password === undefined || more.length > 0) return incomplete
  const access = { host, database, login, password }
  return isUsable(access) ? { ok: true, access } : { ok: false, reason: 'notACode' }
}

/** What Neon shows under "Connect", also with the command around it. Null when it is something else. spec: TEAM-012.S1, TEAM-012.S7 */
export function readOwnerLogin(input: string): Access | null {
  const address = /postgres(?:ql)?:\/\/[^\s'"]+/.exec(input)?.[0]
  if (!address || !URL.canParse(address)) return null
  const { hostname, pathname, username, password } = new URL(address)
  try {
    const access = {
      host: hostname.toLowerCase().replace(/^([^.]+)-pooler\./, '$1.'),
      database: decodeURIComponent(pathname.slice(1)),
      login: decodeURIComponent(username),
      password: decodeURIComponent(password),
    }
    return isUsable(access) ? access : null
  } catch {
    return null
  }
}
