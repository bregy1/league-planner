import { useSyncExternalStore } from 'react'

/** From here on the details stand beside the board. `comparison.css` has the same width. */
const WIDE = '(min-width: 1340px)'

/** Whether the details stand beside the board, and not above it. The order in the document follows from it. */
export const useWide = () => useSyncExternalStore(watch, () => matchMedia(WIDE).matches)

function watch(changed: () => void) {
  const query = matchMedia(WIDE)
  query.addEventListener('change', changed)
  return () => query.removeEventListener('change', changed)
}
