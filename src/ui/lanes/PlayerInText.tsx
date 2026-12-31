// A player in a sentence: the symbol of the lane, the name, and a click opens the profile. spec: SCOUT-047
import { useContext } from 'react'
import { useTranslation } from 'react-i18next'
import type { Side } from '../../core/fixture'
import type { Role } from '../../core/match'
import { EnemyOfMatch, OpensPlayers } from '../comparison/PlayerName'
import type { Look } from '../analysis/words'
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
  /** Instead of the way of an open match, for a page that opens players by itself. */
  open?: ((behind: boolean) => void) | undefined
  /** Another colour than that of the side: the first of two enemies. */
  look?: Look | undefined
  /** To find back to the button. */
  id?: string | undefined
}

export function PlayerInText({ player, role, side, champion = null, named = true, open: own, look = side, id }: PlayerInTextProps) {
  const { t } = useTranslation()
  const open = useContext(OpensPlayers)
  const team = useContext(EnemyOfMatch)
  const shown = player?.name ?? champion?.name ?? ''
  const openIt =
    own ??
    (player && role && team !== null ? (tab: boolean) => open({ team, player: player.id, name: player.name, role, side, champion: champion?.id ?? null }, tab) : undefined)
  // The symbol says the lane in words to a screen reader, and adds nothing to the text of the sentence.
  const content = (
    <>
      {role && (
        <span className="lane" role="img" aria-label={t(`role.${role}`)}>
          <RoleDrawing role={role} />
        </span>
      )}
      {shown}
    </>
  )
  return (
    <>
      {openIt ? (
        <button id={id} type="button" className={`inText ${look}`} {...opensPlayer(openIt)}>
          {content}
        </button>
      ) : (
        <span className={`inText ${look}`}>{content}</span>
      )}
      {named && player && champion && ` (${champion.name})`}
    </>
  )
}
