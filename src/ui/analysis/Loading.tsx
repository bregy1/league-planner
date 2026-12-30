import { useTranslation } from 'react-i18next'
import type { AnalysedTeam } from '../../core/analysis'
import { timeLeft } from '../teams/progress'
import { count, wholeNumber } from '../time'
import { useNow } from '../useNow'
import { useTeamWords } from './words'

/** Whose games are still to come, how far that is, and why it takes so long. Gone when all are there. spec: SCOUT-033 */
export function Loading({ teams, locale }: { teams: AnalysedTeam[]; locale: string }) {
  const { t } = useTranslation()
  const words = useTeamWords(teams)
  const now = useNow()
  const open = teams.flatMap(({ id, own, loading }, i) => (loading ? [{ id, own, name: words[i]!.name, ...loading }] : []))
  if (open.length === 0) return null
  return (
    <section className="an-loading" aria-label={t('loading.title')}>
      <span className="turning" data-still={open.some(({ moves }) => moves) ? undefined : ''} aria-hidden="true" />
      <div>
        {open.map(({ id, own, name, games, expected, doneAt, moves, waiting }) => {
          const title = own ? t('loading.own') : t('loading.team', { name })
          // Without a loader of the teams that waits, it is the own accounts that are not updated at the moment.
          const until = !moves ? t(waiting ? `teams.wait.${waiting}` : 'loading.wait.own') : doneAt !== null && timeLeft(t, doneAt, now)
          return (
            <p key={id}>
              <b>{title}</b>
              <progress value={games} max={Math.max(expected, 1)} aria-label={title} />
              <span>
                {t('teams.games.part', { ...count(locale, expected), done: wholeNumber(locale, games) })}
                {until && <strong> · {until}</strong>}
              </span>
            </p>
          )
        })}
        <small>{t('loading.why')}</small>
      </div>
    </section>
  )
}
