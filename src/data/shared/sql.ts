// All that is needed of a PostgreSQL driver, so that Neon's and the one of the tests both fit behind it.
import type { Access } from '../../core/activation'

/** No time there is later, in milliseconds. One far beyond any calendar could not be shown. */
export const LATEST = Date.UTC(2100, 0, 1)

export interface Sql {
  /** One statement, with $1, $2 … for the parameters. */
  query<Row = Record<string, unknown>>(text: string, params?: unknown[]): Promise<Row[]>
}

export interface SharedDb extends Sql {
  /** On one connection. Undone as a whole when `work` throws. */
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>
}

export interface Connection extends SharedDb {
  close(): Promise<void>
}

/** Nothing is asked before the first statement. `stays`: for statements that follow each other within seconds. */
export type Connect = (access: Access, stays?: boolean) => Connection

/**
 * What a shared database answers instead of rows: PostgreSQL's code, or null when nothing was heard of it. Never its own
 * words, which can repeat an address, a name or a password.
 */
export class SharedError extends Error {
  constructor(readonly code: string | null) {
    super(code === null ? 'The shared database did not answer' : `The shared database answered ${code}`)
    this.name = 'SharedError'
  }
}

/** The hours or the download of the month are used up, which PostgreSQL has no code of its own for. spec: TEAM-009.S2 */
export const USED_UP = '53400'

/** PostgreSQL's code of an error, which has five letters and digits. */
export function codeOf(error: unknown): string | null {
  const code = (error as { code?: unknown } | null)?.code
  return typeof code === 'string' && /^[0-9A-Z]{5}$/.test(code) ? code : null
}
