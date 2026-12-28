import type { Ref } from 'react'
import { useTranslation } from 'react-i18next'
import type { NextMatch, TeamMatch } from '../../core/team'
import { Choice } from '../Choice'
import { PageName } from '../PageName'
import { inDays, shownDay } from '../teams/progress'
import { ago } from '../time'
import { Tip } from '../Tip'
import { useNow } from '../useNow'

interface Props {
  match: NextMatch
  onTeam(id: string): void
  onRenew(): void
  /** Null: there is no next match, so a new one is wanted. */
  onMatch(match: TeamMatch | null): void
  heading: Ref<HTMLHeadingElement>
  locale: string
}

/** Against whom, when, and how old the data is. spec: SCOUT-012.S6 */
export function Bar({ match: { team, teams, loadedAt, loading }, onTeam, onRenew, onMatch, heading, locale }: Props) {
  const { t } = useTranslation()
  const now = useNow()
  const { match } = team
  const next = match && match.daysLeft >= 0 ? match : null
  const nameOf = ({ name, match }: (typeof teams)[number]) => (match ? `${name}, ${shownDay(locale, match.date)}` : name)
  return (
    <header className="bar">
      <div className="top">
        <PageName page="facts" heading={heading} />
        <span>
          {t('comparison.against')}{' '}
          {teams.length > 1 ? (
            <Choice label={t('comparison.team')} value={team.id} options={teams.map((each) => [each.id, nameOf(each)])} onChange={onTeam} />
          ) : (
            <b>{team.name}</b>
          )}
        </span>
        {match && (
          <span className="when">
            {t(next ? 'over.next' : 'over.last', { day: shownDay(locale, match.date) })}, <b>{inDays(t, locale, match.daysLeft)}</b>
          </span>
        )}
        <button type="button" onClick={() => onMatch(next)}>
          {t(next ? 'over.match' : 'over.newMatch')}
        </button>
        <span className="end">
          <span className="hint">
            {loadedAt === null
              ? t(loading ? 'comparison.games.follow' : 'comparison.checked.never')
              : t(loading ? 'comparison.checked.more' : 'comparison.checked', { ago: ago(t, loadedAt, now) })}
          </span>
          <Tip text={t('comparison.renew.meaning')} onClick={onRenew}>
            {t('comparison.renew')}
          </Tip>
        </span>
      </div>
    </header>
  )
}
