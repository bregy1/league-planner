import { useEffect, type ReactNode, type Ref } from 'react'
import { useTranslation } from 'react-i18next'
import { takeTitle } from './comparison/focus'
import { PageSymbol } from './PageSymbol'
import type { Page } from './Shell'

interface Props {
  page: Page
  /** In the place of the name of the page, such as the player of a profile. */
  name?: string
  /** What is open inside this page, such as the name of a champion. */
  inside?: string
  /** To where this was opened. What stands in a tab has none. spec: SET-034 */
  onBack?(): void
  /** To put the keyboard there. */
  heading?: Ref<HTMLHeadingElement>
  /** A small mark that belongs to what is open, beside it or under it. */
  mark?: ReactNode
}

/** Begins the head of every page: symbol and name as in the sidebar, in the same colour. spec: SET-012, SET-034, STAT-015.S3 */
export function PageName({ page, name: other, inside, onBack, heading, mark }: Props) {
  const { t } = useTranslation()
  const name = other ?? t(`nav.${page}`)
  useEffect(takeTitle, [])
  return (
    <div className="pageName" data-page={page}>
      {onBack && (
        <button className="back" type="button" onClick={onBack}>
          <span aria-hidden="true">← </span>
          {t('nav.back')}
        </button>
      )}
      <PageSymbol page={page} />
      {inside && onBack && (
        <>
          <button className="outer" type="button" onClick={onBack}>
            {name}
          </button>
          <span aria-hidden="true">›</span>
        </>
      )}
      {mark === undefined ? (
        <h1 ref={heading} tabIndex={-1}>
          {inside ?? name}
        </h1>
      ) : (
        // A page that can have a mark keeps this frame also without one, so that the heading keeps the keyboard.
        <span className="named">
          <h1 ref={heading} tabIndex={-1}>
            {inside ?? name}
          </h1>
          {mark}
        </span>
      )}
    </div>
  )
}
