import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { FolderAction, FolderChoice, FolderResult } from '../core/types'
import { Dialog } from './Dialog'
import { dateTime } from './time'

type Found = Extract<FolderChoice, { folder: string }>
type Problem = Exclude<FolderChoice, Found>['kind'] | Extract<FolderResult, { ok: false }>['reason']

/** The text for each reason why the folder was not changed. */
export const FOLDER_PROBLEM = {
  same: 'storage.same',
  network: 'storage.network',
  notAllowed: 'storage.notAllowed',
  inProgram: 'storage.inProgram',
  notWritable: 'storage.notWritable',
  full: 'storage.full',
  different: 'storage.different',
  failed: 'storage.failed',
  blocked: 'storage.failed',
  missing: 'storage.failed',
  unreadable: 'data.unreadable',
  newer: 'data.newer',
} as const satisfies Record<Problem, string>

export const FOLDER_DONE = {
  move: 'storage.done.move',
  empty: 'storage.done.empty',
  use: 'storage.done.use',
} as const satisfies Record<FolderAction, string>

const BUTTON = { move: 'storage.move', empty: 'storage.empty', use: 'storage.use' } as const satisfies Record<FolderAction, string>

interface Props {
  /** The standard folder is in use, so it is not offered. */
  standard: boolean
  locale: string
  /** The own AI is answering, and a change of the folder would lose that. */
  aiWriting: boolean
}

/** The buttons to change the storage folder, SCR-storage and what came of it. spec: SET-009, SET-010, SET-011, ASK-008.S7 */
export function StorageFolder({ standard, locale, aiWriting }: Props) {
  const { t } = useTranslation()
  const [found, setFound] = useState<Found | null>(null)
  const [working, setWorking] = useState<FolderAction | null>(null)
  const [done, setDone] = useState<{ action: FolderAction; leftOver: string | null }>()
  const [problem, setProblem] = useState<Problem>()

  async function choose(useStandard: boolean) {
    setDone(undefined)
    setProblem(undefined)
    const choice = await window.api.chooseFolder(useStandard).catch((): FolderChoice => ({ kind: 'notWritable' }))
    if (choice === null) return
    if ('folder' in choice) setFound(choice)
    else setProblem(choice.kind)
  }

  async function change(action: FolderAction, close: () => void) {
    setWorking(action)
    const result = await window.api.changeFolder(action).catch((): FolderResult => ({ ok: false, reason: 'failed' }))
    setWorking(null)
    if (result.ok) setDone({ action, leftOver: result.leftOver })
    else setProblem(result.reason)
    close()
  }

  const actions: FolderAction[] = found?.kind === 'used' ? ['use'] : found?.canMove ? ['move', 'empty'] : ['empty']
  return (
    <>
      <div className="row">
        <button type="button" onClick={() => void choose(false)}>
          {t('storage.choose')}
        </button>
        {!standard && (
          <button type="button" onClick={() => void choose(true)}>
            {t('storage.standard')}
          </button>
        )}
      </div>
      <p role="status">{done && t(FOLDER_DONE[done.action])}</p>
      {done?.leftOver && <p className="error">{t('storage.leftOver', { folder: done.leftOver })}</p>}
      {problem && (
        <p className="error" role="alert">
          {t(FOLDER_PROBLEM[problem])} {t('storage.unchanged')}
        </p>
      )}
      {found && (
        <Dialog title={t('storage.title')} onClose={() => setFound(null)} busy={working !== null}>
          {(close) => (
            <>
              <p>
                {t('storage.new')}: <code className="path">{found.folder}</code>
              </p>
              {found.kind === 'used' && <p>{t('storage.used', { when: dateTime(locale, found.changedAt) })}</p>}
              {actions.includes('move') && <p className="hint">{t('storage.moveOrEmpty')}</p>}
              <p className="hint">{t('storage.cloud')}</p>
              {aiWriting && working === null && <p role="status">{t('ai.stillWriting')}</p>}
              <div className="row">
                {actions.map((action, i) => (
                  <button
                    key={action}
                    type="button"
                    className={i === 0 ? 'primary' : undefined}
                    disabled={working !== null}
                    onClick={() => void change(action, close)}
                  >
                    {t(working === action ? (action === 'move' ? 'storage.moving' : 'storage.opening') : BUTTON[action])}
                  </button>
                ))}
                <button type="button" onClick={close} disabled={working !== null}>
                  {t('storage.cancel')}
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
    </>
  )
}
