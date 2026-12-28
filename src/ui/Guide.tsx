import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Role } from '../core/match'
import type { Champion } from '../core/types'

/** The button says for so long that the address was copied. */
const SAID = 4_000

/** To the guide for an own champion. The app only knows its address and loads nothing from there. spec: CNTR-014 */
export function Guide({ champion: { id, name }, role }: { champion: Champion; role: Role }) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), SAID)
    return () => clearTimeout(timer)
  }, [copied])
  return (
    <p className="hint guide">
      {t('counter.guide', { name })}{' '}
      <button className="link" type="button" title={t('counter.public.open')} onClick={() => void window.api.openGuide(id, role)}>
        {t('counter.guide.open')}
      </button>
      {' · '}
      <button className="link" type="button" title={t('counter.guide.copy.meaning')} onClick={() => void window.api.copyGuide(id, role).then(() => setCopied(true))}>
        {t(copied ? 'counter.guide.copied' : 'counter.guide.copy')}
      </button>
      <span className="said" role="status">
        {copied && t('counter.guide.copied')}
      </span>
    </p>
  )
}
