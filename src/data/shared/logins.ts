// What only the owner of the shared database may do with the logins behind the activation codes.
// spec: TEAM-012.S3, TEAM-012.S4, TEAM-012.S5
import type { Sql } from './sql'

export interface NewLogin {
  /** `friend_` and random letters. */
  login: string
  /** Made from 32 random bytes; only printable characters without a space. */
  password: string
  name: string
  /** The player and the accounts the code is made for. spec: TEAM-003 */
  player: string | null
  accounts: { region: string; name: string; tag: string }[]
}

export async function makeLogin(sql: Sql, { login, password, name, player, accounts }: NewLogin): Promise<void> {
  // As text: a driver would send a list as an array of PostgreSQL.
  await sql.query('select ltp.make_login($1, $2, $3, $4, $5::text::jsonb)', [login, password, name, player, JSON.stringify(accounts)])
}

/**
 * Once more, now that the change can be seen by all: until then somebody could still come in with the old password.
 * False when the database does not let the owner end connections.
 */
async function endSessions(sql: Sql, login: string): Promise<boolean> {
  const [row] = await sql.query<{ ended: number | null }>('select ltp.end_sessions($1) as ended', [login])
  return row!.ended !== null
}

/** False when a connection that is open with the old password may go on. */
export async function newPassword(sql: Sql, login: string, password: string): Promise<boolean> {
  await sql.query('select ltp.new_password($1, $2)', [login, password])
  return endSessions(sql, login)
}

/** Also with false, an open connection can do nothing any more: it is not in the group. */
export async function blockLogin(sql: Sql, login: string): Promise<boolean> {
  await sql.query('select ltp.block_login($1)', [login])
  return endSessions(sql, login)
}

export async function unblockLogin(sql: Sql, login: string): Promise<void> {
  await sql.query('select ltp.unblock_login($1)', [login])
}
