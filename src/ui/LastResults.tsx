import { useTranslation } from 'react-i18next'

/** The newest on the right: up is a win, down is a loss. spec: POOL-007 */
export function LastResults({ results }: { results: boolean[] }) {
  const { t } = useTranslation()
  const text = t('stat.last.results', { wins: results.filter(Boolean).length, count: results.length })
  return (
    <span className="ticks" role="img" aria-label={text} title={text}>
      {results.map((win, index) => (
        <i key={index} className={win ? 'win' : 'loss'} />
      ))}
    </span>
  )
}
