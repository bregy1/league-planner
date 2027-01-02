import type { TFunction } from 'i18next'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { RealityCheck, RealityResult } from '../../core/reality'
import { pictureAttempt, type PageProps } from '../PageBar'
import { PageName } from '../PageName'
import { PageSymbol } from '../PageSymbol'
import { Chapter, chaptersOf, duration, knownOf, shortOf, type ChapterId } from '../reality/Chapter'
import { GetAll } from '../reality/GetAll'
import { stays } from '../stays'
import { count, date, dateTime, wholeNumber } from '../time'
import { useAnswer } from '../useAnswer'

/** SCR-reality. spec: REAL-001 to REAL-012 */
export function Reality({ accounts, sync, status, locale, onAdd }: Pick<PageProps, 'accounts' | 'sync' | 'status' | 'locale' | 'onAdd'>) {
  const { t, i18n } = useTranslation()
  const check = useAnswer(() => window.api.getReality(), [accounts, sync])
  if (!check) return null
  const { games, result, worked, ticked } = check
  // spec: REAL-002.S7
  const none = worked && !result ? t(ticked.length === 0 ? 'stat.empty.noneTicked' : 'reality.none') : null
  return (
    <>
      <header ref={stays} className="bar">
        <div className="top">
          <PageName page="reality" />
          {result && (
            // spec: REAL-004
            <p className="hint" title={t('reality.at', { at: dateTime(locale, result.at) })}>
              {t('reality.from', { ...count(locale, result.games), accounts: named(t, i18n.language, locale, check), since: date(locale, result.since) })}
            </p>
          )}
          {result && <Work check={check} locale={locale} />}
        </div>
      </header>
      {games === 0 && !result ? (
        <section className="panel">
          <h2>{t('reality.empty.title')}</h2>
          <p>{t('reality.empty')}</p>
          <button className="primary" type="button" onClick={onAdd}>
            {t('account.add')}
          </button>
        </section>
      ) : result ? (
        <Book key={result.at} result={result} check={check} locale={locale} attempt={pictureAttempt(status, sync)} />
      ) : (
        <section className="rc-before" aria-label={t('reality.title')}>
          <PageSymbol page="reality" />
          <h2>{t('reality.title')}</h2>
          <p>{none ?? t('reality.what')}</p>
          <Work check={check} locale={locale} />
        </section>
      )}
      <p className="said" role="status">
        {said(t, locale, check, none)}
      </p>
    </>
  )
}

/** In quarters, so that it does not talk all the time. */
function said(t: TFunction, locale: string, { working, failed, result }: RealityCheck, none: string | null): string | null {
  if (working) return t('reality.said', { n: 25 * Math.floor((4 * working.done) / working.all) })
  if (failed) return t('reality.failed')
  const time = result && knownOf(result).get('time')
  return time ? t('reality.done', { time: duration({ t, locale, language: '' }, time.sum) }) : none
}

/** The button, how far it is, and what is new since. */
function Work({ check: { games, fresh, worked, working, failed }, locale }: { check: RealityCheck; locale: string }) {
  const { t } = useTranslation()
  return (
    <div className="rc-work">
      {working && (
        <label>
          <progress max={working.all} value={working.done} />
          {t('reality.progress', { n: wholeNumber(locale, working.done), all: wholeNumber(locale, working.all) })}
        </label>
      )}
      {!working && failed && <span className="error">{t('reality.failed')}</span>}
      {!working && fresh > 0 && worked && <span>{t('reality.fresh', count(locale, fresh))}</span>}
      <button
        className={worked && fresh === 0 ? undefined : 'primary'}
        type="button"
        aria-disabled={working !== null || games === 0}
        onClick={() => !working && games > 0 && void window.api.workOutReality()}
      >
        {t(worked ? 'reality.again' : 'reality.start')}
      </button>
    </div>
  )
}

/** So many accounts are named; the others are only counted. */
const NAMED = 3

/** Whose numbers these are. spec: REAL-004.S2 */
function named(t: TFunction, language: string, locale: string, { own, ticked }: RealityCheck): string {
  if (own > 1 && ticked.length === own) return t('reality.accounts.all', { n: wholeNumber(locale, own) })
  if (ticked.length <= NAMED) return new Intl.ListFormat(language).format(ticked)
  return t('reality.accounts.more', { names: ticked.slice(0, NAMED).join(', '), ...count(locale, ticked.length - NAMED) })
}

/** What was opened since the last click, until the app is closed (A-459). spec: REAL-005.S2 */
let read: { at: number; seen: ChapterId[]; shown: ChapterId } = { at: 0, seen: [], shown: 'time' }

const withOne = (seen: ChapterId[], id: ChapterId) => (seen.includes(id) ? seen : [...seen, id])

/** One chapter at a time, with the list of them. spec: REAL-005 */
function Book({ result, check, locale, attempt }: { result: RealityResult; check: RealityCheck; locale: string; attempt: string }) {
  const { t, i18n } = useTranslation()
  const words = { t, locale, language: i18n.language }
  const [{ seen, shown }, setRead] = useState(() => (read.at === result.at ? read : { at: result.at, seen: [], shown: 'time' as const }))
  const ids = chaptersOf(result)
  // Another account may not have this one.
  const id = ids.includes(shown) ? shown : 'time'
  const stage = useRef<HTMLDivElement>(null)
  const chosen = useRef(false)
  useEffect(() => {
    read = { at: result.at, shown: id, seen: withOne(seen, id) }
    if (stage.current) stage.current.scrollTop = 0
    // The button of the first click is gone.
    if (document.activeElement === document.body) stage.current?.querySelector('h2')?.focus({ preventScroll: true })
  }, [id])
  const open = (next: ChapterId) => {
    chosen.current = true
    // Also when the next click comes before the page was drawn.
    setRead((now) => ({ at: result.at, seen: withOne(now.seen, now.shown), shown: next }))
  }
  const at = ids.indexOf(id)
  const next = ids[at + 1]
  return (
    <div className="rc-book">
      <nav aria-label={t('reality.chapters')}>
        <ol>
          {ids.map((each, i) => (
            <li key={each}>
              <button type="button" aria-current={each === id ? 'page' : undefined} data-nr={i + 1} onClick={() => open(each)}>
                <b>{t(`reality.chapter.${each}`)}</b>
                <span className="mono">{each === id || seen.includes(each) ? shortOf(words, each, result) : '?'}</span>
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <div className="rc-stage" ref={stage}>
        <Chapter
          key={id}
          {...{ id, result, locale, attempt }}
          fresh={!seen.includes(id)}
          takesFocus={chosen.current}
          foot={
            <>
              <button type="button" className="rc-next" onClick={() => open(next ?? ids[0]!)}>
                {next ? t(`reality.chapter.${next}`) : t('reality.once')} {next && <span aria-hidden="true">→</span>}
              </button>
              <span>{t('reality.nr', { n: at + 1, all: ids.length })}</span>
              {(at === 0 || !next) && check.more && <GetAll more={check.more} locale={locale} />}
            </>
          }
        />
      </div>
    </div>
  )
}
