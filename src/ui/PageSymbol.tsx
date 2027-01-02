import type { ReactNode } from 'react'
import type { Page } from './Shell'

/** Lines on a ground of 20 × 20. What is filled stands out. */
const DRAWN: Record<Page, ReactNode> = {
  // Two that overlap.
  synergies: (
    <>
      <circle cx="7.5" cy="10" r="5" />
      <circle cx="12.5" cy="10" r="5" />
    </>
  ),
  // A gauge.
  overview: (
    <>
      <path d="M3 15a7.5 7.5 0 1 1 14 0" />
      <path d="M10 13l3.2-4.4" />
      <circle cx="10" cy="13.4" r="1.5" fill="currentColor" />
    </>
  ),
  // Somebody, looked up.
  guests: (
    <>
      <circle cx="8" cy="6.6" r="3" />
      <path d="M2.5 16.4c0-3.4 2.3-5.2 5.4-5.2" />
      <circle cx="13" cy="13" r="3.1" />
      <path d="M15.3 15.3l2.4 2.4" />
    </>
  ),
  // Bars.
  strengths: <path d="M4 16.5v-5M8 16.5V7M12 16.5v-7M16 16.5v-13" strokeWidth="2.4" />,
  // A few of many.
  pool: (
    <>
      <rect x="3" y="3" width="6" height="6" rx="1" fill="currentColor" />
      <rect x="11.5" y="3" width="5.5" height="6" rx="1" />
      <rect x="3" y="11.5" width="6" height="5.5" rx="1" />
      <rect x="11.5" y="11.5" width="5.5" height="5.5" rx="1" fill="currentColor" />
    </>
  ),
  // Two swords.
  counter: <path d="M3.5 3.5l10 10M16.5 3.5l-10 10M10.8 15.8l5-5M4.2 10.8l5 5M14 14l2.8 2.8M6 14l-2.8 2.8" />,
  // A closed eye: picked without seeing.
  blind: <path d="M2.5 8c2 3 4.6 4.3 7.5 4.3s5.5-1.3 7.5-4.3M4.7 11 3 13.3M8 12.3l-.7 2.9M12 12.3l.7 2.9M15.3 11l1.7 2.3" />,
  // Something that sends.
  live: (
    <>
      <circle cx="10" cy="10" r="1.7" fill="currentColor" />
      <path d="M6.7 13.3a4.7 4.7 0 0 1 0-6.6M13.3 6.7a4.7 4.7 0 0 1 0 6.6M4.3 15.7a8.1 8.1 0 0 1 0-11.4M15.7 4.3a8.1 8.1 0 0 1 0 11.4" />
    </>
  ),
  // A die: the modes beside the serious one.
  modes: (
    <>
      <rect x="3" y="3" width="14" height="14" rx="3" />
      <path d="M7 7h.01M13 7h.01M10 10h.01M7 13h.01M13 13h.01" strokeWidth="2.4" strokeLinecap="round" />
    </>
  ),
  // An hourglass, most of it through.
  reality: (
    <>
      <path d="M4.5 2.5h11M4.5 17.5h11M6 2.5c0 4 1.5 5.5 4 7.5 2.5-2 4-3.5 4-7.5M6 17.5c0-4 1.5-5.5 4-7.5 2.5 2 4 3.5 4 7.5" />
      <path d="M7.2 16.5c.3-2 1.4-3 2.8-4.2 1.4 1.2 2.5 2.2 2.8 4.2z" fill="currentColor" stroke="none" />
    </>
  ),
  // Two people.
  teams: (
    <>
      <circle cx="7.5" cy="6.5" r="3" fill="currentColor" />
      <path d="M2 16.5c0-3.4 2.3-5.2 5.5-5.2s5.5 1.8 5.5 5.2" />
      <path d="M13 3.8a3 3 0 0 1 0 5.4M15 11.9c1.9.8 3 2.4 3 4.6" />
    </>
  ),
  // Two sides against each other, one filled and one not, and the line between them.
  facts: (
    <>
      <path d="M2 5l5.5 5L2 15z" fill="currentColor" />
      <path d="M18 5l-5.5 5 5.5 5z" />
      <path d="M10 2.5v15" />
    </>
  ),
  // A cup.
  matches: (
    <>
      <path d="M6 3h8v5a4 4 0 0 1-8 0z" fill="currentColor" />
      <path d="M6 4.5H3c0 3 1 4.8 3.4 5M14 4.5h3c0 3-1 4.8-3.4 5M10 12v4M6.5 17h7" />
    </>
  ),
  // A tag.
  labels: (
    <>
      <path d="M2.5 3.5v6l7.8 7.8a1 1 0 0 0 1.4 0l5.6-5.6a1 1 0 0 0 0-1.4L9.5 2.5h-6a1 1 0 0 0-1 1z" />
      <circle cx="6.5" cy="6.5" r="1.5" fill="currentColor" />
    </>
  ),
  // Two stars, as at everything an AI wrote.
  ai: <path d="M8 3.5 9.7 8.3 14.5 10 9.7 11.7 8 16.5 6.3 11.7 1.5 10 6.3 8.3zM15.5 1.5l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6L12 5l2.6-.9z" fill="currentColor" stroke="none" />,
  // An open book.
  docs: <path d="M10 5.2C8.5 3.9 6 3.4 2.5 3.8v11.4c3.5-.4 6 0 7.5 1.4 1.5-1.4 4-1.8 7.5-1.4V3.8c-3.5-.4-6 .1-7.5 1.4zM10 5.2v11.4" />,
  // An "i" in a circle.
  about: (
    <>
      <circle cx="10" cy="10" r="7.5" />
      <path d="M10 9.5V14" strokeWidth="2.2" />
      <circle cx="10" cy="6.3" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
  // Three sliders.
  settings: (
    <>
      <path d="M3 5h14M3 10h14M3 15h14" />
      <circle cx="13" cy="5" r="2" fill="currentColor" />
      <circle cx="6.5" cy="10" r="2" fill="currentColor" />
      <circle cx="11.5" cy="15" r="2" fill="currentColor" />
    </>
  ),
}

/** The same in the sidebar and at the top of the page. The name stands next to it, so screen readers skip it. spec: SET-012 */
export function PageSymbol({ page }: { page: Page }) {
  return (
    <svg className="symbol" viewBox="0 0 20 20" aria-hidden="true">
      {DRAWN[page]}
    </svg>
  )
}
