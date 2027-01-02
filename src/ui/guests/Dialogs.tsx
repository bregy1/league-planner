import { useTranslation } from 'react-i18next'
import type { GuestResult } from '../../core/guest'
import type { RegionId } from '../../core/regions'
import { RiotIdDialog } from '../AddAccount'
import { Dialog } from '../Dialog'
import { wrongOf } from './words'

interface Of {
  id: string
  name: string
}

/** One more account of the same person. spec: LOOK-006.S1 */
export function AddGuestAccount({ guest: { id, name }, region, onClose }: { guest: Of; region: RegionId; onClose(): void }) {
  const { t } = useTranslation()
  return (
    <RiotIdDialog
      title={t('guests.account.add.title', { name })}
      hint={t('guests.account.add.hint')}
      region={region}
      onClose={onClose}
      add={async (riotId, of) => {
        const result = await window.api.addGuestAccount(id, riotId, of).catch((): GuestResult => ({ ok: false, reason: 'fault' }))
        return result.ok ? null : wrongOf(t, result)
      }}
    />
  )
}

/** Asks once. spec: LOOK-004.S5 */
export function DeleteGuest({ guest: { id, name }, onDeleted, onClose }: { guest: Of; onDeleted(): void; onClose(): void }) {
  const { t } = useTranslation()
  return (
    <Dialog title={t('guests.remove.title', { name })} onClose={onClose}>
      {(close) => (
        <>
          <p>{t('guests.remove.text', { name })}</p>
          <div className="row">
            <button
              className="primary"
              type="button"
              onClick={() => {
                close()
                void window.api.removeGuest(id).then(onDeleted)
              }}
            >
              {t('guests.remove.yes')}
            </button>
            <button type="button" onClick={close}>
              {t('account.cancel')}
            </button>
          </div>
        </>
      )}
    </Dialog>
  )
}
