import type { PipelineJob } from '~/pipelines'
import { buildStages } from '../stages'
import type { WorkflowFile } from '../workflow-file'

/** A finished, passing job named `name`. */
const buildJob = (name: string): PipelineJob => ({
  name,
  status: 'success',
  seconds: 30,
})

/** Each stage's job names. */
const getNames = (stages: PipelineJob[][]) =>
  stages.map((stage) => stage.map(({ name }) => name))

// lint and unit need nothing; e2e needs lint; deploy needs e2e and unit, so
// runs a stage after e2e, the later of the two.
const WORKFLOW = {
  after: [],
  jobs: [
    { id: 'lint', needs: [], names: ['Lint'] },
    { id: 'unit', needs: [], names: ['Unit Tests'] },
    { id: 'e2e', needs: ['lint'], names: ['E2E'] },
    { id: 'deploy', needs: ['e2e', 'unit'], names: ['Deploy'] },
  ],
} satisfies WorkflowFile

describe('buildStages', () => {
  it('puts each job one stage past the latest it needs, in the order the file declares them', () => {
    const stages = buildStages(
      // In the API's order, which isn't the file's.
      ['Deploy', 'E2E', 'Unit Tests', 'Lint'].map(buildJob),
      WORKFLOW,
      true
    )

    expect(getNames(stages)).toEqual([
      ['Lint', 'Unit Tests'],
      ['E2E'],
      ['Deploy'],
    ])
  })

  it("matches a matrix run, a reusable workflow's job, or a name an expression filled in, to its declared job", () => {
    const stages = buildStages(
      [
        'Build',
        'Test (ubuntu, 24)',
        'Test (windows, 24)',
        'sync / Sync conventions',
        'Release v1.2.0',
        'Something unknown',
      ].map(buildJob),
      {
        after: [],
        jobs: [
          { id: 'build', needs: [], names: ['Build'] },
          { id: 'test', needs: ['build'], names: ['Test'] },
          { id: 'sync', needs: ['build'], names: ['sync'] },
          {
            id: 'release',
            needs: ['test'],
            names: [],
            pattern: /^Release .*$/,
          },
        ],
      },
      true
    )

    expect(getNames(stages)).toEqual([
      // One that matches no declared job goes in the first stage.
      ['Build', 'Something unknown'],
      ['Test (ubuntu, 24)', 'Test (windows, 24)', 'sync / Sync conventions'],
      ['Release v1.2.0'],
    ])
  })

  it("shows a declared job with no runs yet as pending while the run's still going, and leaves it out once it's done", () => {
    const jobs = ['Lint', 'Unit Tests'].map(buildJob)

    expect(buildStages(jobs, WORKFLOW, false)).toEqual([
      jobs,
      [{ name: 'E2E', status: 'pending' }],
      [{ name: 'Deploy', status: 'pending' }],
    ])
    // Its stages, all unrun, leave no gap.
    expect(getNames(buildStages(jobs, WORKFLOW, true))).toEqual([
      ['Lint', 'Unit Tests'],
    ])
  })

  it('puts every job in one stage without the workflow file, and none for no jobs', () => {
    const jobs = ['Lint', 'E2E'].map(buildJob)

    expect(buildStages(jobs, undefined, true)).toEqual([jobs])
    expect(buildStages([], undefined, true)).toEqual([])
  })

  it('adds no stage for a need on a missing job, or a loop', () => {
    const stages = buildStages(
      ['A', 'B', 'C'].map(buildJob),
      {
        after: [],
        jobs: [
          { id: 'a', needs: ['missing'], names: ['A'] },
          { id: 'b', needs: ['c'], names: ['B'] },
          { id: 'c', needs: ['b'], names: ['C'] },
        ],
      },
      true
    )

    expect(getNames(stages)).toEqual([['A', 'C'], ['B']])
  })
})
