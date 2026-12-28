// Who plays where in a team.
import { ROLES, type Role } from './match'

export interface LineupPlayer {
  id: string
  /** Chosen by hand, or null. */
  role: Role | null
  /** A substitute by choice. */
  substitute: boolean
  /** Loaded games by role. */
  games: Partial<Record<Role, number>>
}

export interface Place {
  role: Role | null
  substitute: boolean
}

/** So that a free role is filled also by somebody who never played it. Far below any difference between shares. */
const FILLED = 1e-6
const NOISE = 1e-9

const total = ({ games }: LineupPlayer) => ROLES.reduce((sum, role) => sum + (games[role] ?? 0), 0)

const mostPlayed = ({ games }: LineupPlayer): Role | null =>
  ROLES.filter((role) => (games[role] ?? 0) > 0).toSorted((a, b) => games[b]! - games[a]!)[0] ?? null

/**
 * The free roles for these players, so that the sum of their shares is the highest. All ways are tried.
 * Of equally good ways, the one that serves the player entered first wins.
 */
function spread(players: LineupPlayer[], free: Role[]): Map<string, Role> {
  const known = new Map<string, { value: number; roles: Map<string, Role> }>()
  function best(index: number, open: Role[]): { value: number; roles: Map<string, Role> } {
    const player = players[index]
    if (!player) return { value: 0, roles: new Map() }
    const key = `${index} ${open.join()}`
    const before = known.get(key)
    if (before) return before

    const share = (role: Role) => (player.games[role] ?? 0) / total(player)
    let found: { value: number; roles: Map<string, Role> } | null = null
    // The order decides between equal values: a place before none, then the role the player knows better.
    for (const role of [...open.toSorted((a, b) => share(b) - share(a)), null]) {
      const rest = best(index + 1, open.filter((other) => other !== role))
      const value = rest.value + (role ? share(role) + FILLED : 0)
      if (found && value <= found.value + NOISE) continue
      found = { value, roles: role ? new Map([...rest.roles, [player.id, role]]) : rest.roles }
    }
    known.set(key, found!)
    return found!
  }
  return best(0, free).roles
}

/** spec: SCOUT-011, SCOUT-004.S3 — `players` in the order in which they were entered. */
export function lineup(players: LineupPlayer[]): Map<string, Place> {
  const starters = new Map<Role, string>()
  for (const { id, role, substitute } of players) if (role && !substitute && !starters.has(role)) starters.set(role, id)
  const open = players.filter((player) => !player.role && !player.substitute && total(player) > 0)
  const given = spread(open, ROLES.filter((role) => !starters.has(role)))

  return new Map(
    players.map((player): [string, Place] => {
      const { id, role, substitute } = player
      if (role) return [id, { role, substitute: substitute || starters.get(role) !== id }]
      const found = given.get(id)
      if (found) return [id, { role: found, substitute: false }]
      // Without a game there is nothing to say yet (SCOUT-011.S5).
      return [id, { role: mostPlayed(player), substitute: substitute || total(player) > 0 }]
    }),
  )
}
