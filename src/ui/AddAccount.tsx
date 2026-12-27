import { useId, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { REGIONS, type RegionId } from '../core/regions'
import type { AddResult } from '../core/types'
import { Dialog } from './Dialog'

export type AddProblem = Extract<AddResult, { ok: false }>

/** The text for each reason why an account could not be added or found. */
export const ADD_PROBLEM = {
  format: 'account.add.format',
  notFound: 'account.add.notFound',
  existed: 'account.add.existed',
  offline: 'source.offline',
  fault: 'source.fault',
  rejected: 'key.expired',
  wait: 'account.add.wait',
} as const satisfies Record<AddProblem['reason'], string>

interface Props {
  onAdded(id: string, existed: boolean): void
  onClose(): void
}

/** SCR-add-account. spec: ACC-001 */
export function AddAccount({ onAdded, onClose }: Props) {
  const { t } = useTranslation()
  const id = useId()
  const [riotId, setRiotId] = useState('')
  const [region, setRegion] = useState<RegionId>('euw1')
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<AddProblem>()

  async function submit(event: FormEvent, close: () => void) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setProblem(undefined)
    const result = await window.api.addAccount(riotId, region).catch((): AddResult => ({ ok: false, reason: 'fault' }))
    setBusy(false)
    if (!result.ok) return setProblem(result)
    onAdded(result.id, result.existed)
    close()
  }

  return (
    <Dialog title={t('account.add.title')} onClose={onClose}>
      {(close) => (
        <form onSubmit={(event) => void submit(event, close)}>
          <div className="fields">
            <label htmlFor={`${id}-name`}>{t('account.add.riotId')}</label>
            <label htmlFor={`${id}-region`}>{t('account.add.region')}</label>
            <input
              id={`${id}-name`}
              autoFocus
              autoComplete="off"
              placeholder={t('account.add.example')}
              value={riotId}
              onChange={(event) => setRiotId(event.target.value)}
              aria-invalid={problem?.reason === 'format' || problem?.reason === 'notFound'}
              aria-describedby={`${id}-hint ${id}-error`}
            />
            <select id={`${id}-region`} value={region} onChange={(event) => setRegion(event.target.value as RegionId)}>
              {REGIONS.map((each) => (
                <option key={each.id} value={each.id}>
                  {each.name}
                </option>
              ))}
            </select>
          </div>
          <p className="hint" id={`${id}-hint`}>
            {t('account.add.hint')}
          </p>
          <p className="error" id={`${id}-error`} role="alert">
            {problem && t(ADD_PROBLEM[problem.reason], { n: problem.seconds })}
          </p>
          <div className="row">
            <button className="primary" type="submit" disabled={busy}>
              {t(busy ? 'account.add.busy' : 'account.add.submit')}
            </button>
            <button type="button" onClick={close} disabled={busy}>
              {t('account.cancel')}
            </button>
          </div>
        </form>
      )}
    </Dialog>
  )
}
