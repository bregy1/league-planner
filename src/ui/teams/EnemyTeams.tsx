import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { LISTED_DAYS, type ArchivedTeam, type Team } from '../../core/team'
import { Box } from '../Box'
import { Dialog } from '../Dialog'
import { Menu } from '../Menu'
import { count, date, wholeNumber } from '../time'
import { inDays, loadedShort, shownDay } from './progress'

type Any = Team | ArchivedTeam

interface Props {
  teams: Team[]
  archive: ArchivedTeam[]
  archiveOpen: boolean
  onArchive(open: boolean): void
  /** The ID of the chosen team. */
  chosen: string | null
  onNew(): void
  onChoose(team: Any): void
  onCompare(team: Any): void
  onChange(team: Any): void
  onDelete(team: Any): void
  locale: string
}

const playersOf = ({ players }: Any) => (typeof players === 'number' ? players : players.length)

/** spec: SCOUT-001.S1, SCOUT-009 */
export function EnemyTeams({ teams, archive, archiveOpen, onArchive, chosen, onNew, onChoose, onCompare, onChange, onDelete, locale }: Props) {
  const { t } = useTranslation()
  const [deleting, setDeleting] = useState<Any | null>(null)
  const open = archiveOpen && archive.length > 0

  const row = (team: Any, day: (shown: string) => string, players: ReactNode, data: ReactNode) => {
    const { id, name, match } = team
    return (
      <tr key={id} data-chosen={id === chosen || undefined}>
        <th scope="row">
          <button className="teams-name mine" type="button" aria-current={id === chosen} onClick={() => onChoose(team)}>
            {name}
          </button>
        </th>
        <td>
          {match && (
            <>
              {day(shownDay(locale, match.date))}, <span className="whole">{inDays(t, locale, match.daysLeft)}</span>
            </>
          )}
        </td>
        <td>{players}</td>
        <td>{data}</td>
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
  const listed = (team: Team) => {
    const substitutes = team.players.filter(({ substitute }) => substitute).length
    const players = wholeNumber(locale, team.players.length - substitutes)
    // After its last match a team stays in the list for a while. That day is not the next one.
    const past = team.match !== null && team.match.daysLeft < 0
    return row(
      team,
      (day) => (past ? t('over.last', { day }) : day),
      substitutes > 0 ? t('teams.withSubstitutes', { ...count(locale, substitutes), players }) : players,
      loadedShort(t, locale, team),
    )
  }
  const archived = (team: ArchivedTeam) =>
    row(team, (day) => day, wholeNumber(locale, team.players), team.loadedAt === null ? t('teams.archive.never') : t('teams.archive.asOf', { day: date(locale, team.loadedAt) }))
  const table = (label: string, match: 'match' | 'lastMatch', rows: ReactNode) => (
    <div className="teams-scroll">
      <table className="teams-table teams-list" aria-label={label}>
        <thead>
          <tr>
            {(['team', match, 'players', 'data'] as const).map((column) => (
              <th key={column} scope="col">
                {t(`teams.${column}`)}
              </th>
            ))}
            <td />
          </tr>
        </thead>
        <tbody>{rows}</tbody>
      </table>
    </div>
  )
  return (
    <>
      <Box
        className="foes teams-box"
        title={t('teams.enemies')}
        hint={teams.length > 0 ? t('teams.enemies.hint') : undefined}
        button={
          archive.length > 0 && (
            <div className="teams-buttons">
              <button type="button" aria-expanded={open} onClick={() => onArchive(!open)}>
                {open ? t('teams.archive.hide') : t('teams.archive.show', { n: wholeNumber(locale, archive.length) })}
              </button>
            </div>
          )
        }
      >
        {teams.length === 0 ? (
          <p className="note teams-none">
            {t('teams.enemies.none')}
            <button className="primary" type="button" onClick={onNew}>
              {t('teams.new')}
            </button>
          </p>
        ) : (
          table(t('teams.enemies'), 'match', teams.map(listed))
        )}
        {open && (
          <>
            <h3 className="teams-part">
              {t('teams.archive')} <span className="hint">{t('teams.archive.hint', { n: LISTED_DAYS })}</span>
            </h3>
            {table(t('teams.archive'), 'lastMatch', archive.map(archived))}
          </>
        )}
      </Box>
      {deleting && (
        <Dialog title={t('teams.delete.title', { name: deleting.name })} onClose={() => setDeleting(null)}>
          {(close) => (
            <>
              <p>{t('teams.delete.text', count(locale, playersOf(deleting)))}</p>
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
