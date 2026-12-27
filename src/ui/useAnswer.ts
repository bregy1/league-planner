import { useEffect, useRef, useState } from 'react'

/** What the app core answers, asked again whenever `changes` change. The old answer stays until the new one is there. */
export function useAnswer<T>(ask: () => Promise<T>, changes: unknown[]): T | undefined {
  const [answer, setAnswer] = useState<T>()
  const latest = useRef(0)
  useEffect(() => {
    const request = ++latest.current
    void ask().then((next) => {
      if (request === latest.current) setAnswer(next)
    })
  }, changes)
  return answer
}
