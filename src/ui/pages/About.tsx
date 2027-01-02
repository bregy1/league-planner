import { useTranslation } from 'react-i18next'
import { PageName } from '../PageName'
import { PageSymbol } from '../PageSymbol'
import type { Page } from '../Shell'
import { stays } from '../stays'

/** What the app offers, by area: one line each, with the pages it is about. spec: SET-031.S1 */
export const POINTS: Record<'solo' | 'team', { id: string; pages: Page[] }[]> = {
  solo: [
    { id: 'accounts', pages: ['overview'] },
    { id: 'guests', pages: ['guests'] },
    { id: 'statistics', pages: ['strengths'] },
    { id: 'counters', pages: ['counter', 'blind'] },
    { id: 'pool', pages: ['pool'] },
    { id: 'live', pages: ['live'] },
    { id: 'modes', pages: ['modes'] },
    { id: 'hours', pages: ['reality'] },
  ],
  team: [
    { id: 'faceoff', pages: ['facts'] },
    { id: 'draft', pages: ['matches'] },
    { id: 'scouting', pages: ['teams'] },
    { id: 'synergies', pages: ['synergies'] },
    { id: 'history', pages: ['matches'] },
  ],
}

interface Props {
  /** Without it the points lead nowhere yet, as on the first start. spec: SET-031.S5 */
  onOpen?(page: Page): void
  onBack?(): void
}

/** SCR-about. Nothing on it needs an account, a team or the internet. spec: SET-031 */
export function About({ onOpen, onBack }: Props) {
  const { t } = useTranslation()
  const name = (page: Page) => (
    <>
      <PageSymbol page={page} />
      {t(`nav.${page}`)}
    </>
  )
  return (
    <>
      <header ref={stays} className="bar">
        <div className="top">
          {onBack && (
            <button type="button" className="aside-back" autoFocus onClick={onBack}>
              <span aria-hidden="true">← </span>
              {t('nav.back')}
            </button>
          )}
          <PageName page="about" />
        </div>
      </header>
      <div className="aboutApp">
        <p className="intro">{t('about.intro')}</p>
        <div className="offers">
          {(['solo', 'team'] as const).map((area) => (
            <section key={area} className="panel flush" data-of={area} aria-label={t(`nav.${area}`)}>
              <header>
                <h2>{t(`nav.${area}`)}</h2>
              </header>
              <ul>
                {POINTS[area].map(({ id, pages }) => (
                  // A click anywhere in the line opens the first of its pages; the names open their own.
                  <li key={id} data-point={id} data-opens={onOpen && true} onClick={onOpen && (() => onOpen(pages[0]!))}>
                    <span className="pages">
                      {pages.map((page) =>
                        onOpen ? (
                          <button
                            key={page}
                            type="button"
                            data-page={page}
                            onClick={(event) => {
                              event.stopPropagation()
                              onOpen(page)
                            }}
                          >
                            {name(page)}
                          </button>
                        ) : (
                          <span key={page} data-page={page}>
                            {name(page)}
                          </span>
                        ),
                      )}
                    </span>
                    <span>{t(`about.point.${id}`)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        {/* spec: SET-031.S6 */}
        <p className="notice">
          {t('about.sources')} {t('settings.notice.text')}
        </p>
      </div>
    </>
  )
}
