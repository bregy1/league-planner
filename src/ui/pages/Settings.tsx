import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AppState, SourceStatus } from '../../core/types'
import { KeyForm } from '../KeyForm'
import { PageName } from '../PageName'
import { StorageFolder } from '../StorageFolder'
import { dateTime } from '../time'

interface Props {
  keyEnd: string
  /** Then every page already shows a field for a new key. */
  keyRejected: boolean
  sources: SourceStatus[]
  storage: Extract<AppState, { kind: 'ready' }>['storage']
  locale: string
}

/** SCR-settings. spec: SET-002, SET-005, SET-006, SET-009, SET-014 */
export function Settings({ keyEnd, keyRejected, sources, storage, locale }: Props) {
  const { t } = useTranslation()
  const [mode, setMode] = useState<'view' | 'replace' | 'saved'>('view')
  const time = (at: number | null) => (at === null ? t('source.none') : dateTime(locale, at))
  return (
    <>
      <header className="bar">
        <div className="top">
          <PageName page="settings" />
        </div>
      </header>
      <section className="panel">
        <h2>{t('settings.key.title')}</h2>
        <div className="row">
          <span>{t('settings.key.current')}</span>
          <code>{t('settings.key.ends', { end: keyEnd })}</code>
          {mode !== 'replace' && !keyRejected && (
            <button type="button" onClick={() => setMode('replace')}>
              {t('settings.key.replace')}
            </button>
          )}
        </div>
        {mode === 'replace' && !keyRejected && <KeyForm onSaved={() => setMode('saved')} onCancel={() => setMode('view')} />}
        <p role="status">{mode === 'saved' && t('settings.key.saved')}</p>
      </section>
      <section className="panel storage">
        <h2>{t('storage.title')}</h2>
        <p>
          <code className="path">{storage.folder}</code>
        </p>
        <p className="hint">{t('storage.what')}</p>
        <StorageFolder standard={storage.standard} locale={locale} />
      </section>
      <section className="panel flush">
        <header>
          <h2>{t('settings.sources.title')}</h2>
        </header>
        <table>
          <thead>
            <tr>
              <th scope="col">{t('settings.sources.source')}</th>
              <th scope="col">{t('settings.sources.state')}</th>
              <th scope="col">{t('settings.sources.success')}</th>
              <th scope="col">{t('settings.sources.error')}</th>
              <th scope="col">{t('settings.sources.reason')}</th>
            </tr>
          </thead>
          <tbody>
            {sources.map((source) => (
              <tr key={source.source}>
                <th scope="row">{t(`source.${source.source}`)}</th>
                <td>
                  <span className="source" data-state={source.state}>
                    {t(`source.${source.state}`)}
                  </span>
                </td>
                <td className="mono">{time(source.lastSuccessAt)}</td>
                <td className="mono">{time(source.lastErrorAt)}</td>
                <td>{source.lastError ? t(`problem.${source.lastError}`) : t('source.none')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <section className="panel">
        <h2>{t('settings.log.title')}</h2>
        <p className="hint">{t('settings.log.what')}</p>
        <button type="button" onClick={() => void window.api.openLog()}>
          {t('settings.log.open')}
        </button>
      </section>
      <section className="panel">
        <h2>{t('settings.notice.title')}</h2>
        <p className="notice">{t('settings.notice.text')}</p>
      </section>
    </>
  )
}
