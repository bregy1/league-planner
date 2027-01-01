// What steers a page stays at the top while it scrolls: its rows stand one below the other. spec: SET-033, SCOUT-052

/** The rows that stay, and how high each of them is now. One that is hidden has no height. */
const heights = new Map<HTMLElement, number>()
const due = new Set<HTMLElement>()

const pageOf = (row: HTMLElement) => row.closest<HTMLElement>('.page')

function place(page: HTMLElement) {
  const rows = [...heights.keys()]
    .filter((row) => page.contains(row))
    .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
  let top = 0
  for (const row of rows) {
    const height = heights.get(row)!
    // The picture begins behind this one. spec: SET-033.S5
    if (height > 0 && row.classList.contains('over')) page.style.setProperty('--behind', `${height}px`)
    // Some scroll away, as the head of a page that has tabs. One that stayed before would keep its distance.
    if (getComputedStyle(row).position !== 'sticky') {
      row.style.removeProperty('--top')
      continue
    }
    row.style.setProperty('--top', `${top}px`)
    top += height
  }
  page.style.setProperty('--stays', `${top}px`)
}

/** Once for everything that changed together, and before it is painted. */
function placeSoon(page: HTMLElement | null) {
  if (!page) return
  if (due.size === 0)
    queueMicrotask(() => {
      const pages = [...due]
      due.clear()
      pages.forEach(place)
    })
  due.add(page)
}

let sizes: ResizeObserver | undefined
/** Made with the first row, because tests read the pages without a window. */
const observed = () =>
  (sizes ??= new ResizeObserver((entries) => {
    const pages = new Set<HTMLElement>()
    for (const { target, borderBoxSize } of entries) {
      const element = target as HTMLElement
      if (heights.has(element)) heights.set(element, borderBoxSize[0]!.blockSize)
      const page = pageOf(element)
      if (page) pages.add(page)
    }
    pages.forEach(place)
  }))

/** The `ref` of a row that stays. Its place is in `--top`, and where the content begins in `--stays` of the page. */
export function stays(row: HTMLElement | null) {
  if (!row) return
  const page = pageOf(row)
  heights.set(row, 0)
  observed().observe(row)
  // In a low window fewer rows stay. spec: SET-033.S6
  if (page) observed().observe(page)
  return () => {
    heights.delete(row)
    observed().unobserve(row)
    placeSoon(page)
  }
}
