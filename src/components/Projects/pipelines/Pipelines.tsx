import { Link } from '@/components/primitives/Link'
import { Popover } from '@/components/primitives/Popover'
import type { Project } from '@/generated/profile/content/projects'
import { cn } from '@/lib/cn'
import { getRepoUrl } from '~/github'
import { useRepoPipelines } from './hooks/useRepoPipelines'
import { combineStatuses } from './lib/pipeline-tree'
import { PipelineGraph } from './PipelineGraph'
import { getStatusLabel, StatusIcon } from './StatusIcon'

// When the pipelines were read from GitHub, in the visitor's own time.
const FETCHED_AT_FORMAT = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

// How many of a commit's characters name it, as GitHub shortens them.
const SHORT_SHA_LENGTH = 7

export type PipelinesProps = Pick<Project, 'repo' | 'privateRepo'> & {
  /** The `id` of the project's name, which describes the toggle */
  nameId: string
}

/**
 * "CI", after the status its repo's latest pipelines sum up to, opening them
 * drawn as a graph: each workflow's jobs by stage, and the workflows each
 * run triggered.
 *
 * Renders nothing until they load, or where the repo has none.
 */
export const Pipelines = ({ repo, privateRepo, nameId }: PipelinesProps) => {
  const repoPipelines = useRepoPipelines(repo)
  const status = combineStatuses(
    repoPipelines?.pipelines.map((pipeline) => pipeline.status) ?? []
  )
  if (!repoPipelines?.sha || !status) {
    return null
  }
  const { branch, sha, pipelines, fetchedAt } = repoPipelines
  const shortSha = sha.slice(0, SHORT_SHA_LENGTH)
  const label = `CI ${getStatusLabel(status)} on ${branch}`
  return (
    <Popover
      aria-label={label}
      content={
        <div className="flex flex-col gap-3">
          {/* Its commit links to GitHub, unless it's private, where it
              would 404 for a visitor. */}
          <p className="text-xs text-ink-muted">
            {branch} at{' '}
            {privateRepo ? (
              <code>{shortSha}</code>
            ) : (
              <Link href={`${getRepoUrl(repo)}/commit/${sha}`} newTab>
                <code>{shortSha}</code>
              </Link>
            )}
            , as of {FETCHED_AT_FORMAT.format(Date.parse(fetchedAt))}
          </p>
          <PipelineGraph pipelines={pipelines} />
        </div>
      }
      className={cn(
        // Left-aligned, even opening from a centered card.
        'p-3 text-left',
        // As wide as the graph, scrolling it within the screen where it's
        // wider, or taller.
        'w-max max-w-[calc(100vw-1rem)] overflow-auto',
        'max-h-[70vh]'
      )}
      data-testid="project-pipelines">
      <button
        type="button"
        aria-label={label}
        // Its name, "CI", needs the project beside it.
        aria-describedby={nameId}
        className={cn(
          'inline-flex items-center gap-1 whitespace-nowrap',
          // As quiet as the counts and repo link beside it, until hovered.
          'cursor-pointer text-link-subtle hover:text-accent-hover'
        )}
        data-testid="project-pipelines-toggle">
        <StatusIcon status={status} className="size-[1.1em]" />
        CI
      </button>
    </Popover>
  )
}
