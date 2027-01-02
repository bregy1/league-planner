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

interface FieldsProps {
  id: string
  riotId: string
  onRiotId(riotId: string): void
  region: RegionId
  onRegion(region: RegionId): void
  /** What was typed is the reason. */
  invalid: boolean
  /** What else describes the field. */
  describedBy: string
  takesFocus?: boolean
}

/** A Riot ID and its region. spec: ACC-001 */
export function RiotIdFields({ id, riotId, onRiotId, region, onRegion, invalid, describedBy, takesFocus = false }: FieldsProps) {
  const { t } = useTranslation()
  return (
    <div className="fields">
      <label htmlFor={`${id}-name`}>{t('account.add.riotId')}</label>
      <label htmlFor={`${id}-region`}>{t('account.add.region')}</label>
      <input
        id={`${id}-name`}
        autoFocus={takesFocus}
        autoComplete="off"
        spellCheck={false}
        placeholder={t('account.add.example')}
        value={riotId}
        onChange={(event) => onRiotId(event.target.value)}
        aria-invalid={invalid}
        aria-describedby={describedBy}
      />
      <select id={`${id}-region`} value={region} onChange={(event) => onRegion(event.target.value as RegionId)}>
        {REGIONS.map((each) => (
          <option key={each.id} value={each.id}>
            {each.name}
          </option>
        ))}
      </select>
    </div>
  )
}

interface DialogProps {
  title: string
  hint: string
  region?: RegionId
  /** Returns what went wrong, or null. */
  add(riotId: string, region: RegionId): Promise<{ text: string; typed: boolean } | null>
  onClose(): void
}

/** Asks for one more account. */
export function RiotIdDialog({ title, hint, region: first = 'euw1', add, onClose }: DialogProps) {
  const { t } = useTranslation()
  const id = useId()
  const [riotId, setRiotId] = useState('')
  const [region, setRegion] = useState<RegionId>(first)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<Awaited<ReturnType<DialogProps['add']>>>(null)

  async function submit(event: FormEvent, close: () => void) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setProblem(null)
    const wrong = await add(riotId, region)
    setBusy(false)
    if (wrong) return setProblem(wrong)
    close()
  }

  return (
    <Dialog title={title} onClose={onClose}>
      {(close) => (
        <form onSubmit={(event) => void submit(event, close)}>
          <RiotIdFields {...{ id, riotId, region }} onRiotId={setRiotId} onRegion={setRegion} invalid={problem?.typed ?? false} describedBy={`${id}-hint ${id}-error`} takesFocus />
          <p className="hint" id={`${id}-hint`}>
            {hint}
          </p>
          <p className="error" id={`${id}-error`} role="alert">
            {problem?.text}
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

/** Something else has to be typed before it can work. */
export const isTyped = ({ reason }: AddProblem) => reason === 'format' || reason === 'notFound'

interface Props {
  onAdded(id: string, existed: boolean): void
  onClose(): void
}

/** SCR-add-account. spec: ACC-001 */
export function AddAccount({ onAdded, onClose }: Props) {
  const { t } = useTranslation()
  return (
    <RiotIdDialog
      title={t('account.add.title')}
      hint={t('account.add.hint')}
      onClose={onClose}
      add={async (riotId, region) => {
        const result = await window.api.addAccount(riotId, region).catch((): AddResult => ({ ok: false, reason: 'fault' }))
        if (!result.ok) return { text: t(ADD_PROBLEM[result.reason], { n: result.seconds }), typed: isTyped(result) }
        onAdded(result.id, result.existed)
        return null
      }}
    />
  )
}
