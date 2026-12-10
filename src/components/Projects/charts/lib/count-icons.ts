import { keyBy, mapValues } from 'es-toolkit'

import { COUNT_KINDS, type CountKey } from '@/generated/profile/content/counts'
import type { GlyphName } from '@/lib/icons'

/** The glyph each count is shown with, by its key, the same as the profile badge's. */
export const COUNT_ICONS = mapValues(
  keyBy(COUNT_KINDS, ({ key }) => key),
  ({ icon }) => icon
) satisfies Record<CountKey, GlyphName>
