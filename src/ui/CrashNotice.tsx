import { useTranslation } from 'react-i18next'
import { useCopied } from './useCopied'

/** Said once after a crash, until it is dismissed or copied. spec: SET-016.S2 */
export function CrashNotice() {
  const { t } = useTranslation()
  const [copied, copy] = useCopied()
  return (
    <section className="panel crashed" aria-label={t('crash.title')}>
      <h2>{t('crash.title')}</h2>
      <p className="hint">{t('crash.text')}</p>
      <div className="row">
        <button type="button" onClick={copy}>
          {t('settings.log.copy')}
        </button>
        <button type="button" onClick={() => void window.api.dismissCrash()}>
          {t('crash.dismiss')}
        </button>
        <span role="status">{copied && t('settings.log.copied')}</span>
      </div>
    </section>
  )
}
