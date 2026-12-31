import { useEffect, useState } from 'react'

/** The page says for so long that the report was copied. */
const SAID = 4_000

/** "Copy for an AI", and whether it was just done. spec: SET-017 */
export function useCopied(): [boolean, () => void] {
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => {
      setCopied(false)
      // Whoever has copied it has been told of a crash, so that message goes as well. spec: SET-016.S2
      void window.api.dismissCrash()
    }, SAID)
    return () => clearTimeout(timer)
  }, [copied])
  return [copied, () => void window.api.copyLog().then(() => setCopied(true))]
}
