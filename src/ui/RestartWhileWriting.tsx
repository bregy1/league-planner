import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { Dialog } from './Dialog'

interface Props {
  version: string
  /** Once the answer is there, nothing can be lost any more, and the question goes. */
  isWriting: boolean
  onClose(): void
}

/** Installing would lose the answer that is being written. spec: ASK-008.S7 */
export function RestartWhileWriting({ version, isWriting, onClose }: Props) {
  const { t } = useTranslation()
  return (
    <Dialog title={t('update.install.title', { version })} onClose={onClose}>
      {(close) => (
        <>
          {!isWriting && <Done close={close} />}
          <p>{t('ai.stillWriting')}</p>
          <div className="row">
            <button className="primary" type="button" onClick={close}>
              {t('update.install.wait')}
            </button>
            <button
              type="button"
              onClick={() => {
                close()
                void window.api.restartForUpdate()
              }}
            >
              {t('update.install.now')}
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
