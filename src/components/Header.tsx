import { useState } from 'react'
import { TAILWIND_BREAKPOINTS, useIsMobile } from '@bvandrc/react-toolkit'
import { Collapsible } from 'radix-ui'

import { INTRO_LINES } from '@/generated/profile/content/about'
import { cn } from '@/lib/cn'
import { Icon } from './primitives/Icon'
import { SocialLinks } from './SocialLinks'

/** How many of the intro's lines a phone shows before "More about me". */
const PHONE_INTRO_LINES = 2

const INTRO_CLASSES = cn(
  'line-stack flex max-w-prose flex-col text-ink-muted',
  // Evens out a line that wraps, rather than leaving one word on its own.
  'text-balance'
)

type PortraitProps = Pick<React.ComponentProps<'span'>, 'className'>

/** My photo, round, in a dim black and white, so it sits back on the dark page. */
const Portrait = ({ className }: PortraitProps) => (
  <span
    className={cn(
      'overflow-hidden rounded-full',
      // Behind the photo, the accent, which shows faintly through it.
      'bg-accent',
      className
    )}>
    <img
      src={`${import.meta.env.BASE_URL}portrait.webp`}
      alt=""
      width={152}
      height={152}
      className="size-full brightness-80 contrast-115 grayscale opacity-92"
      data-testid="header-portrait"
    />
  </span>
)

type NameProps = Pick<React.ComponentProps<'h1'>, 'className'>

const Name = ({ className }: NameProps) => (
  <h1
    className={cn('text-3xl font-semibold tracking-tight', className)}
    data-testid="header-title">
    Blake Vandercar
  </h1>
)

type LinksProps = Pick<React.ComponentProps<'div'>, 'className'>

/** The social links as icons alone, named by their tooltips, at the text size the row sets. */
const Links = ({ className }: LinksProps) => (
  <div className={cn('flex items-center', className)}>
    <SocialLinks showLabels={false} />
  </div>
)

/**
 * The header below sm: the portrait beside the name, over the intro's first lines.
 *
 * The rest of the intro opens from "More about me", whose row the links share, so the projects
 * start nearer the top of the screen.
 */
const PhoneHeader = () => {
  const [expanded, setExpanded] = useState(false)
  return (
    <header className="flex flex-col items-center gap-3" data-testid="header">
      <div className="flex flex-wrap items-center justify-center gap-3">
        <Portrait className="size-10" />
        <Name />
      </div>
      <Collapsible.Root
        open={expanded}
        onOpenChange={setExpanded}
        className={cn('group/intro items-center text-sm', INTRO_CLASSES)}
        data-testid="header-tagline">
        {INTRO_LINES.slice(0, PHONE_INTRO_LINES).map((line) => (
          <p key={line}>{line}</p>
        ))}
        {/* Collapses by its grid row, which, unlike the height Radix measures,
            animates both ways without unmounting the lines. It's this wrapper
            that animates, since Radix zeroes a force-mounted Content's own
            transition. */}
        <div
          className={cn(
            'grid w-full transition-[grid-template-rows,visibility] duration-300 ease-out',
            'grid-rows-[1fr]',
            // Collapsed, and with it out of screen readers and the tab order.
            'group-data-[state=closed]/intro:invisible group-data-[state=closed]/intro:grid-rows-[0fr]'
          )}
          data-testid="header-intro-more">
          {/* Kept in the page while collapsed, for search engines, which read it
              at a phone's width. */}
          <Collapsible.Content
            forceMount
            className="line-stack flex min-h-0 flex-col overflow-hidden">
            {INTRO_LINES.slice(PHONE_INTRO_LINES).map((line) => (
              <p key={line}>{line}</p>
            ))}
          </Collapsible.Content>
        </div>
        <div className="flex items-center justify-center gap-6">
          <Links className="gap-x-5 text-xl" />
          <span className="h-5 w-px bg-border" />
          <Collapsible.Trigger
            className={cn(
              'group inline-flex items-center gap-1 text-accent hover:text-accent-hover',
              // A hand, like a link's, which Tailwind leaves off buttons.
              'cursor-pointer'
            )}
            data-testid="header-intro-toggle">
            {expanded ? 'Less' : 'More about me'}
            <Icon
              name="chevron-down"
              className="size-4 transition-transform duration-200 group-data-[state=open]:rotate-180"
            />
          </Collapsible.Trigger>
        </div>
      </Collapsible.Root>
    </header>
  )
}

/**
 * The header from sm: the portrait, with the links below it, to the left of the name and intro.
 *
 * Side by side, neither column adds height above the projects.
 */
const DesktopHeader = () => (
  <header
    className={cn(
      'grid grid-cols-[auto_auto] items-center justify-center gap-x-6 gap-y-3',
      // The portrait's rows fit it, level with the name's top, and the links
      // take the rest of the intro's height, centered in it.
      "grid-rows-[auto_auto_1fr] [grid-template-areas:'photo_name'_'photo_intro'_'links_intro']",
      // The name and intro line up on the portrait's side, as a profile's do.
      'justify-items-start text-left'
    )}
    data-testid="header">
    <Portrait
      className={cn(
        'size-38 [grid-area:photo]',
        // Level with the name's capitals, which its box starts at where the
        // browser can trim it; elsewhere, about as far down its line.
        'mt-2 supports-[text-box:trim-both_cap_alphabetic]:mt-0'
      )}
    />
    <Name
      className={cn(
        '[grid-area:name]',
        // Its box runs from its capitals' tops to its baseline, whatever the
        // font, so the portrait beside it lines up with them, and the intro
        // starts just the row's gap below its letters.
        '[text-box:trim-both_cap_alphabetic]'
      )}
    />
    <div
      className={cn('[grid-area:intro]', INTRO_CLASSES)}
      data-testid="header-tagline">
      {INTRO_LINES.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
    <Links className="justify-self-center gap-x-6 text-2xl [grid-area:links]" />
  </header>
)

/** My name, photo, intro, and social links, laid out for a phone or, from sm, a wider screen. */
export const Header = () =>
  useIsMobile(TAILWIND_BREAKPOINTS.SM) ? <PhoneHeader /> : <DesktopHeader />
