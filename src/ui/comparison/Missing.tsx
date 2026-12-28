import { useTranslation } from 'react-i18next'
import type { NoMatch } from '../../core/team'
import { PageName } from '../PageName'
import type { TeamPage } from '../Shell'

interface Props {
  onTeams(): void
}

/** There is nothing to show without an enemy team. spec: SCOUT-012.S8 */
export function NoTeam({ page, own, onTeams }: Props & Pick<NoMatch, 'own'> & { page: TeamPage }) {
  const { t } = useTranslation()
  return (
    <div className="comparison">
      <header className="bar">
        <div className="top">
          <PageName page={page} />
        </div>
      </header>
      <section className="panel">
        <h2>{t('comparison.noTeam.title')}</h2>
        <p>{t('comparison.noTeam')}</p>
        {!own && <p>{t('comparison.answers.noOwn')}</p>}
        <button className="primary" type="button" onClick={onTeams}>
          {t('comparison.toTeams')}
        </button>
      </section>
    </div>
  )
}

/** spec: SCOUT-003.S2 */
export function NoOwn({ onTeams }: Props) {
  const { t } = useTranslation()
  return (
    <section className="panel">
      <h2>{t('comparison.noOwn.title')}</h2>
      <p>{t('comparison.noOwn')}</p>
      <button className="primary" type="button" onClick={onTeams}>
        {t('comparison.toTeams')}
      </button>
    </section>
  )
}
