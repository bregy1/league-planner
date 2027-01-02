import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Stay } from '../../core/guest'

/** Stays, or goes by itself. spec: LOOK-004.S1 */
export function Keep({ guest: { id, name, stay } }: { guest: { id: string; name: string; stay: Stay } }) {
  const { t } = useTranslation()
  /** The tick follows the click at once, and the day as soon as it is stored. */
  const [kept, setKept] = useState(stay.kept)
  useEffect(() => setKept(stay.kept), [stay])
  return (
    <label className="gu-keep" title={t('guests.keep.meaning')}>
      <input
        type="checkbox"
        checked={kept}
        aria-label={t('guests.keep.of', { name })}
        onChange={({ target }) => {
          setKept(target.checked)
          window.api.keepGuest(id, target.checked).catch(() => setKept(stay.kept))
        }}
      />
      {t('guests.keep')}
    </label>
  )
}
