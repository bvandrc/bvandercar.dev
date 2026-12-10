import { buildMailtoHref } from '@bvandrc/react-toolkit'

import { cn } from '@/lib/cn'
import type { UiIconName } from '@/lib/icons'
import { GITHUB_PROFILE_URL } from '~/github'
import { Icon, type IconProps } from './primitives/Icon'
import { Link, type LinkProps } from './primitives/Link'
import { Tooltip, type TooltipProps } from './primitives/Tooltip'

/** My email, with a subject that says the sender found it here. */
const EMAIL_HREF = buildMailtoHref({
  // blake@bvandercar.dev, decoded at runtime so scrapers don't find it whole in the bundle. A
  // minifier would fold a plain join of its parts back into the address.
  to: atob('Ymxha2VAYnZhbmRlcmNhci5kZXY='),
  subject: 'From bvandercar.dev',
})

type SocialLinkProps = Pick<LinkProps, 'href' | 'tone' | 'newTab'> & {
  /**
   * Whether its label shows beside its logo.
   *
   * @default true
   */
  showLabels?: boolean
  /** The tooltip, naming where the link goes. */
  tooltip: TooltipProps['content']
  /** The site's logo, shown before the text at its size, in the link's own color. */
  icon: UiIconName
  /** Adjusts the logo's drawing, as for one that would otherwise look off beside the others. */
  iconClassName?: IconProps['className']
  /** The link's text, or, not shown, its accessible name alone */
  label: string
}

/** A link to one of my profiles, or my email, with its logo. */
const SocialLink = ({
  tooltip,
  icon,
  iconClassName,
  showLabels = true,
  label,
  ...linkProps
}: SocialLinkProps) => (
  <Tooltip content={tooltip}>
    <Link
      {...linkProps}
      // Hidden, the label still names the link to a screen reader.
      aria-label={showLabels ? undefined : label}
      className="inline-flex items-center gap-2">
      <Icon name={icon} className={iconClassName} />
      {showLabels && <span>{label}</span>}
    </Link>
  </Tooltip>
)

type SocialLinksProps = Pick<SocialLinkProps, 'tone' | 'showLabels'>

/**
 * Links to my GitHub and LinkedIn profiles and my email, laid out by the row they're placed in.
 *
 * `showLabels: false` shows their icons alone, at the size of the text around
 * them, their labels naming them to screen readers only.
 */
export const SocialLinks = ({ tone, showLabels }: SocialLinksProps) => (
  <>
    <SocialLink
      href={GITHUB_PROFILE_URL}
      tone={tone}
      showLabels={showLabels}
      newTab
      tooltip="GitHub Profile"
      icon="simple-icons:github"
      label="GitHub"
    />
    <SocialLink
      href="https://www.linkedin.com/in/blake-vandercar"
      tone={tone}
      showLabels={showLabels}
      newTab
      tooltip="LinkedIn Profile"
      icon="simple-icons:linkedin"
      label="LinkedIn"
    />
    <SocialLink
      href={EMAIL_HREF}
      tone={tone}
      showLabels={showLabels}
      tooltip="Email Me"
      icon="mail"
      iconClassName={cn(
        // A size up, where Lucide draws it 20×16 in its square and the logos
        // beside it fill theirs; scaling keeps its layout box, so the row's
        // spacing doesn't move.
        'scale-120',
        // Lines 2.5 of its 24 units once scaled, as bold as the logos' marks.
        '[&_g]:[stroke-width:2.08]'
      )}
      label="Email"
    />
  </>
)
