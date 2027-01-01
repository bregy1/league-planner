import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { DeletedEntry } from '../../core/entry'
import { LISTED_DAYS, type ArchivedTeam, type Team, type TeamMatch, type TeamsPage } from '../../core/team'
import { matchDay } from '../matches/words'
import { Deleted } from '../shared/Deleted'
import type { Side } from '../teams'
import { count, date, wholeNumber } from '../time'
import { ownName } from './ownName'
import { inDays, inShort } from './progress'

interface Props {
  page: TeamsPage
  /** The ID of the open team. */
  open: string | null
  onOpen(team: Team | ArchivedTeam): void
  /** The own team is entered for the first time. */
  onOwn(): void
  onNew(): void
  archiveOpen: boolean
  onArchive(open: boolean): void
  /** A deleted team is there again. */
  onBack(team: DeletedEntry): void
  locale: string
}

/** All teams in short: the own one, those to come, and the archive. spec: SCOUT-031, SCOUT-009.S6 */
export function TeamList({ page, open, onOpen, onOwn, onNew, archiveOpen, onArchive, onBack, locale }: Props) {
  const { t, i18n } = useTranslation()
  const { own, enemies, archive } = page
  const showArchive = archiveOpen && archive.length > 0

  function row(team: Team | ArchivedTeam, side: Side, about: string, more?: ReactNode) {
    const { id, name, match } = team
    return (
      <li key={id}>
        <button className="teams-row" type="button" data-side={side} data-row={id} aria-current={id === open || undefined} onClick={() => onOpen(team)}>
          <b>{side === 'us' ? ownName(t, name) : name}</b>
          {match && <Day {...{ match, locale }} language={i18n.language} />}
          <small>{about}</small>
          {more}
        </button>
      </li>
    )
  }
  function listed(team: Team, side: Side, about: string) {
    const { wrong, doing } = inShort(t, locale, team, page)
    return row(
      team,
      side,
      about,
      <>
        {wrong && <small className="wrong">{wrong}</small>}
        {doing && <small>{doing}</small>}
      </>,
    )
  }
  function size({ players }: Team) {
    const substitutes = players.filter(({ substitute }) => substitute).length
    const first = players.length - substitutes
    return substitutes > 0 ? t('teams.withSubstitutes', { ...count(locale, substitutes), players: wholeNumber(locale, first) }) : t('teams.size', count(locale, first))
  }
  return (
    <div className="teams-list">
      <section aria-label={t('teams.ours')}>
        <header>
          <h2>{t('teams.ours')}</h2>
        </header>
        {own ? (
          <ul>{listed(own, 'us', size(own))}</ul>
        ) : (
          <div className="teams-none">
            <p>{t('teams.own.none')}</p>
            <button className="primary" type="button" onClick={onOwn}>
              {t('teams.own.enter')}
            </button>
          </div>
        )}
      </section>
      <section aria-label={t('teams.enemies')}>
        <header>
          <h2>{t('teams.enemies')}</h2>
          {enemies.length > 0 && (
            <button type="button" onClick={onNew}>
              {t('teams.add')}
            </button>
          )}
        </header>
        {enemies.length > 0 ? (
          <ul>{enemies.map((team) => listed(team, 'them', team.match ? t(`match.league.${team.match.league}`) : t('teams.noMatch')))}</ul>
        ) : (
          <div className="teams-none">
            <p>{t('teams.enemies.none')}</p>
            <button className="primary" type="button" onClick={onNew}>
              {t('teams.new')}
            </button>
          </div>
        )}
        {archive.length > 0 && (
          <button className="quiet" type="button" aria-expanded={showArchive} onClick={() => onArchive(!showArchive)}>
            {showArchive ? t('teams.archive.hide') : t('teams.archive.show', { n: wholeNumber(locale, archive.length) })}
          </button>
        )}
        <Deleted kind="team" changes={[page]} {...{ onBack, locale }} />
      </section>
      {showArchive && (
        <section className="teams-archive" aria-label={t('teams.archive')}>
          <header>
            <h2>{t('teams.archive')}</h2>
          </header>
          <p className="dim">{t('teams.archive.hint', { n: LISTED_DAYS })}</p>
          <ul>
            {archive.map((team) =>
              row(team, 'them', team.loadedAt === null ? t('teams.archive.never') : t('teams.archive.asOf', { day: date(locale, team.loadedAt) })),
            )}
          </ul>
        </section>
      )}
    </div>
  )
}

/** The day of the next match, or of the last one: after it a team stays in the list for a while. */
function Day({ match: { date, daysLeft }, language, locale }: { match: TeamMatch; language: string; locale: string }) {
  const { t } = useTranslation()
  return (
    <span className="when" data-past={daysLeft < 0 || undefined}>
      {daysLeft < 0 && <span className="teams-said">{t('teams.lastMatch')} </span>}
      <b>{matchDay(language, date)}</b> <span>{inDays(t, locale, daysLeft)}</span>
    </span>
  )
}
