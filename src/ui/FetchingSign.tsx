import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Fetching } from '../core/types'
import { StopForOthers } from './ForOthers'
import { sharingProgress } from './Sharing'
import { wholeNumber } from './time'

/** A load that is over sooner is not mentioned, so that the sign does not blink. spec: SET-028.S5 */
const APPEARS_AFTER = 700
/** And it stays so long, so that one load after the other is one sign. */
const STAYS_FOR = 1_000

/** The value once it has been there for a moment, and for a moment after it is gone. spec: SET-028.S5 */
export function useSteady<T>(value: T | null): T | null {
  const [isShown, setIsShown] = useState(false)
  const [last, setLast] = useState(value)
  if (value !== null && value !== last) setLast(value)
  const isThere = value !== null
  useEffect(() => {
    if (isThere === isShown) return
    const timer = setTimeout(() => setIsShown(isThere), isThere ? APPEARS_AFTER : STAYS_FOR)
    return () => clearTimeout(timer)
  }, [isThere, isShown])
  return isShown ? (value ?? last) : null
}

/**
 * One small sign in the status bar for what is being fetched. It does not move, and it is no live region: a screen reader
 * reads it where it stands and is not interrupted. spec: SET-028
 */
export function FetchingSign({ shown, locale }: { shown: Fetching; locale: string }) {
  const { t } = useTranslation()
  let text: string
  let more: string | undefined
  if (shown.kind === 'own') text = t('status.fetching.own')
  else if (shown.kind === 'team' || shown.kind === 'others' || shown.kind === 'guest') {
    // spec: TEAM-006.S4
    if (shown.kind === 'others') text = t('status.fetching.others')
    else if (shown.kind === 'guest') text = t('status.fetching.guest', { name: shown.name })
    else text = shown.name ? t('status.fetching.team', { name: shown.name }) : t('status.fetching.ownTeam')
    const { progress } = shown
    // Before the lists of matches are there, nothing is open.
    if (progress) {
      more = progress.open === 0
        ? t('sync.checking')
        : t('sync.progress', { n: wholeNumber(locale, progress.stored), all: wholeNumber(locale, progress.stored + progress.open) })
    }
  } else if (shown.kind === 'shared') {
    // spec: TEAM-011.S2
    text = t('status.fetching.shared')
    if (shown.progress) more = sharingProgress(t, shown.progress, locale)
  } else {
    text = t('status.fetching.public')
    more = shown.sources.map((source) => t(`source.${source}`)).join(', ')
  }
  return (
    <span className="fetching" title={more}>
      <span aria-hidden="true">↓ </span>
      <span className="what">{text}</span>
      {more && <span className="unseen"> ({more})</span>}
      {shown.kind === 'others' && <StopForOthers />}
    </span>
  )
}
