// All data as one file, on SCR-settings, and SCR-restore. spec: SET-026, SET-027
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { AppState, BackupSide, RestoreProblem, RestoreResult, SavedFile, SaveResult } from '../core/types'
import { Dialog } from './Dialog'
import { dateTime, decimal, wholeNumber } from './time'

export const SAVE_PROBLEM = {
  full: 'backup.full',
  notWritable: 'backup.notWritable',
  inUse: 'backup.inUse',
  failed: 'backup.other',
} as const satisfies Record<Extract<SaveResult, { ok: false }>['reason'], string>

type Problem = RestoreProblem | Extract<RestoreResult, { ok: false }>['reason']

export const RESTORE_PROBLEM = {
  damaged: 'restore.damaged',
  foreign: 'restore.foreign',
  newer: 'restore.newer',
  inUse: 'restore.inUse',
  full: 'restore.full',
  notWritable: 'restore.notWritable',
  failed: 'restore.failed',
  stuck: 'restore.stuck',
  // Of the converted copy, which did not open.
  unreadable: 'restore.failed',
  blocked: 'restore.failed',
  missing: 'restore.failed',
} as const satisfies Record<Problem, string>

/** What stands against the chosen file itself. Everything else failed on the way, and the dialog says that nothing changed. */
const OF_THE_FILE: readonly Problem[] = ['damaged', 'foreign', 'newer', 'inUse']

/** Where the player brought a file back from. The screens were loaded anew since, so that nothing of before is left in them. */
export type RestoredFrom = 'settings' | 'overview'
const NOTE = 'restored'
/** `kept`: the name of the file with the data of before. */
interface Note {
  from: RestoredFrom
  kept: string
}

function noted(): Note | null {
  // Tests of the logic have no browser.
  if (typeof sessionStorage === 'undefined') return null
  const note = sessionStorage.getItem(NOTE)
  sessionStorage.removeItem(NOTE)
  return note === null ? null : (JSON.parse(note) as Note)
}
export const restoredNote = noted()

/** spec: SET-027.S3, S6 */
export function Restored({ kept, focus = false, alone = false }: { kept: string; focus?: boolean; alone?: boolean }) {
  const { t } = useTranslation()
  const text = useRef<HTMLParagraphElement>(null)
  useEffect(() => {
    if (focus) text.current?.focus()
  }, [])
  return (
    <p ref={text} role="status" tabIndex={-1} className={alone ? 'panel restored' : 'restored'}>
      {t('restore.done', { name: kept })}
    </p>
  )
}

interface BackProps {
  locale: string
  /** The own AI is answering, and other data would lose that. */
  aiWriting: boolean
  from: RestoredFrom
  /** The keyboard goes back to the button, after the screens were loaded anew. */
  focus?: boolean
}

/** The button that brings a saved file back, and SCR-restore. spec: SET-027, ASK-008.S7 */
export function BringBack({ locale, aiWriting, from, focus = false }: BackProps) {
  const { t } = useTranslation()
  const button = useRef<HTMLButtonElement>(null)
  const asking = useRef(false)
  const [looking, setLooking] = useState(false)
  const [found, setFound] = useState<SavedFile | null>(null)
  const [working, setWorking] = useState(false)
  const [failed, setFailed] = useState<Problem>()
  useEffect(() => {
    if (focus) button.current?.focus()
  }, [])

  async function choose() {
    if (asking.current) return
    asking.current = true
    setLooking(true)
    setFailed(undefined)
    // Not disabled meanwhile, so that the keyboard stays on the button.
    const answer = await window.api.chooseSavedFile().catch((): SavedFile => ({ ok: false, file: '', reason: 'failed' }))
    asking.current = false
    setLooking(false)
    setFound(answer)
  }

  async function bringBack(token: number) {
    setWorking(true)
    const result = await window.api.bringBack(token).catch((): RestoreResult => ({ ok: false, reason: 'failed' }))
    if (!result.ok) {
      setWorking(false)
      return setFailed(result.reason)
    }
    sessionStorage.setItem(NOTE, JSON.stringify({ from, kept: result.kept }))
    window.location.reload()
  }

  function closed() {
    // Named, because the dialog may say so only when the next look has begun.
    if (found?.ok) void window.api.discardSavedFile(found.token)
    setFound(null)
  }

  const problem = failed ?? (found && !found.ok ? found.reason : undefined)
  return (
    <>
      <button ref={button} type="button" onClick={() => void choose()}>
        {t('backup.restore')}
      </button>
      <span role="status" className="hint">
        {looking && t('restore.looking')}
      </span>
      {found && (
        <Dialog title={t('restore.title')} onClose={closed} busy={working}>
          {(close) => (
            <>
              {found.file && (
                <p>
                  <code className="path">{found.file}</code>
                </p>
              )}
              {problem !== undefined || !found.ok ? (
                <>
                  <p className="error" role="alert">
                    {t(RESTORE_PROBLEM[problem ?? 'failed'])}
                  </p>
                  {/* Then the sentence of the reason says where it is. */}
                  {problem !== 'stuck' && !OF_THE_FILE.includes(problem ?? 'failed') && <p>{t('restore.kept')}</p>}
                  <div className="row">
                    <button type="button" className="primary" autoFocus onClick={close}>
                      {t('restore.close')}
                    </button>
                  </div>
                </>
              ) : (
                <>
                  <div className="fileAndNow">
                    <Side name={t('restore.inFile')} side={found.saved} locale={locale} />
                    <Side name={t('restore.now')} side={found.present} locale={locale} />
                  </div>
                  <p>{t('restore.what')}</p>
                  {aiWriting && !working && <p role="status">{t('ai.stillWriting')}</p>}
                  <p role="status">{working && t('restore.working')}</p>
                  <div className="row">
                    <button type="button" className="primary" disabled={working} onClick={close}>
                      {t('restore.cancel')}
                    </button>
                    <button type="button" disabled={working} onClick={() => void bringBack(found.token)}>
                      {t('restore.confirm')}
                    </button>
                  </div>
                </>
              )}
            </>
          )}
        </Dialog>
      )}
    </>
  )
}

function Side({ name, side, locale }: { name: string; side: BackupSide; locale: string }) {
  const { t } = useTranslation()
  const counts = [
    ['restore.accounts', side.accounts],
    ['restore.matches', side.matches],
    ['restore.teams', side.teams],
  ] as const
  return (
    <section aria-label={name}>
      <h3>{name}</h3>
      {counts.every(([, count]) => count === 0) ? (
        <p className="hint">{t('restore.none')}</p>
      ) : (
        <dl>
          <dt>{t('restore.changed')}</dt>
          <dd className="mono">{dateTime(locale, side.changedAt)}</dd>
          {counts.map(([key, count]) => (
            <div key={key}>
              <dt>{t(key)}</dt>
              <dd className="mono">{wholeNumber(locale, count)}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}

interface Props {
  locale: string
  aiWriting: boolean
  /** What the app is saving, and what came of it. */
  backup: Extract<AppState, { kind: 'ready' }>['backup']
  /** A file was brought back from here just now: the name of the file with the data of before. */
  restored: string | null
}

/** "Save as a file" and "Bring a saved file back", in the box about the data. spec: SET-026, SET-027 */
export function Backup({ locale, aiWriting, backup: { saving, saved }, restored }: Props) {
  const { t } = useTranslation()
  return (
    <div className="backup">
      <p className="hint">{t('backup.what')}</p>
      <div className="row">
        {/* The app saves one file at a time, and says so here. */}
        <button type="button" onClick={() => void window.api.saveData().catch(() => {})}>
          {t('backup.save')}
        </button>
        <BringBack locale={locale} aiWriting={aiWriting} from="settings" focus={restored !== null} />
      </div>
      {restored !== null && <Restored kept={restored} />}
      <div role="status">
        {saving && <p className="hint">{t('backup.saving')}</p>}
        {saved?.ok && (
          <>
            <p>{t('backup.done', { when: dateTime(locale, saved.savedAt), size: decimal(locale, saved.size / 1024 / 1024, 1) })}</p>
            <p>
              <code className="path">{saved.file}</code>
            </p>
          </>
        )}
      </div>
      {saved && !saved.ok && (
        <p className="error" role="alert">
          {t('backup.failed')} {t(SAVE_PROBLEM[saved.reason])}
        </p>
      )}
    </div>
  )
}
