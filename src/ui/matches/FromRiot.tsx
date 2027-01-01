import { useTranslation } from 'react-i18next'
import { ago, count } from '../time'
import { useAnswer } from '../useAnswer'
import { useNow } from '../useNow'
import { useCanEnter } from './writer'

/** One line that says where the results come from, from the day of the match on. spec: MATCH-012 */
export function FromRiot({ id, changes, locale }: { id: string; changes: unknown[]; locale: string }) {
  const { t } = useTranslation()
  const now = useNow()
  const canEnter = useCanEnter()
  const results = useAnswer(() => window.api.getResults(id), [id, ...changes])
  if (!results) return null
  const { found, lookedAt, problem } = results
  const looking = results.looking || (lookedAt === null && problem === null)
  const news = [
    found > 0 ? t('match.riot.found', count(locale, found)) : lookedAt !== null && t('match.riot.none'),
    !looking && problem && t(`match.riot.problem.${problem}`),
  ].filter(Boolean)
  const when = looking ? t('match.riot.looking') : lookedAt !== null && t('match.riot.looked', { ago: ago(t, lookedAt, now) })
  return (
    <p className="riot">
      <span role="status">{news.join(' · ')}</span>
      {when && <span className="dim">{news.length > 0 ? ` · ${when}` : when}</span>}{' '}
      {/* Not disabled while it looks, because the keyboard would lose its place. What is found cannot be filled in while somebody else writes. */}
      <button type="button" disabled={!canEnter} aria-disabled={looking} onClick={() => !looking && void window.api.lookNow(id)}>
        {t('match.riot.look')}
      </button>
    </p>
  )
}
