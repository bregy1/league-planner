import { useTranslation } from 'react-i18next'
import { LOOK_AGAIN } from '../../core/leagueMatch'
import { ago } from '../time'
import { useAnswer } from '../useAnswer'
import { useNow } from '../useNow'

/** One line about the matches that come by themselves: when somebody of us looked, and what is wrong. spec: IMP-008.S1, IMP-009 */
export function AlpineLine({ changes, onTeams }: { changes: unknown[]; onTeams(): void }) {
  const { t } = useTranslation()
  const now = useNow()
  const status = useAnswer(() => window.api.getLeagueStatus(), changes)
  if (status === undefined) return null
  if (status === null) {
    return (
      <p className="alpine dim">
        {t('league.alpine.none')}{' '}
        <button type="button" className="link" onClick={onTeams}>
          {t('matches.toTeams')}
        </button>
      </p>
    )
  }
  const { lookedAt, isLooking, off, problem } = status
  const looked = lookedAt === null ? t('league.alpine.never') : t('league.alpine.looked', { ago: ago(t, lookedAt, now) })
  // spec: IMP-009.S3, IMP-009.S4
  /** It would ask nothing. Not disabled, because the keyboard would lose its place. */
  const isIdle = isLooking || off || (lookedAt !== null && now - lookedAt < LOOK_AGAIN && problem === null)
  const wrong = isLooking ? null : off || problem === 'rejected' || problem === 'limit' ? t('league.alpine.off') : problem && t(`league.alpine.problem.${problem === 'unexpected' || problem === 'notFound' ? problem : problem === 'offline' ? 'offline' : 'other'}`)
  return (
    <p className="alpine">
      <span role="status">
        {t('match.league.alpine')}: {isLooking ? t('league.alpine.looking') : looked}
        {wrong && ` · ${wrong}`}
      </span>{' '}
      <button type="button" aria-disabled={isIdle} aria-label={t('league.alpine.update.label')} title={isIdle ? t('league.alpine.update.wait') : undefined} onClick={() => !isIdle && void window.api.lookAtLeague()}>
        {t('league.alpine.update')}
      </button>
    </p>
  )
}
