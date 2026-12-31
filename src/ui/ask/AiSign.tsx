import { useTranslation } from 'react-i18next'

/** Two stars and "AI": stands at everything an AI wrote. `whole`: with the sentence. spec: ASK-006.S4 */
export function AiSign({ whole = false }: { whole?: boolean }) {
  const { t } = useTranslation()
  return (
    <span className="ask-tag ai" title={t('ask.byAi')}>
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path d="M8 3.5 9.7 8.3 14.5 10 9.7 11.7 8 16.5 6.3 11.7 1.5 10 6.3 8.3zM15.5 1.5l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6L12 5l2.6-.9z" />
      </svg>
      <span aria-hidden={!whole}>{t(whole ? 'ask.byAi' : 'ask.tag.ai')}</span>
      {!whole && <span className="said">{t('ask.byAi')}</span>}
    </span>
  )
}
