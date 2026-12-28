import { useTranslation } from 'react-i18next'
import type { NoMatch } from '../../core/team'

interface Props {
  onTeams(): void
}

/** Neither page has something to show without an enemy team. spec: SCOUT-012.S8 */
export function NoTeam({ title, own, onTeams }: Props & Pick<NoMatch, 'own'> & { title: string }) {
  const { t } = useTranslation()
  return (
    <div className="comparison">
      <header className="bar">
        <div className="top">
          <h1>{title}</h1>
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
