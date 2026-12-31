// A player in a sentence: the symbol of the lane, the name, and a click opens the profile. spec: SCOUT-047
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'
import type { Side } from '../../core/fixture'
import type { Role } from '../../core/match'
import { EnemyOfMatch, OpensPlayers } from '../comparison/PlayerName'
import { opensPlayer } from '../comparison/openPlayers'
import { RoleDrawing } from '../RoleSymbol'

export interface PlayerInTextProps {
  /** Null: nobody is known here, and the champion stands in the place of the name. */
  player: { id: string; name: string } | null
  /** Null: the lane is not known, so there is no symbol. */
  role: Role | null
  side: Side
  /** What they play, when the sentence is about it: it stands behind the name. */
  champion?: { id: number; name: string } | null
  /** Without it the champion is left out, for a sentence that names it already. */
  named?: boolean
}

export function PlayerInText({ player, role, side, champion = null, named = true }: PlayerInTextProps) {
  const { t } = useTranslation()
  const open = useContext(OpensPlayers)
  const team = useContext(EnemyOfMatch)
  const shown = player?.name ?? champion?.name ?? ''
  const spoken = role ? `${shown}, ${t(`role.${role}`)}` : shown
  const content = (
    <>
      {role && <RoleDrawing role={role} />}
      <span aria-hidden="true">{shown}</span>
      <span className="said">{spoken}</span>
    </>
  )
  return (
    <>
      {player && role && team !== null ? (
        <button type="button" className={`inText ${side}`} {...opensPlayer((tab) => open({ team, player: player.id, name: player.name, role, side, champion: champion?.id ?? null }, tab))}>
          {content}
        </button>
      ) : (
        <span className={`inText ${side}`}>{content}</span>
      )}
      {named && player && champion && ` (${champion.name})`}
    </>
  )
}
