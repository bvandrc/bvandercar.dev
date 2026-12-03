import type { Pipeline, PipelineStatus } from '~/pipelines'

// Which status stands for a set of runs, first found first: one failure
// fails them all, and one still going keeps them going.
const STATUS_PRECEDENCE: PipelineStatus[] = [
  'failure',
  'running',
  'pending',
  'cancelled',
  'success',
  'neutral',
  'skipped',
]

/** The status that sums up `statuses`, as a commit's checks do: undefined for none. */
export const combineStatuses = (statuses: PipelineStatus[]) =>
  STATUS_PRECEDENCE.find((status) => statuses.includes(status))

/** A pipeline, and those its run triggered, each with its own. */
export type PipelineNode = {
  pipeline: Pipeline
  downstream: PipelineNode[]
}

/**
 * `pipelines` as trees: each under the latest one before it that its
 * `workflow_run` trigger follows, in the order given.
 *
 * Takes them in the order they started, as the API serves them.
 */
export const buildPipelineTree = (pipelines: Pipeline[]): PipelineNode[] => {
  const nodes = pipelines.map(
    (pipeline): PipelineNode => ({ pipeline, downstream: [] })
  )
  const roots: PipelineNode[] = []
  nodes.forEach((node, index) => {
    const upstream = nodes
      .slice(0, index)
      .findLast(({ pipeline }) => node.pipeline.after.includes(pipeline.name))
    ;(upstream?.downstream ?? roots).push(node)
  })
  return roots
}
