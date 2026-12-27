import { useTranslation } from 'react-i18next'
import { KeyForm } from '../KeyForm'

/** SCR-setup. spec: SET-001 */
export function Setup({ onSaved }: { onSaved(): void }) {
  const { t } = useTranslation()
  return (
    <main className="alone">
      <section className="panel">
        <h1>{t('setup.title')}</h1>
        <p>{t('setup.intro')}</p>
        <ol>
          <li>{t('setup.step.open')}</li>
          <li>{t('setup.step.copy')}</li>
          <li>{t('setup.step.paste')}</li>
        </ol>
        <button type="button" onClick={() => void window.api.openRiotPage()}>
          {t('setup.link')}
        </button>
        <KeyForm onSaved={onSaved} />
        <p className="hint">{t('setup.hint')}</p>
      </section>
    </main>
  )
}
