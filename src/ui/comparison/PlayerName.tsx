import { createContext, useContext } from 'react'
import type { Role } from '../../core/match'
import type { OpenPage, Side } from '../teams'
import { opensPlayer } from './openPlayers'

/** Opens a player or a game from any page, in a tab that is shown or behind the page. */
export const OpensTabs = createContext<(open: OpenPage, behind: boolean) => void>(() => {})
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
  const open = useContext(OpensTabs)
  const team = useContext(EnemyOfMatch)
  if (team === null) return name
  return (
    <button type="button" className="name" {...opensPlayer((tab) => open({ team, player, name, role, side, champion }, tab))}>
      {name}
    </button>
  )
}
