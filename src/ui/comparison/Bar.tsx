import type { ReactNode, Ref } from 'react'
import { useTranslation } from 'react-i18next'
import type { NextMatch } from '../../core/team'
import { Choice } from '../Choice'
import { ago, date, wholeNumber } from '../time'
import { Tip } from '../Tip'
import { useNow } from '../useNow'

interface Props {
  title: string
  match: NextMatch
  onTeam(id: string): void
  onRenew(): void
  heading?: Ref<HTMLHeadingElement>
  /** What only one of the pages has. */
  children: ReactNode
  locale: string
}

/** Who, when, and how old the data is: the head of both pages about the next match. spec: SCOUT-012.S6, DRAFT-008.S6 */
export function Bar({ title, match, onTeam, onRenew, heading, children, locale }: Props) {
  const { t } = useTranslation()
  const now = useNow()
  const { team, teams, loadedAt, loading } = match
  const several = teams.length > 1
  const nameOf = ({ name, matchDay }: (typeof teams)[number]) => (matchDay ? `${name}, ${date(locale, noon(matchDay))}` : name)
  return (
    <header className="bar">
      <div className="top">
        <h1 ref={heading} tabIndex={-1}>
          {title}
        </h1>
        <span className="versus">
          {t('comparison.against')}{' '}
          {several ? (
            <Choice label={t('comparison.team')} value={team.id} options={teams.map((each) => [each.id, nameOf(each)])} onChange={onTeam} />
          ) : (
            <b>{team.name}</b>
          )}
        </span>
        {/* The rules of the other leagues are not known (A-75). */}
        {team.league === 'alpine' && (
          <Tip className="format" text={t('comparison.format.meaning')}>
            {t('comparison.format')}
          </Tip>
        )}
        {team.matchDay && <When matchDay={team.matchDay} daysLeft={team.daysLeft} locale={locale} />}
        {children}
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

/** Noon by the clock of this PC, so that no time zone moves the day. */
const noon = (day: string) => new Date(`${day}T12:00`).getTime()

function When({ matchDay, daysLeft, locale }: { matchDay: string; daysLeft: number | null; locale: string }) {
  const { t } = useTranslation()
  const left = (days: number) => {
    if (days === 0) return t('day.today')
    if (days === 1) return t('comparison.tomorrow')
    if (days === -1) return t('day.yesterday')
    return days > 0 ? t('comparison.inDays', { n: wholeNumber(locale, days) }) : t('time.days', { n: wholeNumber(locale, -days) })
  }
  return (
    <span className="when">
      {date(locale, noon(matchDay))}
      {daysLeft !== null && (
        <>
          , <b>{left(daysLeft)}</b>
        </>
      )}
    </span>
  )
}
