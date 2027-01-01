import { useTranslation } from 'react-i18next'
import { OWN_TEAM, type AnalysisPage, type TeamChoice, type TeamChoices } from '../../core/analysis'
import type { TeamMatch } from '../../core/team'
import { Choice } from '../Choice'
import { matchDay } from '../matches/words'
import { ownName } from '../teams/ownName'
import { inDays, shownDay } from '../teams/progress'
import type { Look } from './words'

/** Of the place of the second team, so that the keyboard finds it again when the team in it changes. */
export const SECOND = 'an-second'

interface Props {
  choices: TeamChoices
  /** As they were chosen, `OWN_TEAM` first. One of two can be hidden, and is not on the page then. */
  analysed: string[]
  hidden: string | null
  /** Null: none of the chosen teams is there. */
  page: AnalysisPage | null
  onChoose(teams: string[]): void
  onHide(team: string | null): void
  /** Null: there is no match to come, so a new one is wanted. */
  onMatch(team: string, match: TeamMatch | null): void
  locale: string
}

const idOf = ({ id, own }: Pick<TeamChoice, 'id' | 'own'>) => (own ? OWN_TEAM : id)

/** Which teams the page is about: the own one always first. spec: SCOUT-025 */
export function TeamsBar({ choices, analysed, hidden, page, onChoose, onHide, onMatch, locale }: Props) {
  const { t, i18n } = useTranslation()
  const nameOf = ({ name, own, archived }: TeamChoice) => (own ? ownName(t, name) : archived ? t('ana.archived', { name }) : name)
  const chosen = analysed.flatMap((id) => choices.teams.find((team) => idOf(team) === id) ?? [])
  const left = choices.teams.filter((team) => !chosen.includes(team))
  const next = left.find(({ id, own }) => (chosen.some((team) => team.own) ? id === choices.next : own))
  const areTwo = chosen.length === 2

  function choose(i: number, id: string) {
    const now = chosen.map(idOf)
    now[i] = id
    onChoose(now.toSorted((a, b) => Number(b === OWN_TEAM) - Number(a === OWN_TEAM)))
  }
  function half(i: 0 | 1) {
    const team = chosen[i]
    const options = choices.teams.filter((each) => each === team || left.includes(each)).map((each) => [idOf(each), nameOf(each)] as const)
    const isHidden = team !== undefined && areTwo && hidden === idOf(team)
    const look: Look = team?.own ? 'us' : areTwo && i === 0 && hidden === null ? 'other' : 'them'
    const { match = null } = team ?? {}
    const isNext = match !== null && match.daysLeft >= 0
    return (
      <div className={`an-team ${!team ? 'empty' : isHidden ? 'hidden' : look}`}>
        <Choice
          id={i === 1 ? SECOND : undefined}
          label={t(i === 0 ? 'ana.first' : 'ana.second')}
          value={team ? idOf(team) : ''}
          options={team ? options : [['', t('ana.choose')], ...options]}
          onChange={(id) => id && choose(i, id)}
          opensFirst
        />
        {isHidden ? (
          <small>{t('ana.hidden')}</small>
        ) : (
          match && (
            <small title={t(isNext ? 'over.next' : 'over.last', { day: shownDay(locale, match.date) })}>
              {matchDay(i18n.language, match.date)}
              <span>, {inDays(t, locale, match.daysLeft)}</span>
            </small>
          )
        )}
        {team && !team.own && !isHidden && (
          <button type="button" className="toMatch" onClick={() => onMatch(team.id, isNext ? match : null)}>
            {t(isNext ? 'over.match' : 'over.newMatch')}
          </button>
        )}
        {team && areTwo && (
          // Somebody has to stay on the page.
          <button type="button" className="hide" disabled={hidden !== null && !isHidden} aria-label={t(isHidden ? 'ana.show.label' : 'ana.hide.label', { name: nameOf(team) })} onClick={() => onHide(isHidden ? null : idOf(team))}>
            {t(isHidden ? 'ana.show' : 'ana.hide')}
          </button>
        )}
        {i === 1 && team && (
          <button type="button" className="x" aria-label={t('ana.remove.label', { name: nameOf(team) })} onClick={() => onChoose(chosen.slice(0, 1).map(idOf))}>
            ×
          </button>
        )}
      </div>
    )
  }

  if (choices.teams.length === 0) return null
  return (
    <div className="an-teams" role="group" aria-label={t('ana.teams')}>
      {half(0)}
      <span aria-hidden="true">{areTwo ? t('ana.versus') : '+'}</span>
      {areTwo ? (
        half(1)
      ) : (
        <div className="an-team empty">
          {!page ? null : left.length === 0 ? (
            <small>{t('ana.compare.none')}</small>
          ) : (
            <>
              <Choice
                id={SECOND}
                label={t('ana.compare.label')}
                value=""
                options={[['', t('ana.compare')], ...left.map((each) => [idOf(each), nameOf(each)] as const)]}
                onChange={(id) => id && choose(1, id)}
                opensFirst
              />
              {next && (
                <button type="button" className="offered" onClick={() => choose(1, idOf(next))}>
                  {next.own ? t('ana.compare.own') : t('ana.compare.next', { name: next.name, day: shownDay(locale, next.match!.date) })}
                </button>
              )}
            </>
          )}
        </div>
      )}
    </div>
  )
}
