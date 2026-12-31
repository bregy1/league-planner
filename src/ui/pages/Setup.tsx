import { useTranslation } from 'react-i18next'
import { DataPlace } from '../DataPlace'
import { KeyForm } from '../KeyForm'

/** SCR-setup. `folder`: where the data will be. spec: SET-001, SET-022 */
export function Setup({ folder, onSaved }: { folder: string; onSaved(): void }) {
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
        <h2 className="place">{t('place.title')}</h2>
        <DataPlace folder={folder} />
      </section>
    </main>
  )
}
