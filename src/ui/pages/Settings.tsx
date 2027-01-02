import { Activity, useEffect, useRef, useState } from 'react'
import { useCopied } from '../useCopied'
import { useTranslation } from 'react-i18next'
import { LANGUAGES, type AppState, type Language, type SourceStatus, type UpdateState } from '../../core/types'
import { Backup } from '../Backup'
import { DataPlace } from '../DataPlace'
import { Developer } from '../Developer'
import { WhyKey } from '../docs/WhyKey'
import { KeyForm } from '../KeyForm'
import { Maker } from '../Maker'
import { OwnAiSettings } from '../OwnAi'
import { PageName } from '../PageName'
import { Scroll } from '../Scroll'
import { SharingSettings } from '../Sharing'
import { SortHeading, useSorting } from '../SortHeading'
import { stays } from '../stays'
import { StorageFolder } from '../StorageFolder'
import { dateTime } from '../time'
import { UpdateSettings } from '../Updates'
import { useWayBack } from '../useWayBack'

/** Where an entry of the status bar or a tutorial leads: the field for the key, ready to type, or a part further down. spec: SET-003.S2, SET-005.S5, SET-032.S2 */
export type SettingsPlace = 'key' | 'sharing' | 'sources' | 'ai' | 'data' | 'backup'

interface Props {
  /** Null with an activation code and no key. spec: TEAM-001.S7 */
  keyEnd: string | null
  /** Then every page already shows a field for a new key. */
  keyRejected: boolean
  alwaysAskKey: boolean
  sharing: Extract<AppState, { kind: 'ready' }>['sharing']
  at: SettingsPlace | null
  onArrived(): void
  /** "Why a key?" was pressed, and its tutorial is shown. spec: SET-032.S6 */
  why: boolean
  onWhy(why: boolean): void
  sources: SourceStatus[]
  storage: Extract<AppState, { kind: 'ready' }>['storage']
  update: UpdateState
  /** The own AI is answering. */
  aiWriting: boolean
  locale: string
  backup: Extract<AppState, { kind: 'ready' }>['backup']
  /** A saved file was brought back from this page just now: the name of the file with the data of before. */
  restored: string | null
}

/** SCR-settings. spec: SET-002, SET-003, SET-005, SET-006, SET-009, SET-014, SET-017, SET-022, SET-024, SET-025, SET-026, SET-027, SET-029, SET-030, ASK-007, SET-032.S6, SET-035, TEAM-001 */
export function Settings({ keyEnd, keyRejected, alwaysAskKey, sharing, at, onArrived, why, onWhy, sources, storage, update, aiWriting, locale, backup, restored }: Props) {
  const { t, i18n } = useTranslation()
  const [copied, copy] = useCopied()
  const [mode, setMode] = useState<'view' | 'replace' | 'saved'>('view')
  const { sorted, by } = useSorting({
    source: ({ source }: SourceStatus) => t(`source.${source}`),
    state: ({ state }) => t(`source.${state}`),
    success: ({ lastSuccessAt }) => lastSuccessAt,
    error: ({ lastErrorAt }) => lastErrorAt,
    reason: ({ lastError }) => lastError && t(`problem.${lastError}`),
  })
  const [unkept, setUnkept] = useState(false)
  /** The texts follow at once; the choice is kept for the next start. spec: SET-025.S2 */
  function choose(language: Language) {
    void i18n.changeLanguage(language)
    setUnkept(false)
    window.api.setLanguage(language).catch(() => setUnkept(true))
  }
  const keyPanel = useRef<HTMLElement>(null)
  const storagePanel = useRef<HTMLElement>(null)
  const sourcesHeading = useRef<HTMLHeadingElement>(null)
  const wayBack = useWayBack(why)
  function readWhy() {
    wayBack.main.current = document.querySelector<HTMLElement>('.page')
    wayBack.leave()
    onWhy(true)
  }
  useEffect(() => {
    if (!at) return
    if (at === 'key') {
      keyPanel.current!.scrollIntoView({ block: 'nearest' })
      // While the key works there is only the button that brings the field.
      keyPanel.current!.querySelector<HTMLElement>('input[type=password], button')?.focus()
    } else {
      const target = {
        sources: () => sourcesHeading.current,
        sharing: () => document.querySelector<HTMLElement>('.sharing h2'),
        ai: () => document.querySelector<HTMLElement>('.ownAi h2'),
        data: () => storagePanel.current!.querySelector<HTMLElement>('h2'),
        backup: () => storagePanel.current!.querySelector<HTMLElement>('.backup button'),
      }[at]()
      target?.scrollIntoView({ block: at === 'backup' ? 'center' : 'start' })
      target?.focus({ preventScroll: true })
    }
    onArrived()
  }, [at, onArrived])
  const [askUnkept, setAskUnkept] = useState(false)
  const time = (at: number | null) => (at === null ? t('source.none') : dateTime(locale, at))
  return (
    <>
      {why && <WhyKey page="settings" onBack={() => onWhy(false)} />}
      {/* It stays there behind the tutorial, with what was typed. */}
      <Activity mode={why ? 'hidden' : 'visible'}>
        <header ref={stays} className="bar">
          <div className="top">
            <PageName page="settings" />
          </div>
        </header>
        <section className="panel">
          <h2>{t('settings.language.title')}</h2>
          <div className="choice" role="group" aria-label={t('settings.language.title')}>
            {LANGUAGES.map((language) => (
              // Each one in its own language. spec: SET-025.S6
              <button key={language} type="button" lang={language} aria-pressed={i18n.language === language} onClick={() => choose(language)}>
                {t(`language.${language}`)}
              </button>
            ))}
          </div>
          {unkept && (
            <p className="error" role="alert">
              {t('settings.language.notKept')}
            </p>
          )}
        </section>
        <section ref={keyPanel} className="panel">
          <h2>{t('settings.key.title')}</h2>
          <div className="row">
            <span>{t('settings.key.current')}</span>
            {keyEnd === null ? <span>{t('settings.key.none')}</span> : <code>{t('settings.key.ends', { end: keyEnd })}</code>}
            {mode !== 'replace' && !keyRejected && (
              <button type="button" onClick={() => setMode('replace')}>
                {t(keyEnd === null ? 'settings.key.enter' : 'settings.key.replace')}
              </button>
            )}
          </div>
          {mode === 'replace' && !keyRejected && <KeyForm onSaved={() => setMode('saved')} onCancel={() => setMode('view')} onWhy={readWhy} />}
          {keyRejected && !alwaysAskKey && (
            <>
              <p className="error">{t('key.expired')}</p>
              <KeyForm focus={false} onSaved={() => setMode('saved')} onWhy={readWhy} />
            </>
          )}
          <p role="status">{mode === 'saved' && !keyRejected && t('settings.key.saved')}</p>
          <label className="check">
            <input
              type="checkbox"
              checked={alwaysAskKey}
              onChange={({ target }) => {
                setAskUnkept(false)
                window.api.setAlwaysAskKey(target.checked).catch(() => setAskUnkept(true))
              }}
            />
            {t('settings.key.always')}
          </label>
          <p className="hint">{t('settings.key.always.what')}</p>
          {askUnkept && (
            <p className="error" role="alert">
              {t('settings.key.always.notKept')}
            </p>
          )}
        </section>
        <SharingSettings sharing={sharing} locale={locale} />
        <section ref={storagePanel} className="panel storage">
          <h2 tabIndex={-1} className="toView">
            {t('storage.title')}
          </h2>
          <DataPlace folder={storage.folder} />
          <p className="hint">{t('storage.what')}</p>
          <StorageFolder standard={storage.standard} locale={locale} aiWriting={aiWriting} />
          <Backup locale={locale} aiWriting={aiWriting} backup={backup} restored={restored} />
        </section>
        <OwnAiSettings />
        <section className="panel flush">
          <header>
            <h2 ref={sourcesHeading} tabIndex={-1} className="toView">
              {t('settings.sources.title')}
            </h2>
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
        <UpdateSettings update={update} aiWriting={aiWriting} locale={locale} />
        <section className="panel">
          <h2>{t('settings.notice.title')}</h2>
          <p className="notice">{t('settings.notice.text')}</p>
        </section>
        <Developer changes={[sharing]} locale={locale} />
        <Maker />
      </Activity>
    </>
  )
}
