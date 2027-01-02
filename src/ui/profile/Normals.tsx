import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import type { NormalsState } from '../../core/types'
import { createKept } from '../kept'
import { timeLeft } from '../teams/progress'
import { wholeNumber } from '../time'
import { useNow } from '../useNow'

/** For every profile. spec: STAT-034.S5 */
export const showNormals = createKept(false)
const SWITCH = 'show-normals'

/** Lists normal, ARAM and Arena games as well. spec: STAT-034 */
export function NormalsSwitch() {
  const { t } = useTranslation()
  return (
    <label className="tick showNormals">
      <input type="checkbox" data-switch={SWITCH} checked={showNormals.use()} onChange={({ target }) => showNormals.choose(target.checked)} />
      {t('profile.normals')}
    </label>
  )
}

interface Props {
  normals: NormalsState
  onLoad(): void
  onStop(): void
  /** Offers all that Riot still has as well. spec: MODE-006.S3 */
  onAll?(): void
  locale: string
}

/** That they do not count, how many are there, and what can be loaded. spec: STAT-034.S2, ACC-017 */
export function Normals({ normals, onLoad, onStop, onAll, locale }: Props) {
  const { t } = useTranslation()
  const now = useNow()
  const { state, waiting, hasKey, loaded, expected, doneAt, listing, next } = normals
  const loading = state === 'loading'
  const n = (value: number) => wholeNumber(locale, value)
  /** The button that was pressed may be gone when everything is there. */
  const pressed = useRef(false)
  const line = useRef<HTMLDivElement>(null)
  const button = loading
    ? { text: t('profile.normals.stop'), act: onStop }
    : !hasKey
      ? null
      : state === 'failed'
        ? { text: t('data.tryAgain'), act: onLoad }
        : next && { text: state === 'offer' ? t('profile.normals.load') : t('profile.normals.more', { n: n(next.games) }), act: onLoad }
  const gone = !button
  useEffect(() => {
    if (!gone || !pressed.current) return
    pressed.current = false
    if (document.activeElement !== document.body) return
    const nearest = line.current?.closest('section')?.querySelector<HTMLElement>(`[data-switch="${SWITCH}"]`) ?? line.current
    nearest?.focus({ preventScroll: true })
  }, [gone])
  const progress = loading && listing ? t('reality.more.listing') : t('sync.progress', { n: n(loaded), all: n(expected) })
  const parts =
    state === 'offer'
      ? [hasKey && next && t('profile.normals.offer', { n: n(next.games), minutes: Math.max(1, Math.round(next.ms / 60_000)) })]
      : loading
        ? [progress, waiting ? t('profile.normals.first') : doneAt !== null && timeLeft(t, doneAt, now)]
        : state === 'failed'
          ? [progress, hasKey && t('profile.normals.failed')]
          : [loaded === 0 ? t('profile.normals.none') : t('profile.normals.loaded', { n: n(loaded) })]
  // spec: ACC-017.S6
  const needsKey = !hasKey && (state !== 'done' || next !== null)
  const press = (act: () => void) => () => {
    pressed.current = true
    act()
  }
  return (
    <div className="normals" ref={line} tabIndex={-1}>
      <span>{t('profile.normals.not')}</span>
      {loading && <progress {...(listing ? {} : { value: loaded, max: Math.max(expected, 1) })} aria-label={t('profile.normals')} />}
      <span role={loading ? undefined : 'status'}>
        {parts.filter(Boolean).join(', ')}
      </span>
      {needsKey && <span role="status">{t('profile.normals.key')}</span>}
      {button && (
        <button type="button" className="secondary" onClick={press(button.act)}>
          {button.text}
        </button>
      )}
      {onAll && hasKey && !loading && next && (
        <button type="button" className="secondary" onClick={press(onAll)}>
          {t('reality.more.load')}
        </button>
      )}
    </div>
  )
}
