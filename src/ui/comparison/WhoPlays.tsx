import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ROLES } from '../../core/match'
import { Choice } from '../Choice'
import { RankName } from '../RankName'
import { RoleSymbol } from '../RoleSymbol'
import { wholeNumber } from '../time'
import { useAnswer } from '../useAnswer'

interface Props {
  /** The team. */
  id: string
  name: string
  /** Who was chosen, of this team and perhaps of the other one as well. Nobody: the first line-up plays. */
  lineup: string[]
  /** `members`: everybody of the team. */
  onLineup(players: string[], members: string[]): void
  /** When the team can be another one. */
  changes: unknown[]
  disabled?: boolean
  /** Under the list, such as "Keep for the match". */
  after?(players: string[], members: string[]): ReactNode
  /** For a team of five or fewer, where there is nothing to choose. */
  children?: ReactNode
  locale: string
}

const FIVE = ROLES.length
const keyOf = (ids: string[]) => ids.toSorted().join()

/** Everybody of a team with more than five, and a tick for those who play. spec: IMP-005 */
export function WhoPlays({ id, name, lineup, onLineup, changes, disabled = false, after, children, locale }: Props) {
  const { t } = useTranslation()
  const squad = useAnswer(() => window.api.getSquad(id, lineup), [id, keyOf(lineup), ...changes])
  const [open, setOpen] = useState(false)
  /** What was chosen here last: then fewer than five are on the way to another five, and not a substitute for one role. */
  const [touched, setTouched] = useState<string | null>(null)
  if (!squad) return squad === null ? children : null
  const { players } = squad
  const members = players.map(({ id }) => id)
  const chosen = members.filter((each) => lineup.includes(each))
  const ticked = chosen.length >= FIVE || (chosen.length > 0 && touched === keyOf(chosen)) ? chosen : players.flatMap(({ id, plays }) => (plays ? id : []))
  const isFull = ticked.length >= FIVE
  function turn(player: string, on: boolean) {
    const next = on ? [...ticked, player] : ticked.filter((each) => each !== player)
    setTouched(keyOf(next))
    onLineup(next, members)
  }
  const five = players.filter((player) => ticked.includes(player.id))
  return (
    <details className="whoPlays" open={open}>
      <summary
        // The state is ours, so that a click that is still on its way counts only once.
        onClick={(event) => {
          event.preventDefault()
          setOpen(!open)
        }}
      >
        <b>{t('five.title', { name })}</b> <span className="dim">{five.map((player) => player.name).join(', ')}</span>
      </summary>
      <fieldset disabled={disabled} aria-label={t('five.title', { name })}>
        <ul>
          {players.map((player) => {
            const isOn = ticked.includes(player.id)
            return (
              <li key={player.id}>
                <label>
                  <input type="checkbox" checked={isOn} disabled={!isOn && isFull} onChange={({ target }) => turn(player.id, target.checked)} />
                  <RoleSymbol role={player.role} text={player.role ? undefined : t('teams.role.later')} />
                  <span>{player.name}</span>
                  <small className="dim">
                    <RankName rank={player.rank} />
                  </small>
                </label>
              </li>
            )
          })}
        </ul>
        <p className="dim" role="status">
          {isFull ? t('five.full') : t('five.part', { n: wholeNumber(locale, ticked.length) })}
        </p>
        {/* spec: IMP-005.S3 */}
        {squad.open.map((role) => (
          <p key={role} className="openRole">
            <span>{t('five.open', { role: t(`role.${role}`) })}</span>{' '}
            <Choice
              label={t('five.open.give', { role: t(`role.${role}`) })}
              value=""
              options={[['', t('five.open.choose')], ...five.map((player) => [player.id, player.name] as const)]}
              onChange={(player) => player && void window.api.setPlayerRole(player, role)}
              opensFirst
            />
          </p>
        ))}
        {after?.(ticked, members)}
      </fieldset>
    </details>
  )
}
