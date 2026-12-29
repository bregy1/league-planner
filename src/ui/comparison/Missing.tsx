import { useTranslation } from 'react-i18next'

/** spec: SCOUT-003.S2 */
export function NoOwn({ onTeams }: { onTeams(): void }) {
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
