import { useId, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { TeamAccount } from '../../core/team'
import type { AddResult } from '../../core/types'
import { ADD_PROBLEM, type AddProblem } from '../AddAccount'

interface Props {
  account: TeamAccount
  onCorrected(riotId: string): void
}

/** For an account that Riot does not know. The field stays until the app takes the correction. spec: SCOUT-005 */
export function CorrectRiotId({ account: { id, name, tag }, onCorrected }: Props) {
  const { t } = useTranslation()
  const field = useId()
  const wrong = `${name}#${tag}`
  const form = useRef<HTMLFormElement>(null)
  const [riotId, setRiotId] = useState(wrong)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<AddProblem>()

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setProblem(undefined)
    const result = await window.api.correctRiotId(id, riotId).catch((): AddResult => ({ ok: false, reason: 'fault' }))
    setBusy(false)
    if (!result.ok) return setProblem(result)
    // The field goes away with the next answer of the app, so the keyboard goes on from the title of the box.
    if (form.current?.contains(document.activeElement)) form.current.closest('section')?.querySelector('h2')?.focus({ preventScroll: true })
    onCorrected(riotId.trim())
  }

  return (
    <form ref={form} className="teams-correct" onSubmit={(event) => void submit(event)}>
      <p id={`${field}-why`}>
        <b>{t('teams.notFound')}</b> {t('teams.notFound.check')}
      </p>
      <input
        id={field}
        className="mine mono"
        autoComplete="off"
        spellCheck={false}
        aria-label={t('teams.notFound.correct', { riotId: wrong })}
        value={riotId}
        onChange={(event) => setRiotId(event.target.value)}
        aria-invalid={problem !== undefined}
        aria-describedby={`${field}-why ${field}-error`}
      />
      {/* Not disabled while it is busy: a disabled button would lose the focus. */}
      <button className="primary" type="submit" aria-disabled={busy} aria-label={busy ? undefined : t('teams.notFound.again', { riotId: wrong })}>
        {t(busy ? 'account.add.busy' : 'data.tryAgain')}
      </button>
      <p className="error" id={`${field}-error`} role="alert">
        {problem && t(problem.reason === 'existed' ? 'teams.problem.existed' : ADD_PROBLEM[problem.reason], { n: problem.seconds })}
      </p>
    </form>
  )
}
