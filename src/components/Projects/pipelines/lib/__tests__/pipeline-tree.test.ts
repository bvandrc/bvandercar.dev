import type { Pipeline, PipelineStatus } from '~/pipelines'
import { buildPipelineTree, combineStatuses } from '../pipeline-tree'

/** A pipeline named `name`, following `after`. */
const buildPipeline = (name: string, after: string[] = []): Pipeline => ({
  name,
  status: 'success',
  event: 'push',
  after,
  startedAt: '2026-12-03T09:00:00Z',
  stages: [],
})

/** Each tree's pipeline names, nested as they are. */
const getNames = (nodes: ReturnType<typeof buildPipelineTree>): unknown[] =>
  nodes.map(({ pipeline, downstream }) =>
    downstream.length > 0
      ? [pipeline.name, getNames(downstream)]
      : pipeline.name
  )

describe('combineStatuses', () => {
  it('sums statuses up as a commit does its checks', () => {
    for (const [statuses, expected] of [
      // One failure fails them all, even with one still going.
      [['success', 'running', 'failure'], 'failure'],
      // One still going keeps them going.
      [['success', 'running'], 'running'],
      [['success', 'pending'], 'pending'],
      // Skipped ones don't count against a pass.
      [['skipped', 'success'], 'success'],
      [['skipped'], 'skipped'],
      [[], undefined],
    ] satisfies [PipelineStatus[], PipelineStatus | undefined][]) {
      expect(combineStatuses(statuses), statuses.join(', ')).toBe(expected)
    }
  })
})

describe('buildPipelineTree', () => {
  it('puts each pipeline under the latest earlier one it follows', () => {
    const tree = buildPipelineTree([
      buildPipeline('CI'),
      buildPipeline('Docs'),
      buildPipeline('Deploy', ['CI']),
      // Follows Deploy, which follows CI.
      buildPipeline('Smoke Test', ['Deploy']),
      // Follows CI too, beside Deploy.
      buildPipeline('Publish', ['CI', 'Release']),
      // Follows a workflow that didn't run on this commit.
      buildPipeline('Notify', ['Release']),
    ])

    expect(getNames(tree)).toEqual([
      ['CI', [['Deploy', ['Smoke Test']], 'Publish']],
      'Docs',
      'Notify',
    ])
  })

  it('leaves a pipeline that started before the one it follows at the top', () => {
    const tree = buildPipelineTree([
      buildPipeline('Deploy', ['CI']),
      buildPipeline('CI'),
    ])

    expect(getNames(tree)).toEqual(['Deploy', 'CI'])
  })
})
