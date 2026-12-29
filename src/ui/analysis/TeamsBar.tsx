import { useTranslation } from 'react-i18next'
import { OWN_TEAM, type AnalysisPage, type TeamChoice, type TeamChoices } from '../../core/analysis'
import type { TeamMatch } from '../../core/team'
import { Choice } from '../Choice'
import { inDays, shownDay } from '../teams/progress'
import { lookOf } from './words'

/** Of the place of the second team, so that the keyboard finds it again when the team in it changes. */
export const SECOND = 'an-second'

interface Props {
  choices: TeamChoices
  /** Null: none of the chosen teams is there. */
  page: AnalysisPage | null
  onChoose(teams: string[]): void
  /** Null: there is no match to come, so a new one is wanted. */
  onMatch(team: string, match: TeamMatch | null): void
  locale: string
}

/** Which teams the page is about: the own one always first. spec: SCOUT-025 */
export function TeamsBar({ choices, page, onChoose, onMatch, locale }: Props) {
  const { t } = useTranslation()
  const idOf = ({ id, own }: Pick<TeamChoice, 'id' | 'own'>) => (own ? OWN_TEAM : id)
  const nameOf = ({ name, own, archived }: TeamChoice) => (own ? t('ana.own') : archived ? t('ana.archived', { name }) : name)
  const chosen = page?.teams.map(idOf) ?? []
  const left = choices.teams.filter((team) => !chosen.includes(idOf(team)))
  const next = left.find(({ id, own }) => (chosen.includes(OWN_TEAM) ? id === choices.next : own))

  function choose(i: number, id: string) {
    const now = chosen.slice()
    now[i] = id
    onChoose(now.toSorted((a, b) => Number(b === OWN_TEAM) - Number(a === OWN_TEAM)))
  }
  function half(i: 0 | 1) {
    const team = page?.teams[i]
    const isMe = (each: TeamChoice) => each.id === team?.id
    const options = choices.teams.filter((each) => isMe(each) || left.includes(each)).map((each) => [idOf(each), nameOf(each)] as const)
    const match = team?.match ?? null
    const isNext = match !== null && match.daysLeft >= 0
    return (
      <div className={`an-team ${page && team ? lookOf(page.teams, i) : 'empty'}`}>
        <Choice
          id={i === 1 ? SECOND : undefined}
          label={t(i === 0 ? 'ana.first' : 'ana.second')}
          value={team ? idOf(team) : ''}
          options={team ? options : [['', t('ana.choose')], ...options]}
          onChange={(id) => id && choose(i, id)}
          opensFirst
        />
        {match && (
          <small>
            {t(isNext ? 'over.next' : 'over.last', { day: shownDay(locale, match.date) })}, {inDays(t, locale, match.daysLeft)}
          </small>
        )}
        {team && !team.own && (
          <button type="button" onClick={() => onMatch(team.id, isNext ? match : null)}>
            {t(isNext ? 'over.match' : 'over.newMatch')}
          </button>
        )}
        {i === 1 && team && (
          <button type="button" className="x" aria-label={t('ana.remove.label', { name: nameOf(choices.teams.find(isMe) ?? { ...team, archived: false }) })} onClick={() => onChoose(chosen.slice(0, 1))}>
            ×
          </button>
        )}
      </div>
    )
  }

  if (choices.teams.length === 0) return null
  const isAlone = page?.teams.length !== 2
  return (
    <div className="an-teams" role="group" aria-label={t('ana.teams')}>
      {half(0)}
      <span aria-hidden="true">{isAlone ? '+' : t('ana.versus')}</span>
      {!isAlone ? (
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
                <button type="button" onClick={() => choose(1, idOf(next))}>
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
