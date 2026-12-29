import { createContext, useContext } from 'react'
import type { Role } from '../../core/match'
import type { OpenPlayer, Side } from '../teams'
import { opensPlayer } from './openPlayers'

/** Opens a player from any page of the area Team, in its place or in a tab. */
export const OpensPlayers = createContext<(open: OpenPlayer, tab: boolean) => void>(() => {})
/** The enemy team of an open match. Null: it was deleted, so nobody can be opened. */
export const EnemyOfMatch = createContext<string | null>(null)

interface Props {
  player: { id: string; name: string }
  role: Role
  side: Side
  /** Theirs that is meant. */
  champion?: number | null
}

/** A name in a match that leads to the player. spec: SCOUT-023 */
export function PlayerName({ player: { id: player, name }, role, side, champion = null }: Props) {
  const open = useContext(OpensPlayers)
  const team = useContext(EnemyOfMatch)
  if (team === null) return name
  return (
    <button type="button" className="name" {...opensPlayer((tab) => open({ team, player, name, role, side, champion }, tab))}>
      {name}
    </button>
  )
}
