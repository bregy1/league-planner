import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { UpdateState } from '../core/types'
import { percent } from './matches/words'
import { RestartWhileWriting } from './RestartWhileWriting'
import { ago } from './time'
import { useNow } from './useNow'

interface Props {
  update: UpdateState
  aiWriting: boolean
  locale: string
}

/** spec: SET-024.S9 */
function Download({ update: { loading, progress }, locale }: Pick<Props, 'update' | 'locale'>) {
  const { t } = useTranslation()
  const name = t('update.loading', { version: loading })
  const share = progress ?? 0
  return (
    <span className="updateLoad">
      {/* Read out once, not with every percent. */}
      <span role="status">{name}</span>
      <progress max={100} value={share} aria-label={name} />
      <span className="mono" aria-hidden="true">
        {percent(t, locale, share / 100)}
      </span>
    </span>
  )
}

/** Only this closes the app for the new version. spec: SET-024.S1, SET-024.S2, ASK-008.S7 */
function Install({ update, aiWriting }: Omit<Props, 'locale'>) {
  const { t } = useTranslation()
  const [isAsked, setIsAsked] = useState(false)
  if (update.ready === null) {
    // Another version is being loaded, or this one was taken back: the question about it is over.
    if (isAsked) setIsAsked(false)
    return null
  }
  return (
    <>
      <button type="button" className="install" disabled={update.busy !== null} onClick={() => (aiWriting ? setIsAsked(true) : void window.api.restartForUpdate())}>
        {t(update.busy === 'restarting' ? 'update.installing' : 'update.install')}
      </button>
      {isAsked && <RestartWhileWriting version={update.ready} isWriting={aiWriting} onClose={() => setIsAsked(false)} />}
    </>
  )
}

/** In the status bar, only while a newer version arrives or has arrived. spec: SET-024.S1, SET-024.S4 */
export function UpdateReady({ update, aiWriting, locale }: Props) {
  const { t } = useTranslation()
  if (update.progress !== null) return <Download update={update} locale={locale} />
  // The loaded file was taken away: say so where "Install" was, and load it again.
  if (update.gone) {
    return (
      <span className="updateReady">
        <span role="alert">{t('update.gone')}</span>
        <button type="button" disabled={update.busy !== null} onClick={() => void window.api.checkForUpdate()}>
          {t('update.again')}
        </button>
      </span>
    )
  }
  return (
    update.ready !== null && (
      <span className="updateReady">
        <span role="status">{t('update.ready', { version: update.ready })}</span>
        <Install update={update} aiWriting={aiWriting} />
      </span>
    )
  )
}

/** The version and the looks for a newer one, in SCR-settings. spec: SET-024.S4, SET-024.S5, SET-024.S9 */
export function UpdateSettings({ update, aiWriting, locale }: Props) {
  const { t } = useTranslation()
  const now = useNow()
  const { version, looks, checkedAt, busy, progress, ready, newest, failed, unfinished } = update
  return (
    <section className="panel updates">
      <h2>{t('update.title')}</h2>
      <p>{t('update.version', { version })}</p>
      {!looks ? (
        <p className="hint">{t('update.source')}</p>
      ) : (
        <>
          <p className="hint">{checkedAt === null ? t('update.notChecked') : t('update.checked', { ago: ago(t, checkedAt, now) })}</p>
          <div className="row">
            <button type="button" disabled={busy !== null} onClick={() => void window.api.checkForUpdate()}>
              {t('update.check')}
            </button>
            <Install update={update} aiWriting={aiWriting} />
          </div>
          {progress !== null && <Download update={update} locale={locale} />}
          <p role="status">
            {(busy === 'checking' || (busy === 'loading' && progress === null)) && t('update.checking')}
            {ready !== null && `${t('update.ready', { version: ready })}. ${t('update.install.hint')}`}
            {busy === null && newest && !failed && t('update.newest')}
          </p>
          {failed && (
            <p className="error" role="alert">
              {t(unfinished ? 'update.unfinished' : 'update.failed')}
            </p>
          )}
        </>
      )}
    </section>
  )
}
