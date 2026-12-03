import type { PipelineStatus } from '../../shared/pipelines'

// A finished run's or job's conclusion, as the status it shows. A timeout or
// a runner that never started failed it as surely as a failing step; one
// waiting on a person's approval, or marked stale, neither passed nor failed.
const CONCLUSION_STATUSES: Partial<Record<string, PipelineStatus>> = {
  success: 'success',
  failure: 'failure',
  timed_out: 'failure',
  startup_failure: 'failure',
  cancelled: 'cancelled',
  skipped: 'skipped',
  neutral: 'neutral',
  stale: 'neutral',
  action_required: 'neutral',
}

/**
 * A GitHub Actions run's or job's status and conclusion, read together as
 * one status.
 *
 * One still going is running, or else pending, as queued or waiting is. A
 * conclusion GitHub adds later reads as neutral.
 */
export const toPipelineStatus = (
  status: string | null,
  conclusion: string | null
): PipelineStatus => {
  if (status === 'in_progress') {
    return 'running'
  }
  if (status !== 'completed') {
    return 'pending'
  }
  return (
    (conclusion === null ? undefined : CONCLUSION_STATUSES[conclusion]) ??
    'neutral'
  )
}
