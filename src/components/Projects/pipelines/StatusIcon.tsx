import { Icon } from '@/components/primitives/Icon'
import { cn } from '@/lib/cn'
import type { UiIconName } from '@/lib/icons'
import type { PipelineStatus } from '~/pipelines'

/** Each status's glyph, the word it reads as, and its color. */
const STATUS_GLYPHS = {
  success: {
    icon: 'circle-check',
    label: 'passed',
    className: 'text-status-success',
  },
  failure: {
    icon: 'circle-x',
    label: 'failed',
    className: 'text-status-failure',
  },
  cancelled: {
    icon: 'circle-stop',
    label: 'cancelled',
    className: 'text-ink-muted',
  },
  skipped: {
    icon: 'circle-slash',
    label: 'skipped',
    className: 'text-ink-muted',
  },
  running: {
    icon: 'loader-circle',
    label: 'running',
    // Spins, unless the visitor asks for less motion.
    className: 'text-status-running motion-safe:animate-spin',
  },
  pending: {
    icon: 'circle-dashed',
    label: 'pending',
    className: 'text-ink-muted',
  },
  neutral: {
    icon: 'circle-minus',
    label: 'neutral',
    className: 'text-ink-muted',
  },
} as const satisfies Record<
  PipelineStatus,
  { icon: UiIconName; label: string; className: string }
>

/** `status` as a word, like "passed" or "failed". */
export const getStatusLabel = (status: PipelineStatus) =>
  STATUS_GLYPHS[status].label

export type StatusIconProps = {
  status: PipelineStatus
  className?: string
}

/** `status` as its glyph, in its color, which screen readers read as a word, like "passed". */
export const StatusIcon = ({ status, className }: StatusIconProps) => {
  const { icon, label, className: glyphClassName } = STATUS_GLYPHS[status]
  return (
    <span
      role="img"
      aria-label={label}
      className={cn('inline-flex shrink-0', className)}
      data-status={status}
      data-testid="pipeline-status">
      <Icon name={icon} className={cn('size-full', glyphClassName)} />
    </span>
  )
}
