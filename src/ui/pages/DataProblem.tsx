import { useTranslation } from 'react-i18next'
import type { DataProblem as Problem } from '../../core/types'

/** spec: SET-008 */
export function DataProblem({ problem, file }: { problem: Problem; file: string }) {
  const { t } = useTranslation()
  return (
    <main className="alone">
      <section className="panel" role="alert">
        <h1>{t('data.title')}</h1>
        <p>{t(`data.${problem}`)}</p>
        <p>
          {t('data.file')}: <code className="path">{file}</code>
        </p>
        <p className="hint">{t('data.help')}</p>
      </section>
    </main>
  )
}
