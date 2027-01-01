import { useState } from 'react'
import { useCopied } from '../useCopied'
import { useTranslation } from 'react-i18next'
import type { AppState, SourceStatus, UpdateState } from '../../core/types'
import { DataPlace } from '../DataPlace'
import { KeyForm } from '../KeyForm'
import { OwnAiSettings } from '../OwnAi'
import { PageName } from '../PageName'
import { Scroll } from '../Scroll'
import { SortHeading, useSorting } from '../SortHeading'
import { StorageFolder } from '../StorageFolder'
import { Tick } from '../Tick'
import { dateTime } from '../time'
import { UpdateSettings } from '../Updates'

interface Props {
  keyEnd: string
  /** Then every page already shows a field for a new key. */
  keyRejected: boolean
  sources: SourceStatus[]
  storage: Extract<AppState, { kind: 'ready' }>['storage']
  /** The page Statistics is in the sidebar. */
  statistics: boolean
  update: UpdateState
  /** The own AI is answering. */
  aiWriting: boolean
  locale: string
}

/** SCR-settings. spec: SET-002, SET-005, SET-006, SET-009, SET-014, SET-017, SET-021, SET-022, SET-024, ASK-007 */
export function Settings({ keyEnd, keyRejected, sources, storage, statistics, update, aiWriting, locale }: Props) {
  const { t } = useTranslation()
  const [copied, copy] = useCopied()
  const [mode, setMode] = useState<'view' | 'replace' | 'saved'>('view')
  const { sorted, by } = useSorting({
    source: ({ source }: SourceStatus) => t(`source.${source}`),
    state: ({ state }) => t(`source.${state}`),
    success: ({ lastSuccessAt }) => lastSuccessAt,
    error: ({ lastErrorAt }) => lastErrorAt,
    reason: ({ lastError }) => lastError && t(`problem.${lastError}`),
  })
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
        <DataPlace folder={storage.folder} />
        <p className="hint">{t('storage.what')}</p>
        <StorageFolder standard={storage.standard} locale={locale} aiWriting={aiWriting} />
      </section>
      <OwnAiSettings />
      <section className="panel">
        <h2>{t('settings.pages.title')}</h2>
        <Tick text={t('settings.statistics')} meaning={t('settings.statistics.meaning')} checked={statistics} onChange={(shown) => void window.api.showStatistics(shown)} />
      </section>
      <section className="panel flush">
        <header>
          <h2>{t('settings.sources.title')}</h2>
        </header>
        <Scroll rows={sources.length} label={t('settings.sources.title')}>
          <table>
            <thead>
              <tr>
                <SortHeading {...by} column="source" text={t('settings.sources.source')} rising />
                <SortHeading {...by} column="state" text={t('settings.sources.state')} rising />
                <SortHeading {...by} column="success" text={t('settings.sources.success')} />
                <SortHeading {...by} column="error" text={t('settings.sources.error')} />
                <SortHeading {...by} column="reason" text={t('settings.sources.reason')} rising />
              </tr>
            </thead>
            <tbody>
              {sorted(sources).map((source) => (
                <tr key={source.source}>
                  <th scope="row">{t(`source.${source.source}`)}</th>
                  <td>
                    <span className="source" data-state={source.state}>
                      {t(`source.${source.state}`)}
                    </span>
                  </td>
                  <td className="mono">{time(source.lastSuccessAt)}</td>
                  <td className="mono">{time(source.lastErrorAt)}</td>
                  <td className="reason">{source.lastError ? t(`problem.${source.lastError}`) : t('source.none')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Scroll>
      </section>
      <section className="panel">
        <h2>{t('settings.log.title')}</h2>
        <p className="hint">{t('settings.log.what')}</p>
        <div className="row">
          <button type="button" onClick={() => void window.api.openLog()}>
            {t('settings.log.open')}
          </button>
          <button type="button" onClick={copy}>
            {t('settings.log.copy')}
          </button>
        </div>
        <p role="status">{copied && t('settings.log.copied')}</p>
      </section>
      <UpdateSettings update={update} />
      <section className="panel">
        <h2>{t('settings.notice.title')}</h2>
        <p className="notice">{t('settings.notice.text')}</p>
      </section>
    </>
  )
}
