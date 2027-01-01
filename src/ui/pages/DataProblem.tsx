import { useTranslation } from 'react-i18next'
import type { AppState } from '../../core/types'
import { StorageFolder } from '../StorageFolder'

/** spec: SET-008, SET-011 */
export function DataProblem({ problem, file, kept, standard, locale }: Extract<AppState, { kind: 'dataProblem' }>) {
  const { t } = useTranslation()
  return (
    <main className="alone">
      <div className="panel">
        <section role="alert">
          <h1>{t('data.title')}</h1>
          <p>{t(`data.${problem}`)}</p>
          <p>
            {t(problem === 'missing' ? 'data.place' : 'data.file')}: <code className="path">{file}</code>
          </p>
          {problem !== 'missing' && <p className="hint">{t('data.help')}</p>}
          {/* spec: SET-027.S6 */}
          {kept && (
            <p>
              {t('data.kept')} <code className="path">{kept}</code>
            </p>
          )}
        </section>
        <button className="primary" type="button" onClick={() => void window.api.tryAgain()}>
          {t('data.tryAgain')}
        </button>
        <StorageFolder standard={standard} locale={locale} aiWriting={false} />
      </div>
    </main>
  )
}
