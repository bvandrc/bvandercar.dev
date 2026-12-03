import type { PipelineJob } from '../../shared/pipelines'
import type { WorkflowFile, WorkflowJob } from './workflow-file'

/**
 * Each way a run's name can match a declared job, from surest to loosest: a
 * name the job gives outright; one with a matrix's values, or a reusable
 * workflow's job, after it; or one an expression filled in.
 */
const NAME_MATCHERS: ((job: WorkflowJob, name: string) => boolean)[] = [
  ({ names }, name) => names.includes(name),
  ({ names }, name) =>
    names.some(
      (prefix) =>
        name.startsWith(`${prefix} (`) || name.startsWith(`${prefix} / `)
    ),
  ({ pattern }, name) => pattern?.test(name) ?? false,
]

/** Each declared job's stage, by its id: 0 for one that needs nothing, else one past the latest stage it needs. */
const getStageIndexes = (jobs: WorkflowJob[]) => {
  const byId = new Map(jobs.map((job) => [job.id, job]))
  const indexes = new Map<string, number>()
  const getIndex = (id: string, visiting: Set<string>): number => {
    const known = indexes.get(id)
    if (known !== undefined) {
      return known
    }
    // A need on a job that isn't there, or a loop, which GitHub would refuse
    // to run, adds no stage.
    const needs = (byId.get(id)?.needs ?? []).filter(
      (need) => byId.has(need) && !visiting.has(need)
    )
    const index =
      needs.length === 0
        ? 0
        : 1 +
          Math.max(
            ...needs.map((need) => getIndex(need, new Set([...visiting, id])))
          )
    indexes.set(id, index)
    return index
  }
  for (const { id } of jobs) {
    getIndex(id, new Set())
  }
  return indexes
}

/**
 * A run's jobs in stages, each stage's jobs needing only jobs in the stages
 * before it, as its workflow file declares them.
 *
 * Each job is matched to the declared job whose runs take its name, and
 * keeps that one's place among the rest. One that matches none goes in the
 * first stage. While the run is still going, a declared job with no runs
 * yet, as one waiting on a job it needs, shows as pending, under each name
 * it will take. Without its file, every job is one stage.
 */
export const buildStages = (
  jobs: PipelineJob[],
  workflow: WorkflowFile | undefined,
  isFinished: boolean
): PipelineJob[][] => {
  if (!workflow) {
    return jobs.length > 0 ? [jobs] : []
  }
  const matched = new Map<string, PipelineJob[]>(
    workflow.jobs.map(({ id }) => [id, []])
  )
  const unmatched: PipelineJob[] = []
  for (const job of jobs) {
    const declared = NAME_MATCHERS.reduce<WorkflowJob | undefined>(
      (found, matches) =>
        found ?? workflow.jobs.find((each) => matches(each, job.name)),
      undefined
    )
    if (declared) {
      matched.get(declared.id)?.push(job)
    } else {
      unmatched.push(job)
    }
  }
  const stageIndexes = getStageIndexes(workflow.jobs)
  const stages: PipelineJob[][] = []
  for (const declared of workflow.jobs) {
    const index = stageIndexes.get(declared.id) ?? 0
    const runs = matched.get(declared.id) ?? []
    const shown =
      runs.length === 0 && !isFinished
        ? (declared.names.length > 0 ? declared.names : [declared.id]).map(
            (name): PipelineJob => ({ name, status: 'pending' })
          )
        : runs
    stages[index] = [...(stages[index] ?? []), ...shown]
  }
  if (unmatched.length > 0) {
    stages[0] = [...(stages[0] ?? []), ...unmatched]
  }
  // A stage whose jobs all went unrun, like a matrix that ran nothing, leaves
  // no gap.
  return stages.filter((stage) => stage !== undefined && stage.length > 0)
}
