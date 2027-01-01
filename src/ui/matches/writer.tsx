// Who writes a match right now. While somebody else does, it can only be looked at here. spec: TEAM-008
import { createContext, useContext, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import type { MatchWriter } from '../../core/entry'
import { sinceWhen } from '../time'
import { useAnswer } from '../useAnswer'

/** What is inside can enter something. */
export const CanEnter = createContext(true)
export const useCanEnter = () => useContext(CanEnter)

interface EnteringProps {
  className: string
  /** The name of the group. */
  label?: string
  children: ReactNode
}

/** Buttons and lists that enter something. While somebody else writes they stay readable and do nothing. */
export function Entering({ className, label, children }: EnteringProps) {
  return (
    <fieldset className={`entering ${className}`} role={label === undefined ? 'none' : undefined} aria-label={label} disabled={!useCanEnter()}>
      {children}
    </fieldset>
  )
}

/** Undefined until the first answer, null without sharing. */
export function useWriter(id: string, changes: unknown[]) {
  const [times, setTimes] = useState(0)
  const [isAsking, setAsking] = useState(false)
  const writer = useAnswer(() => window.api.getWriter(id), [id, times, ...changes])
  return {
    writer,
    isLocked: writer?.who === 'other',
    /** The button was pressed, and the database has not said anything yet. */
    isAsking,
    async write() {
      setAsking(true)
      await window.api.writeMatch(id).catch(() => undefined)
      setAsking(false)
      setTimes((before) => before + 1)
    },
  }
}

interface LineProps {
  writer: MatchWriter | null | undefined
  isAsking: boolean
  onWrite(): void
  locale: string
}

/**
 * Quiet, and beside the buttons for the result: a line of its own would push the draft down with the first entry.
 * spec: TEAM-008.S8
 */
export function YouWrite({ writer }: Pick<LineProps, 'writer'>) {
  const { t } = useTranslation()
  if (!writer) return null
  return (
    <span className="youWrite" role="status">
      {writer.who === 'me' && writer.cutOffAt === null && t('entries.writes.me')}
    </span>
  )
}

/** One line above the draft, for those who watch and without a connection. spec: TEAM-008.S2, TEAM-008.S4 */
export function WriterLine({ writer, isAsking, onWrite, locale }: LineProps) {
  const { t } = useTranslation()
  if (!writer) return null
  const { who, name, cutOffAt } = writer
  const text =
    cutOffAt !== null
      ? t(`entries.writes.cut.${who ?? 'nobody'}`, { at: sinceWhen(locale, cutOffAt, Date.now()), name })
      : who === 'other' && t('entries.writes.other', { name })
  return (
    <div className="writes">
      <span role="status">{text}</span>
      {who === 'other' && (
        // Not disabled while it asks, because the keyboard would lose its place.
        <button type="button" aria-disabled={isAsking} onClick={() => !isAsking && onWrite()}>
          {t('entries.writes.take')}
        </button>
      )}
    </div>
  )
}
