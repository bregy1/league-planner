import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { comparisonsOf, durationParts, isDuration, sentenceOf, type RealityCheck, type RealityNumber } from '../../core/reality'
import type { PageProps } from '../PageBar'
import { PageName } from '../PageName'
import { PageSymbol } from '../PageSymbol'
import { stays } from '../stays'
import { count, date, dateTime, wholeNumber } from '../time'
import { useAnswer } from '../useAnswer'

/** SCR-reality. spec: REAL-001 to REAL-004 */
export function Reality({ accounts, sync, locale, onAdd }: Pick<PageProps, 'accounts' | 'sync' | 'locale' | 'onAdd'>) {
  const { t } = useTranslation()
  const check = useAnswer(() => window.api.getReality(), [accounts, sync])
  if (!check) return null
  const { games, result } = check
  return (
    <div className="reality">
      <header ref={stays} className="bar">
        <div className="top">
          <PageName page="reality" />
          {result && (
            <p className="hint">
              {t('reality.from', { ...count(locale, result.games), at: dateTime(locale, result.at), since: date(locale, result.since) })}
            </p>
          )}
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
      ) : (
        <>
          <Life check={check} locale={locale} />
          {result && <Others numbers={result.numbers.slice(1)} at={result.at} games={result.games} locale={locale} />}
        </>
      )}
    </div>
  )
}

/** The time in the game, or before the first click what the page does; then the button. */
function Life({ check, locale }: { check: RealityCheck; locale: string }) {
  const { t, i18n } = useTranslation()
  const { games, fresh, worked, ticked, result, working, failed } = check
  // It is known in every game, so it is always there and the first one.
  const time = result?.numbers[0]
  // spec: REAL-002.S7
  const none = worked && !result ? t(ticked.length === 0 ? 'stat.empty.noneTicked' : 'reality.none') : null
  return (
    <section className="life" aria-label={t(time ? 'reality.time' : 'reality.title')}>
      <PageSymbol page="reality" />
      {time ? (
        <>
          <h2>{t('reality.time')}</h2>
          <p className="total">{show(t, locale, time, time.sum)}</p>
          <p className="joke">{joke(t, locale, time, result!.at)}</p>
          <p className="hint">{t('reality.only', { accounts: named(t, i18n.language, locale, check) })}</p>
          <p className="hint">{t('reality.longest', { n: show(t, locale, time, time.most!) })}</p>
        </>
      ) : (
        <>
          <h2 className="question">{t('reality.title')}</h2>
          <p className="what">{none ?? t('reality.what')}</p>
        </>
      )}
      {/* One button for all states, so that the keyboard stays on it. */}
      <div className="work">
        <button
          className={worked && fresh === 0 ? undefined : 'primary'}
          type="button"
          aria-disabled={working !== null || games === 0}
          onClick={() => !working && games > 0 && void window.api.workOutReality()}
        >
          {t(worked ? 'reality.again' : 'reality.start')}
        </button>
        {working && (
          <label>
            <progress max={working.all} value={working.done} />
            {t('reality.progress', { n: wholeNumber(locale, working.done), all: wholeNumber(locale, working.all) })}
          </label>
        )}
        {!working && failed && <span className="error">{t('reality.failed')}</span>}
        {!working && fresh > 0 && <span>{t('reality.fresh', count(locale, fresh))}</span>}
      </div>
      {/* In quarters, so that it does not talk all the time. */}
      <p className="said" role="status">
        {working
          ? t('reality.said', { n: 25 * Math.floor((4 * working.done) / working.all) })
          : failed
            ? t('reality.failed')
            : time
              ? t('reality.done', { time: show(t, locale, time, time.sum) })
              : none}
      </p>
    </section>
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

interface OthersProps {
  numbers: RealityNumber[]
  at: number
  games: number
  locale: string
}

/** No table: the numbers are of different kinds, so sorting them would mean nothing. */
function Others({ numbers, at, games, locale }: OthersProps) {
  const { t } = useTranslation()
  return (
    <section className="panel flush" aria-label={t('reality.list')}>
      <header>
        <h2>{t('reality.list')}</h2>
      </header>
      <dl>
        {numbers.map((number) => (
          <div key={number.name}>
            <dt>{t(`reality.${number.name}`)}</dt>
            <dd className="sum">{show(t, locale, number, number.sum)}</dd>
            <dd className="most">
              {number.most !== null && <span>{t('reality.most', { n: show(t, locale, number, number.most) })}</span>}
              {number.games < games && (
                <span>{t('stat.part', { n: wholeNumber(locale, number.games), ...count(locale, games, 'all') })}</span>
              )}
            </dd>
            <dd className="joke">{joke(t, locale, number, at)}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

/** spec: REAL-002.S5 */
function show(t: TFunction, locale: string, { name }: RealityNumber, value: number): string {
  if (!isDuration(name)) return wholeNumber(locale, value)
  const parts = durationParts(value).map(([unit, amount]) => t(`reality.${unit}`, count(locale, amount)))
  return parts.join(' ') || t('reality.minutes.none')
}

/** spec: REAL-003 */
function joke(t: TFunction, locale: string, number: RealityNumber, at: number): string {
  const compared: Record<string, string> = {}
  for (const [gap, value] of Object.entries(comparisonsOf(number.name, number.sum))) compared[gap] = wholeNumber(locale, value)
  return t(sentenceOf(number, at), compared)
}
