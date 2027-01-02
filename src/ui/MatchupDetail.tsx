import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Role } from '../core/match'
import { FEW, MARKS, MATCHUP_NOTE_LENGTH, PUBLIC_SOURCES, type Champion as ChampionData, type MatchupRow, type Results } from '../core/types'
import { Box } from './Box'
import { Guide } from './Guide'
import { otherPatch } from './PublicNumbers'
import { count, wholeNumber } from './time'
import { Tip } from './Tip'
import type { Entries } from './useEntries'
import { Gold, Points, show } from './values'

/** Typing has stopped for so long before a note is stored. */
const PAUSE = 500

interface Props {
  row: MatchupRow
  /** The chosen one, for the guide. */
  role: Role
  patch: string | null
  results: Results
  entries: Entries
  /** The player is working here, so this matchup has to stay, whatever new numbers say. */
  onHold(): void
  locale: string
}

/** The chosen row with all its parts, the own mark and the own note. spec: CNTR-008 to CNTR-010, CNTR-013.S3, CNTR-013.S7, CNTR-014 */
export function MatchupDetail({ row, role, patch, results, entries, onHold, locale }: Props) {
  const { t } = useTranslation()
  const ownResults = results !== 'all'
  const publicNumbers = results !== 'mine'
  const id = useId()
  const { champion, opponent, parts, wins, losses } = row
  const names = { champion: champion.name, opponent: opponent.name }
  const record = `${wholeNumber(locale, wins)}–${wholeNumber(locale, losses)}`
  const games = wins + losses
  const known = row.sources[0]
  const percent = (value: number, digits?: number) => show(t, locale, 'winRate', value, digits)
  const share = row.share > 0 ? percent(row.share, 0) : t('counter.part.own.little', { share: percent(1, 0) })
  const inGeneral = ({ name }: ChampionData, value: number | null) => (
    <>
      <dt>{t('counter.part.opponent', { name })}</dt>
      <dd className="part">
        <Points value={value} locale={locale} />
      </dd>
    </>
  )
  const gold = (
    <>
      <dt>{t('counter.part.gold')}</dt>
      <dd>
        <Gold value={row.gold} t={t} locale={locale} />
      </dd>
    </>
  )
  // Below what counts, and above what does not.
  const total = (
    <dl key="total" className="total">
      <dt className="sum">{t('counter.part.total')}</dt>
      <dd className="sum">{show(t, locale, 'winRate', row.total)}</dd>
      {ownResults && gold}
    </dl>
  )
  const played = games > 0 ? t('counter.part.own.record', { record }) : t('counter.games')
  const mine = (
    <section key="mine">
      <h3>{t(ownResults ? 'counter.from.mine' : 'counter.from.notCounted')}</h3>
      <dl>
        {ownResults && (
          <>
            <dt>{t('counter.part.average')}</dt>
            <dd className="part">{percent(parts.average)}</dd>
            <dt>{t('counter.part.champion', { name: champion.name })}</dt>
            <dd className="part">
              <Points value={parts.champion} locale={locale} />
            </dd>
          </>
        )}
        <dt>
          {ownResults ? (
            <Tip className="term" text={t('counter.part.own.meaning')}>
              {played}
            </Tip>
          ) : (
            played
          )}
        </dt>
        {ownResults ? (
          <dd className="part">
            <Points value={parts.own} locale={locale} />
          </dd>
        ) : (
          <>
            <dd>{games > 0 ? percent((100 * wins) / games, 0) : t('source.none')}</dd>
            {gold}
          </>
        )}
      </dl>
      {/* spec: CNTR-008.S4 */}
      {games > 0 && (
        <p className="hint">
          {ownResults && t('counter.part.own.share', { ...count(locale, games), share })} {games < FEW && t('counter.part.own.few', { few: FEW })}
        </p>
      )}
    </section>
  )
  const everybody = (
    <section key="public">
      <h3>{t(publicNumbers ? 'counter.from.public' : 'counter.from.publicNotCounted')}</h3>
      <dl>
        {!ownResults && (
          <>
            <dt>{t('counter.part.even')}</dt>
            <dd className="part">{percent(parts.average)}</dd>
            {inGeneral(champion, parts.champion)}
          </>
        )}
        {publicNumbers && (
          <>
            {inGeneral(opponent, parts.opponent)}
            <dt>
              <Tip className="term" text={t('counter.part.matchup.meaning')}>
                {t('counter.pair', names)}
              </Tip>
            </dt>
            <dd className="part">
              <Points value={parts.matchup} locale={locale} />
            </dd>
          </>
        )}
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
      </dl>
    </section>
  )
  return (
    <div className="aside" onFocus={onHold}>
      <Box className="detail" title={t('counter.pair', names)}>
        <div className="in">
          <div className="parts">
            {{ with: [mine, everybody, total], all: [everybody, total, mine], mine: [mine, total, everybody] }[results]}
          </div>
          {row.sources.length < PUBLIC_SOURCES.length && (
            <p className="hint">{known ? t('counter.public.only', { name: t(`source.${known.source}`) }) : t('counter.noPublic')}</p>
          )}
          <Guide key={champion.id} {...{ champion, role }} />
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
        </div>
      </Box>
    </div>
  )
}

interface NoteProps {
  stored: string
  onStore(note: string): void
  locale: string
  /** More than "My note", where there are two. */
  label?: string
}

/** Stores by itself: when typing pauses, and when the field or the app is left in any way. spec: CNTR-010 */
export function Note({ stored, onStore, locale, label }: NoteProps) {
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
        {label ?? t('counter.note')}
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
