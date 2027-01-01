import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { BackKind, EntryNews, EntryPage } from '../../core/entry'
import { dateTime } from '../time'
import { useAnswer } from '../useAnswer'

/** Who changed a team or a match last. Nothing without sharing. spec: TEAM-007.S1 */
export function useNews(kind: BackKind, id: string, changes: unknown[]) {
  const [times, setTimes] = useState(0)
  const news = useAnswer(() => window.api.getEntryNews(kind, id), [kind, id, times, ...changes])
  const read = () => void window.api.readEntryNews(kind, id).then(() => setTimes((before) => before + 1))
  return { news, read }
}

export function ChangedBy({ news, locale }: { news: EntryNews | null | undefined; locale: string }) {
  const { t } = useTranslation()
  if (!news) return null
  const at = dateTime(locale, news.at)
  return <p className="changedBy">{news.by === null ? t('entries.changed.me', { at }) : t('entries.changed.by', { name: news.by, at })}</p>
}

interface OvertakenProps {
  /** Who was newer. */
  by: string | null | undefined
  /** What it is about. */
  what?: 'this' | 'match' | EntryPage
  onRead(): void
}

/** Says once that somebody else was newer. */
export function Overtaken({ by, what = 'this', onRead }: OvertakenProps) {
  const { t } = useTranslation()
  return (
    <div className="overtaken" role="status">
      {by && (
        <>
          <span>{t(`entries.overtaken.${what}`, { name: by })}</span>
          <button
            type="button"
            onClick={() => {
              // The button goes.
              document.querySelector<HTMLElement>('.page h1')?.focus({ preventScroll: true })
              onRead()
            }}
          >
            {t('entries.overtaken.read')}
          </button>
        </>
      )}
    </div>
  )
}

/** The same for all labels, or all rules. */
export function OvertakenOn({ page, changes }: { page: EntryPage; changes: unknown[] }) {
  const [times, setTimes] = useState(0)
  const by = useAnswer(() => window.api.getOvertaken(page), [page, times, ...changes])
  return <Overtaken by={by} what={page} onRead={() => void window.api.readOvertaken(page).then(() => setTimes((before) => before + 1))} />
}
