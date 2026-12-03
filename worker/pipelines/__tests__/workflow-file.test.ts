import { parseWorkflowFile, type WorkflowFile } from '../workflow-file'

/** The workflow file `jobs` lists, as YAML, under a `workflow_run` trigger following `after`. */
const buildWorkflowText = (jobs: string, after = '') =>
  [
    'name: CI',
    after
      ? `on:\n  workflow_run:\n    workflows: [${after}]\n    types: [completed]`
      : 'on: [push]',
    'jobs:',
    jobs,
  ].join('\n')

/** The parsed file's job with id `id`. */
const getJob = (workflow: WorkflowFile | undefined, id: string) =>
  workflow?.jobs.find((job) => job.id === id)

describe('parseWorkflowFile', () => {
  it('reads each job, what it needs, and the workflows that trigger it', () => {
    const workflow = parseWorkflowFile(
      buildWorkflowText(
        [
          '  lint:',
          '    name: Lint & Type Check',
          '    runs-on: ubuntu-latest',
          '  deploy:',
          '    needs: lint',
          '    runs-on: ubuntu-latest',
          '  report:',
          '    needs: [lint, deploy]',
          '    runs-on: ubuntu-latest',
        ].join('\n'),
        "'CI', 'Release'"
      )
    )

    expect(workflow).toMatchObject({
      after: ['CI', 'Release'],
      jobs: [
        // Named by its `name`.
        { id: 'lint', needs: [], names: ['Lint & Type Check'] },
        // Named by its id, needing one job, given as a string.
        { id: 'deploy', needs: ['lint'], names: ['deploy'] },
        { id: 'report', needs: ['lint', 'deploy'], names: ['report'] },
      ],
    })
  })

  it("names a matrix job's runs by the matrix values its name reads", () => {
    const workflow = parseWorkflowFile(
      buildWorkflowText(
        [
          '  playwright:',
          // biome-ignore lint/suspicious/noTemplateCurlyInString: a GitHub expression, written as the file has it.
          '    name: ${{ matrix.name }}',
          '    strategy:',
          '      matrix:',
          '        include:',
          '          - { suite: e2e, name: E2E Tests }',
          '          - { suite: a11y, name: Accessibility Tests }',
          '  test:',
          // biome-ignore lint/suspicious/noTemplateCurlyInString: a GitHub expression, written as the file has it.
          '    name: Test on ${{ matrix.os }}, Node ${{ matrix.node }}',
          '    strategy:',
          '      matrix:',
          '        os: [ubuntu, windows]',
          '        node: [22, 24]',
          '        exclude:',
          '          - { os: windows, node: 22 }',
          '        include:',
          // Joins the combination it fits, adding a value of its own.
          '          - { os: ubuntu, node: 24, coverage: true }',
          // Fits none, so runs on its own.
          '          - { os: macos, node: 24 }',
        ].join('\n')
      )
    )

    expect(getJob(workflow, 'playwright')?.names).toEqual([
      'E2E Tests',
      'Accessibility Tests',
    ])
    expect(getJob(workflow, 'test')?.names).toEqual([
      'Test on ubuntu, Node 22',
      'Test on ubuntu, Node 24',
      'Test on windows, Node 24',
      'Test on macos, Node 24',
    ])
  })

  it('matches a name only GitHub can work out with a pattern, keeping its literal text', () => {
    const job = getJob(
      parseWorkflowFile(
        buildWorkflowText(
          [
            '  release:',
            // biome-ignore lint/suspicious/noTemplateCurlyInString: a GitHub expression, written as the file has it.
            '    name: Release ${{ github.ref_name }} (beta)',
            '    runs-on: ubuntu-latest',
          ].join('\n')
        )
      ),
      'release'
    )

    expect(job?.names).toEqual([])
    for (const [name, matches] of [
      ['Release v1.2.0 (beta)', true],
      // Its literal parentheses aren't a regex group.
      ['Release v1.2.0 beta', false],
      ['Deploy v1.2.0 (beta)', false],
    ] as const) {
      expect(job?.pattern?.test(name), name).toBe(matches)
    }
  })

  it('gives undefined for text that is not YAML, or has no jobs', () => {
    for (const text of [
      // Not YAML.
      'jobs: [unclosed',
      // YAML, but no jobs.
      'name: CI\non: [push]',
      // A bare string.
      'just text',
    ]) {
      expect(parseWorkflowFile(text), text).toBeUndefined()
    }
  })
})
