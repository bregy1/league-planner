// What this app could load, or loads, for those of the team who have no Riot key. spec: TEAM-006
import { useId, useState } from 'react'
import type { TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import type { ForOthersAnswer, ForOthersPage } from '../core/sharing'
import { count, wholeNumber } from './time'

const MINUTE = 60_000
const answer = (what: ForOthersAnswer) => void window.api.answerForOthers(what)

/** "about 25 min", "about 3 h" */
function howLong(t: TFunction, locale: string, ms: number): string {
  const minutes = Math.max(1, Math.round(ms / MINUTE))
  return minutes < 90 ? t('others.minutes', { n: wholeNumber(locale, minutes) }) : t('others.hours', { n: wholeNumber(locale, Math.round(minutes / 60)) })
}

/**
 * The question before a big load, over the bottom of any page. It comes by itself, so it takes no focus and covers little.
 * spec: TEAM-006.S2
 */
export function ForOthersQuestion({ forOthers, locale }: { forOthers: ForOthersPage | undefined; locale: string }) {
  const { t } = useTranslation()
  const id = useId()
  /** Those that are not ticked. Null: the list is closed. */
  const [left, setLeft] = useState<string[] | null>(null)
  const question = forOthers?.question ?? []
  const chosen = question.filter((each) => !left?.includes(each.id))
  const isOpen = question.length > 0
  return (
    <div role="status" className="unsaved forOthers">
      {isOpen && (
        <>
          <p>
            <b>{t('others.question', count(locale, question.length))}</b> {t('others.takes', { time: howLong(t, locale, forOthers!.duration) })}
          </p>
          {left && (
            <fieldset>
              <legend className="unseen">{t('others.choose')}</legend>
              {question.map((each) => (
                <label key={each.id} htmlFor={`${id}-${each.id}`}>
                  <input
                    id={`${id}-${each.id}`}
                    type="checkbox"
                    checked={!left.includes(each.id)}
                    onChange={({ target }) => setLeft(target.checked ? left.filter((one) => one !== each.id) : [...left, each.id])}
                  />
                  <span>{each.name}</span>
                  <small>{howLong(t, locale, each.duration)}</small>
                </label>
              ))}
            </fieldset>
          )}
          <div className="row">
            <button
              type="button"
              className="primary"
              disabled={chosen.length === 0}
              onClick={() => {
                answer({ do: 'load', ids: chosen.map((each) => each.id) })
                setLeft(null)
              }}
            >
              {left ? t('others.load.some', { n: wholeNumber(locale, chosen.length) }) : t('others.load')}
            </button>
            {!left && question.length > 1 && (
              <button type="button" onClick={() => setLeft([])}>
                {t('others.choose')}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                answer({ do: 'later' })
                setLeft(null)
              }}
            >
              {t('others.later')}
            </button>
          </div>
        </>
      )}
    </div>
  )
}

/** Brings the question back. spec: TEAM-006.S2, A-364 */
export function ForOthersLater({ forOthers, locale }: { forOthers: ForOthersPage | undefined; locale: string }) {
  const { t } = useTranslation()
  if (!forOthers || forOthers.later === 0) return null
  return (
    <button type="button" className="small" onClick={() => answer({ do: 'ask' })}>
      {t('others.waiting', { n: wholeNumber(locale, forOthers.later) })}
    </button>
  )
}

/** Stands beside the sign that says what is loaded. spec: TEAM-006.S4 */
export function StopForOthers() {
  const { t } = useTranslation()
  return (
    <button type="button" className="small" aria-label={t('others.stop.what')} onClick={() => answer({ do: 'stop' })}>
      {t('others.stop')}
    </button>
  )
}
