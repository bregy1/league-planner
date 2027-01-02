import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { ROLES } from '../../core/match'
import { TEAM_LIMITS } from '../../core/team'
import { Choice } from '../Choice'
import type { PlayerDraft } from './draft'

interface Props {
  players: PlayerDraft[]
  /** Whether what a pasted page says about each one is shown. spec: IMP-001.S2 */
  marks: boolean
  /** Whether Riot does not know this Riot ID. */
  isUnknown(riotId: string): boolean
  /** The names by which the form finds the fields again, and what is wrong with them. */
  nameField(key: number): { id: string }
  accountField(key: number): { id: string }
  error(id: string): ReactNode
  onChange(player: PlayerDraft, change: Partial<PlayerDraft>): void
  onDrop(player: PlayerDraft, riotId: string): void
  onType(player: PlayerDraft, text: string): void
  onAdd(player: PlayerDraft): void
  onMerge(from: PlayerDraft, to: PlayerDraft): void
  onRemove(player: PlayerDraft): void
}

/** The players of a team while it is being entered. spec: SCOUT-001.S3, SCOUT-002.S1, SCOUT-003, SCOUT-004 */
export function PlayerTable({ players, ...actions }: Props) {
  const { t } = useTranslation()
  return (
    <div className="teams-scroll">
      <table className="teams-table teams-entry">
        <thead>
          <tr>
            <th scope="col">{t('teams.role')}</th>
            <th scope="col">{t('teams.player')}</th>
            <th scope="col">{t('teams.form.accounts')}</th>
            <th scope="col">{t('teams.form.same')}</th>
            <th scope="col">{t('teams.form.substitute')}</th>
            <td />
          </tr>
        </thead>
        <tbody>
          {players.map((player, index) => (
            <Row key={player.key} {...{ player, index }} others={players.filter((each) => each !== player && !each.me)} {...actions} />
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Row({ player, index, others, ...props }: Omit<Props, 'players'> & { player: PlayerDraft; index: number; others: PlayerDraft[] }) {
  const { marks, isUnknown, nameField, accountField, error, onChange, onDrop, onType, onAdd, onMerge, onRemove } = props
  const { t } = useTranslation()
  const { key, name, me, role, substitute, riotIds, typed, mark } = player
  const number = index + 1
  const who = name.trim() || t('teams.form.player', { n: number })
  const [nameAt, accountAt] = [nameField(key), accountField(key)]
  return (
    <tr>
      <td>
        <Choice
          className="mine"
          label={t('teams.role.of', { name: who })}
          value={role ?? ''}
          options={[['', t('teams.role.fromGames')], ...ROLES.map((each) => [each, t(`role.${each}`)] as const)]}
          onChange={(next) => onChange(player, { role: next || null })}
        />
      </td>
      <td>
        <input
          {...nameAt}
          className="mine"
          aria-label={t('teams.form.playerName', { n: number })}
          maxLength={TEAM_LIMITS.name}
          value={name}
          onChange={(event) => onChange(player, { name: event.target.value })}
        />
        {marks && mark && <small className={mark === 'new' ? 'freshTag' : 'teams-gone'}>{t(`teams.page.mark.${mark}`)}</small>}
        {error(nameAt.id)}
      </td>
      <td>
        {me ? (
          <p className="teams-me">{t('teams.me.accounts')}</p>
        ) : (
          <>
            <div className="teams-ids">
              {riotIds.map((riotId) => (
                <span key={riotId} className="teams-id mono mine">
                  <span>
                    {riotId} {isUnknown(riotId) && <span className="teams-unknown">{t('teams.state.notFound')}</span>}
                  </span>
                  <button type="button" aria-label={t('teams.form.drop', { riotId })} onClick={() => onDrop(player, riotId)}>
                    ✕
                  </button>
                </span>
              ))}
              <input
                {...accountAt}
                className="mine mono"
                spellCheck={false}
                aria-label={t('teams.form.another.of', { name: who })}
                placeholder={t('teams.form.another')}
                value={typed}
                onChange={(event) => onType(player, event.target.value)}
                onKeyDown={(event) => {
                  if (event.key !== 'Enter') return
                  // Enter takes over the account and does not save the team.
                  event.preventDefault()
                  onAdd(player)
                }}
              />
            </div>
            {error(accountAt.id)}
          </>
        )}
      </td>
      <td>
        {!me && others.length > 0 && (
          <Choice
            label={t('teams.form.same.of', { name: who })}
            value=""
            options={[['', t('source.none')], ...others.map((other) => [String(other.key), other.name] as const)]}
            onChange={(other) => {
              const to = others.find((each) => String(each.key) === other)
              if (to) onMerge(player, to)
            }}
            opensFirst
          />
        )}
      </td>
      <td>
        <input
          type="checkbox"
          aria-label={t('teams.form.substitute.of', { name: who })}
          checked={substitute}
          onChange={(event) => onChange(player, { substitute: event.target.checked })}
        />
      </td>
      <td className="number">
        <button className="quiet" type="button" aria-label={t('teams.form.remove', { name: who })} onClick={() => onRemove(player)}>
          ✕
        </button>
      </td>
    </tr>
  )
}
