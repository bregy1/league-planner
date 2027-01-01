import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Dialog } from './Dialog'

interface Props {
  version: string
  /** Once the answer is there, nothing can be lost any more, and the question goes. */
  isWriting: boolean
  onClose(): void
}

/** A restart would lose the answer that is being written. spec: ASK-008.S7 */
export function RestartWhileWriting({ version, isWriting, onClose }: Props) {
  const { t } = useTranslation()
  return (
    <Dialog title={t('update.restart.title', { version })} onClose={onClose}>
      {(close) => (
        <>
          {!isWriting && <Done close={close} />}
          <p>{t('ai.stillWriting')}</p>
          <div className="row">
            <button className="primary" type="button" onClick={close}>
              {t('update.restart.wait')}
            </button>
            <button
              type="button"
              onClick={() => {
                close()
                void window.api.restartForUpdate()
              }}
            >
              {t('update.restart.now')}
            </button>
          </div>
        </>
      )}
    </Dialog>
  )
}

/** Closes the dialog as its buttons do, so that the focus goes back. */
function Done({ close }: { close(): void }) {
  useEffect(close)
  return null
}
