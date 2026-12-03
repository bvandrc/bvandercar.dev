import { useId } from 'react'

import { Link } from '@/components/primitives/Link'
import { cn } from '@/lib/cn'
import { formatDuration } from '@/lib/format-duration'
import type { Pipeline, PipelineJob } from '~/pipelines'
import { buildPipelineTree, type PipelineNode } from './lib/pipeline-tree'
import { StatusIcon } from './StatusIcon'

// What set a run off, in words, where GitHub's own name for it reads poorly.
const EVENT_LABELS: Partial<Record<string, string>> = {
  schedule: 'scheduled',
  workflow_dispatch: 'run by hand',
  workflow_run: 'triggered',
}

/** What set a run off, in words: "on push", or "scheduled". */
const getEventLabel = (event: string) =>
  EVENT_LABELS[event] ?? `on ${event.replaceAll('_', ' ')}`

// A job as a pill, cutting its name short where it's too long.
const PILL =
  'flex h-7 w-48 items-center gap-1.5 rounded-full border border-border bg-surface px-2.5 text-xs text-ink'

type JobPillProps = {
  job: PipelineJob
  /** Whether a stage comes before its own, which a line in from the left joins it to. */
  joinsBefore: boolean
  /** Whether a stage comes after its own, which a line out to the right joins it to. */
  joinsAfter: boolean
}

/** A job as a pill: its status, its name, and how long it ran, linking to its log where it has one. */
const JobPill = ({ job, joinsBefore, joinsAfter }: JobPillProps) => {
  const content = (
    <>
      <StatusIcon status={job.status} className="size-3.5" />
      <span className="truncate">{job.name}</span>
      {job.seconds !== undefined && (
        <span className="ml-auto pl-1 text-ink-muted tabular-nums">
          {formatDuration(job.seconds)}
        </span>
      )}
    </>
  )
  return (
    <li
      className={cn(
        'relative',
        // Lines out to the stages either side, at its middle, halfway across
        // each gap, where the stage's own line joins them.
        joinsBefore &&
          'before:absolute before:top-1/2 before:right-full before:h-px before:w-4 before:bg-ink-muted/40',
        joinsAfter &&
          'after:absolute after:top-1/2 after:left-full after:h-px after:w-4 after:bg-ink-muted/40'
      )}
      data-testid="pipeline-job">
      {job.url ? (
        <Link
          href={job.url}
          newTab
          tone="muted"
          // Its full name, where the pill cuts it short.
          title={job.name}
          className={cn(
            PILL,
            // Lights up, as a link, on hover.
            'hover:border-accent hover:text-ink'
          )}>
          {content}
        </Link>
      ) : (
        <span title={job.name} className={PILL}>
          {content}
        </span>
      )}
    </li>
  )
}

type WorkflowProps = {
  pipeline: Pipeline
}

/** A workflow's run: its status, name, and what set it off, over its jobs in their stages, joined by lines as each stage follows the one before. */
const Workflow = ({ pipeline }: WorkflowProps) => {
  const titleId = useId()
  const { stages } = pipeline
  return (
    <section
      aria-labelledby={titleId}
      className="flex shrink-0 flex-col gap-2.5 rounded-lg border border-border bg-canvas/50 p-3"
      data-testid="pipeline-workflow">
      <div className="flex h-5 items-center gap-2 text-sm">
        <StatusIcon status={pipeline.status} className="size-4" />
        <h5 id={titleId} className="font-semibold whitespace-nowrap">
          {pipeline.url ? (
            <Link href={pipeline.url} newTab>
              {pipeline.name}
            </Link>
          ) : (
            pipeline.name
          )}
        </h5>
        <span className="text-xs whitespace-nowrap text-ink-muted">
          {getEventLabel(pipeline.event)}
        </span>
      </div>
      <ol aria-label="Stages" className="flex gap-8">
        {stages.map((jobs, index) => {
          const joinsBefore = index > 0
          const joinsAfter = index < stages.length - 1
          const spansJobs = jobs.length > 1
          return (
            <li
              // biome-ignore lint/suspicious/noArrayIndexKey: a stage is its place in the run, with no name of its own.
              key={index}
              className={cn(
                'relative',
                // A line down its side, from its first job's middle to its
                // last's, halfway across each gap, which its jobs' lines join.
                spansJobs &&
                  joinsBefore &&
                  'before:absolute before:top-3.5 before:bottom-3.5 before:-left-4 before:w-px before:bg-ink-muted/40',
                spansJobs &&
                  joinsAfter &&
                  'after:absolute after:top-3.5 after:-right-4 after:bottom-3.5 after:w-px after:bg-ink-muted/40'
              )}
              data-testid="pipeline-stage">
              <ul className="flex flex-col gap-2">
                {jobs.map((job, jobIndex) => (
                  <JobPill
                    // biome-ignore lint/suspicious/noArrayIndexKey: a matrix can give two jobs one name.
                    key={jobIndex}
                    job={job}
                    joinsBefore={joinsBefore}
                    joinsAfter={joinsAfter}
                  />
                ))}
              </ul>
            </li>
          )
        })}
      </ol>
    </section>
  )
}

type PipelineBranchProps = {
  node: PipelineNode
}

/** A workflow's run, with those it triggered to its right, joined to it by a line. */
const PipelineBranch = ({ node }: PipelineBranchProps) => (
  <li className="flex items-start">
    <Workflow pipeline={node.pipeline} />
    {node.downstream.length > 0 && (
      <>
        <span
          aria-hidden="true"
          // At the middle of its workflow's title line.
          className="mt-5.5 h-px w-6 shrink-0 bg-ink-muted/40"
        />
        <ol
          aria-label={`After ${node.pipeline.name}`}
          className="flex flex-col gap-3">
          {node.downstream.map((child) => (
            <PipelineBranch key={child.pipeline.name} node={child} />
          ))}
        </ol>
      </>
    )}
  </li>
)

export type PipelineGraphProps = {
  pipelines: Pipeline[]
}

/**
 * Pipelines as GitLab draws one: each workflow's jobs in columns by stage,
 * and each workflow a run triggered to the right of the run that did.
 */
export const PipelineGraph = ({ pipelines }: PipelineGraphProps) => (
  <ol className="flex flex-col gap-3" data-testid="pipeline-graph">
    {buildPipelineTree(pipelines).map((node) => (
      <PipelineBranch key={node.pipeline.name} node={node} />
    ))}
  </ol>
)
