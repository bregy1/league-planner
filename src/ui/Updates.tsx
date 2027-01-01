import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { UpdateState } from '../core/types'
import { RestartWhileWriting } from './RestartWhileWriting'
import { ago } from './time'
import { useNow } from './useNow'

/** In the status bar, only when a newer version has arrived. spec: SET-024.S1, SET-024.S4, ASK-008.S7 */
export function UpdateReady({ update, aiWriting }: { update: UpdateState; aiWriting: boolean }) {
  const { t } = useTranslation()
  const [isAsked, setIsAsked] = useState(false)
  // The loaded file was taken away: say so where "Restart" was, and load it again.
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
  if (update.ready === null) {
    // Another version is being loaded, or this one was taken back: the question about it is over.
    if (isAsked) setIsAsked(false)
    return null
  }
  return (
    <>
      <span className="updateReady">
        <span role="status">{t('update.ready', { version: update.ready })}</span>
        <button type="button" disabled={update.busy !== null} onClick={() => (aiWriting ? setIsAsked(true) : void window.api.restartForUpdate())}>
          {t(update.busy === 'restarting' ? 'update.restarting' : 'update.restart')}
        </button>
      </span>
      {isAsked && <RestartWhileWriting version={update.ready} isWriting={aiWriting} onClose={() => setIsAsked(false)} />}
    </>
  )
}

/** The version and the looks for a newer one, in SCR-settings. spec: SET-024.S4, SET-024.S5 */
export function UpdateSettings({ update }: { update: UpdateState }) {
  const { t } = useTranslation()
  const now = useNow()
  const { version, looks, checkedAt, busy, loading, newest, failed, unfinished } = update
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
          </div>
          <p role="status">
            {busy === 'checking' && t('update.checking')}
            {busy === 'loading' && t('update.loading', { version: loading })}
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
