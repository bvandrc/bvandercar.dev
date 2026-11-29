import { BEYOND_CODE } from '@/generated/profile/content/about'
import { SECTIONS } from '@/generated/profile/content/sections'
import { List } from './primitives/List'
import { Section } from './Section'

export const BeyondCode = () => (
  <Section
    glyph={SECTIONS.BEYOND_CODE.glyph}
    title={SECTIONS.BEYOND_CODE.title}
    data-testid="beyond-code">
    <p className="font-semibold text-ink-muted">{BEYOND_CODE.intro}</p>
    <List className="line-stack flex flex-col text-ink-muted">
      {BEYOND_CODE.lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </List>
  </Section>
)
