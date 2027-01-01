import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { PageName } from '../PageName'
import { stays } from '../stays'
import type { Page } from '../Shell'
import { TutorialText } from './Tutorial'

/**
 * The tutorial "Riot key" in the place of a page with a field for the key, which stays behind it with what was typed.
 * `page`: the one with the field; without it the first start, which has no pages yet. spec: SET-032.S6
 */
export function WhyKey({ page, onBack }: { page?: Page; onBack(): void }) {
  const { t } = useTranslation()
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current!.focus({ preventScroll: true }), [])
  return (
    <>
      <header ref={stays} className="bar">
        <div className="top">
          <PageName page={page ?? 'docs'} inside={t('docs.why')} onBack={onBack} heading={heading} />
        </div>
      </header>
      <TutorialText id="key" />
    </>
  )
}
