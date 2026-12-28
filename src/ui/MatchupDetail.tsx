import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { MARKS, MATCHUP_NOTE_LENGTH, PUBLIC_SOURCES, type MatchupRow } from '../core/types'
import { Box } from './Box'
import { otherPatch } from './PublicNumbers'
import { count, wholeNumber } from './time'
import { Tip } from './Tip'
import type { Entries } from './useEntries'
import { Difference, Gold, show } from './values'

/** Typing has stopped for so long before a note is stored. */
const PAUSE = 500

interface Props {
  row: MatchupRow
  patch: string | null
  entries: Entries
  /** The player is working here, so this matchup has to stay, whatever new numbers say. */
  onHold(): void
  locale: string
}

/** The chosen row with all its parts, the own mark and the own note. spec: CNTR-008 to CNTR-010 */
export function MatchupDetail({ row, patch, entries, onHold, locale }: Props) {
  const { t } = useTranslation()
  const id = useId()
  const { champion, opponent, parts, wins, losses } = row
  const names = { champion: champion.name, opponent: opponent.name }
  const points = (value: number | null) =>
    value === null ? t('source.none') : <Difference value={value} digits={1} locale={locale} />
  const record = `${wholeNumber(locale, wins)}–${wholeNumber(locale, losses)}`
  const known = row.sources[0]
  return (
    <div className="aside" onFocus={onHold}>
      <Box className="detail" title={t('counter.pair', names)}>
        <div className="in">
          <dl>
            <dt>{t('counter.part.average')}</dt>
            <dd>{show(t, locale, 'winRate', parts.average)}</dd>
            <dt>{t('counter.part.champion', { name: champion.name })}</dt>
            <dd>{points(parts.champion)}</dd>
            <dt>{t('counter.part.opponent', { name: opponent.name })}</dt>
            <dd>{points(parts.opponent)}</dd>
            <dt>
              <Tip className="term" text={t('counter.part.matchup.meaning')}>
                {t('counter.pair', names)}
              </Tip>
            </dt>
            <dd>{points(parts.matchup)}</dd>
            {PUBLIC_SOURCES.map((source) => {
              const name = t(`source.${source}`)
              const said = row.sources.find((each) => each.source === source)
              return [
                <dt key={source} className="from">
                  {said ? t('counter.part.source', { name, ...count(locale, said.games) }) : name}
                  {said && otherPatch(t, said.patch, patch)}
                </dt>,
                // Its part in the total stands above, so this has no colour.
                <dd key={`${source} edge`} className="from">
                  {said ? show(t, locale, 'gold', said.edge, 1) : t('source.none')}
                </dd>,
              ]
            })}
            <dt>
              <Tip className="term" text={t('counter.part.own.meaning')}>
                {wins + losses > 0 ? t('counter.part.own.record', { record }) : t('counter.games')}
              </Tip>
            </dt>
            <dd>{points(parts.own)}</dd>
            <dt className="sum">{t('counter.part.total')}</dt>
            <dd className="sum">{show(t, locale, 'winRate', row.total)}</dd>
            <dt>{t('counter.part.gold')}</dt>
            <dd>
              <Gold value={row.gold} t={t} locale={locale} />
            </dd>
          </dl>
          {row.sources.length < PUBLIC_SOURCES.length && (
            <p className="hint">{known ? t('counter.public.only', { name: t(`source.${known.source}`) }) : t('counter.noPublic')}</p>
          )}
          <div>
            <p id={`${id}-mark`} className="hint">
              {t('counter.mark')}
            </p>
            <span className="toggle" role="group" aria-labelledby={`${id}-mark`}>
              {MARKS.map((mark) => (
                <button
                  key={mark}
                  type="button"
                  aria-pressed={row.mark === mark}
                  // The chosen one again takes the mark away.
                  onClick={() => entries.enter(row, { mark: row.mark === mark ? null : mark })}
                >
                  {t(`counter.kind.${mark}`)}
                </button>
              ))}
            </span>
          </div>
          <Note key={`${champion.id} ${opponent.id}`} stored={row.note} onStore={(note) => entries.enter(row, { note })} locale={locale} />
          {/* Below everything that can be clicked, so that nothing moves away under the mouse. */}
          <div role="alert">
            {entries.failed.map((entry) => {
              const text = 'mark' in entry.change ? 'counter.mark.failed' : 'counter.note.failed'
              return (
                <p key={`${text} ${entry.champion.id} ${entry.opponent.id}`} className="error">
                  {t(text, { champion: entry.champion.name, opponent: entry.opponent.name })}{' '}
                  <button className="small" type="button" onClick={() => entries.enter(entry, entry.change)}>
                    {t('data.tryAgain')}
                  </button>
                </p>
              )
            })}
          </div>
        </div>
      </Box>
    </div>
  )
}

interface NoteProps {
  stored: string
  onStore(note: string): void
  locale: string
}

/** Stores by itself: when typing pauses, and when the field or the app is left in any way. spec: CNTR-010 */
function Note({ stored, onStore, locale }: NoteProps) {
  const { t } = useTranslation()
  const id = useId()
  // From here on only typing changes the text, never an answer of the app.
  const [text, setText] = useState(stored)
  /** What is typed and not yet handed over. */
  const open = useRef<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  function store() {
    clearTimeout(timer.current)
    if (open.current === null) return
    const note = open.current.trim()
    open.current = null
    onStore(note)
  }
  useEffect(() => {
    const hidden = () => document.hidden && store()
    addEventListener('pagehide', store)
    document.addEventListener('visibilitychange', hidden)
    return () => {
      removeEventListener('pagehide', store)
      document.removeEventListener('visibilitychange', hidden)
      store()
    }
  }, [])
  return (
    <div>
      <label htmlFor={id} className="hint">
        {t('counter.note')}
      </label>
      <textarea
        id={id}
        className="mine"
        rows={3}
        maxLength={MATCHUP_NOTE_LENGTH}
        placeholder={t('counter.note.example')}
        aria-describedby={`${id}-length`}
        value={text}
        onChange={(event) => {
          setText(event.target.value)
          open.current = event.target.value
          clearTimeout(timer.current)
          timer.current = setTimeout(store, PAUSE)
        }}
        onBlur={store}
      />
      <p id={`${id}-length`} className="hint">
        {text.length >= 0.9 * MATCHUP_NOTE_LENGTH &&
          t('counter.note.length', { n: wholeNumber(locale, text.length), most: wholeNumber(locale, MATCHUP_NOTE_LENGTH) })}
      </p>
    </div>
  )
}
