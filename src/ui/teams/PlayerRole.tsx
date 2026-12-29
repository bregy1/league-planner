import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ROLES, type Role } from '../../core/match'
import type { TeamPlayer } from '../../core/team'
import { Choice } from '../Choice'
import { RoleDrawing } from '../RoleSymbol'

interface Props {
  player: TeamPlayer
  /** Null: from their games. */
  onRole(player: TeamPlayer, role: Role | null): Promise<void>
}

/** The symbol of the role, and a click on it changes the role. It follows at once; the app confirms it when it is stored. spec: SCOUT-011, SCOUT-032.S1 */
export function PlayerRole({ player, onRole }: Props) {
  const { t } = useTranslation()
  const { name, role, chosen } = player
  const [next, setNext] = useState<Role | null>()
  useEffect(() => {
    if (next === chosen.role) setNext(undefined)
  }, [next, chosen.role])
  const mine = next === undefined ? chosen.role : next
  const named = (each: Role) => t(`role.${each}`)
  const byYou = (each: Role) => t('teams.role.byYou', { role: named(each) })
  // The entry for "not chosen" names the suggestion, so that the same role can still be chosen for good.
  const open = mine ? t('teams.role.fromGames') : role ? t('teams.role.suggestion', { role: named(role) }) : t('teams.role.later')

  function choose(value: Role | '') {
    setNext(value || null)
    onRole(player, value || null).catch(() => setNext(undefined))
  }
  return (
    <span className="teams-role" data-suggested={!mine || undefined}>
      <RoleDrawing role={mine ?? role} />
      <Choice
        label={t('teams.role.of', { name })}
        title={t('teams.role.now', { role: mine ? byYou(mine) : open })}
        value={mine ?? ''}
        options={[['', open], ...ROLES.map((each) => [each, each === mine ? byYou(each) : named(each)] as const)]}
        onChange={choose}
        opensFirst
      />
    </span>
  )
}
