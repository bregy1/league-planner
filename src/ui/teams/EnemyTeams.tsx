import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { TEAM_KEPT, type Team } from '../../core/team'
import { Box } from '../Box'
import { Dialog } from '../Dialog'
import { Menu } from '../Menu'
import { count, wholeNumber } from '../time'
import { inDays, loadedShort, shownDay } from './progress'

interface Props {
  teams: Team[]
  chosen: Team | null
  onNew(): void
  onChoose(team: Team): void
  onCompare(team: Team): void
  onChange(team: Team): void
  onKeep(team: Team, kept: boolean): void
  onDelete(team: Team): void
  locale: string
}

/** spec: SCOUT-001.S1, SCOUT-009 */
export function EnemyTeams({ teams, chosen, onNew, onChoose, onCompare, onChange, onKeep, onDelete, locale }: Props) {
  const { t } = useTranslation()
  const [deleting, setDeleting] = useState<Team | null>(null)

  function keep(team: Team) {
    // Its day has passed already, so it would be gone at once, without a question (SCOUT-009.S4).
    if (team.kept && (team.daysLeft ?? 0) < -TEAM_KEPT) return setDeleting(team)
    onKeep(team, !team.kept)
  }

  const row = (team: Team) => {
    const { id, name, league, matchDay, daysLeft, players, kept, deletedOn } = team
    const substitutes = players.filter(({ substitute }) => substitute).length
    return (
      <tr key={id} data-chosen={team === chosen || undefined}>
        <th scope="row">
          <button className="teams-name mine" type="button" aria-current={team === chosen} onClick={() => onChoose(team)}>
            {name}
          </button>
        </th>
        <td className="mine">{league && t(`teams.league.${league}`)}</td>
        <td>
          <span className="mine">{matchDay && shownDay(locale, matchDay)}</span>
          {daysLeft !== null && (
            <>
              , <span className="whole">{inDays(t, locale, daysLeft)}</span>
            </>
          )}
        </td>
        <td>
          {substitutes > 0
            ? t('teams.withSubstitutes', { ...count(locale, substitutes), players: wholeNumber(locale, players.length - substitutes) })
            : wholeNumber(locale, players.length)}
        </td>
        <td>{loadedShort(t, locale, team)}</td>
        <td>
          <span className="teams-until">
            <span className={kept ? 'mine' : undefined}>{kept ? t('teams.kept') : deletedOn && shownDay(locale, deletedOn)}</span>
            <button className="small" type="button" aria-label={t(kept ? 'teams.notKept.of' : 'teams.keep.of', { name })} onClick={() => keep(team)}>
              {t(kept ? 'teams.notKept' : 'teams.keep')}
            </button>
          </span>
        </td>
        <td className="number">
          <button className="small" type="button" aria-label={t('teams.compare.with', { name })} onClick={() => onCompare(team)}>
            {t('teams.compare')}
          </button>{' '}
          <Menu
            label={t('teams.menu', { name })}
            items={[
              { text: t('teams.change'), onClick: () => onChange(team) },
              { text: t('teams.delete'), onClick: () => setDeleting(team) },
            ]}
          />
        </td>
      </tr>
    )
  }
  return (
    <>
      <Box className="foes teams-box" title={t('teams.enemies')} hint={teams.length > 0 ? t('teams.enemies.hint', { n: TEAM_KEPT }) : undefined}>
        {teams.length === 0 ? (
          <p className="note teams-none">
            {t('teams.enemies.none')}
            <button className="primary" type="button" onClick={onNew}>
              {t('teams.new')}
            </button>
          </p>
        ) : (
          <div className="teams-scroll">
            <table className="teams-table teams-list">
              <thead>
                <tr>
                  {(['team', 'league', 'matchDay', 'players', 'data', 'deleted'] as const).map((column) => (
                    <th key={column} scope="col">
                      {t(`teams.${column}`)}
                    </th>
                  ))}
                  <td />
                </tr>
              </thead>
              <tbody>{teams.map(row)}</tbody>
            </table>
          </div>
        )}
      </Box>
      {deleting && (
        <Dialog title={t('teams.delete.title', { name: deleting.name })} onClose={() => setDeleting(null)}>
          {(close) => (
            <>
              <p>{t('teams.delete.text', count(locale, deleting.players.length))}</p>
              <div className="row">
                <button
                  className="primary"
                  type="button"
                  onClick={() => {
                    onDelete(deleting)
                    close()
                  }}
                >
                  {t('teams.delete.yes')}
                </button>
                <button type="button" onClick={close}>
                  {t('account.cancel')}
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
    </>
  )
}
