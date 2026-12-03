import { render, screen, within } from '@testing-library/react'

import type { Pipeline } from '~/pipelines'
import { REPO_PIPELINES } from '~/test-support/pipelines'
import { SELECTORS } from '~/test-support/selectors'
import { PipelineGraph } from '../PipelineGraph'

const { WORKFLOW, STAGE, JOB, STATUS } = SELECTORS.PROJECTS.PIPELINES

/** The workflow box titled `name`. */
const getWorkflow = (name: string) =>
  screen.getByRole('region', { name: new RegExp(`^${name}$`) })

describe('PipelineGraph', () => {
  it('draws each workflow with its jobs by stage, and the ones a run triggered inside its branch', () => {
    render(<PipelineGraph pipelines={REPO_PIPELINES.pipelines} />)

    expect(screen.getAllByTestId(WORKFLOW)).toHaveLength(3)
    const ci = getWorkflow('CI')
    expect(
      within(ci)
        .getAllByTestId(STAGE)
        .map((stage) => within(stage).getAllByTestId(JOB).length)
    ).toEqual([2, 3, 1])
    // Deploy followed CI, so sits in the list after it.
    expect(
      within(screen.getByRole('list', { name: 'After CI' })).getByRole(
        'region',
        { name: 'Deploy' }
      )
    ).toBeDefined()
  })

  it('shows each job and workflow by status, with how long a job ran and what set a run off', () => {
    render(<PipelineGraph pipelines={REPO_PIPELINES.pipelines} />)

    const ci = getWorkflow('CI')
    expect(within(ci).getByText('on push')).toBeDefined()
    expect(within(getWorkflow('Deploy')).getByText('triggered')).toBeDefined()
    expect(
      within(getWorkflow('Sync Conventions')).getByText('scheduled')
    ).toBeDefined()
    const lighthouse = within(ci).getByRole('link', { name: /Lighthouse/ })
    expect(lighthouse.textContent).toContain('1m 41s')
    expect(
      within(lighthouse).getByTestId(STATUS).getAttribute('aria-label')
    ).toBe('passed')
    expect(
      within(getWorkflow('Deploy'))
        .getAllByTestId(STATUS)
        .map((status) => status.getAttribute('aria-label'))
    ).toEqual(['running', 'passed', 'running', 'pending'])
  })

  it('links what GitHub gave a link, leaving the rest as plain text', () => {
    const PRIVATE_PIPELINE = {
      ...REPO_PIPELINES.pipelines[2],
      url: undefined,
      stages: [[{ name: 'Sync', status: 'success', seconds: 4 }]],
    } satisfies Pipeline

    render(
      <PipelineGraph
        pipelines={[REPO_PIPELINES.pipelines[1], PRIVATE_PIPELINE]}
      />
    )

    expect(
      screen.getByRole('link', { name: 'Deploy' }).getAttribute('href')
    ).toBe(REPO_PIPELINES.pipelines[1].url)
    // A job not yet run has no log.
    expect(screen.queryByRole('link', { name: /Smoke Test/ })).toBeNull()
    const sync = getWorkflow('Sync Conventions')
    expect(within(sync).queryAllByRole('link')).toEqual([])
    expect(within(sync).getByText('Sync')).toBeDefined()
  })
})
