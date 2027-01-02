import { useTranslation } from 'react-i18next'
import type { NormalsState } from '../../core/types'
import { timeLeft } from '../teams/progress'
import { wholeNumber } from '../time'
import { useNow } from '../useNow'

/** Every normal, ARAM and Arena game that Riot still has. spec: REAL-012 */
export function GetAll({ more, locale }: { more: NormalsState; locale: string }) {
  const { t } = useTranslation()
  const now = useNow()
  const { state, waiting, hasKey, loaded, expected, listing, doneAt, next } = more
  const loading = state === 'loading'
  // spec: REAL-012.S3
  if (!loading && state !== 'failed' && next === null) return null
  const n = (value: number) => wholeNumber(locale, value)
  const progress = t('sync.progress', { n: n(loaded), all: n(expected) })
  const text = loading
    ? [listing ? t('reality.more.listing') : progress, waiting ? t('profile.normals.first') : doneAt !== null && timeLeft(t, doneAt, now)]
    : !hasKey
      ? [t('reality.more'), t('profile.normals.key')]
      : [state === 'failed' ? t('reality.more.failed') : t('reality.more')]
  return (
    <div className="rc-more">
      {loading && <progress {...(listing ? {} : { value: loaded, max: Math.max(expected, 1) })} aria-label={t('profile.normals')} />}
      <span role={loading ? undefined : 'status'}>{text.filter(Boolean).join(loading ? ', ' : ' ')}</span>
      {(loading || hasKey) && (
        // One button for both, so that the keyboard stays on it.
        <button type="button" onClick={() => void (loading ? window.api.stopNormals() : window.api.loadNormals(undefined, true))}>
          {t(loading ? 'profile.normals.stop' : 'reality.more.load')}
        </button>
      )}
    </div>
  )
}
