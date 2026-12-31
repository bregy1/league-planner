import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SITES } from '../core/links'
import { Menu } from './Menu'

/** The page says for so long that the links were copied. */
const SAID = 4_000

interface Props {
  accountId: string
  /** What the menu is for. */
  label: string
  /** What else the menu has, below the links. */
  more?: Parameters<typeof Menu>[0]['items']
}

/** The pages of this account at other sites, to open or to copy. The page names the account, never an address. spec: ACC-016 */
export function LinkMenu({ accountId, label, more = [] }: Props) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const timer = setTimeout(() => setCopied(false), SAID)
    return () => clearTimeout(timer)
  }, [copied])
  return (
    <>
      <Menu
        label={label}
        items={[
          ...SITES.map((site) => ({ text: t(`links.${site}`), onClick: () => void window.api.openLink(accountId, site) })),
          { text: t('links.copy'), onClick: () => void window.api.copyLinks(accountId).then(() => setCopied(true)) },
          ...more,
        ]}
      />
      <span className="linksSaid" aria-live="polite">
        {copied && t('links.copied')}
      </span>
    </>
  )
}
