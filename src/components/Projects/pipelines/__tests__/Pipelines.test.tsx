import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { renderWithProviders } from '@/test-helpers/render'
import type { RepoPipelines } from '~/pipelines'
import { REPO_PIPELINES } from '~/test-support/pipelines'
import { SELECTORS } from '~/test-support/selectors'
import { Pipelines } from '../Pipelines'

const { PIPELINES } = SELECTORS.PROJECTS

/** A stand-in for `fetch` answering every request with `body`, as JSON, or with `status` alone. */
const mockFetch = (body?: unknown, status = 200) => {
  const fetchMock = vi.fn(async () =>
    body === undefined
      ? new Response(null, { status })
      : Response.json(body, { status })
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

/** Renders the pipelines of a repo named `example`, `privateRepo` or not. */
const renderPipelines = (privateRepo = false) =>
  renderWithProviders(
    <>
      <span id="name">Example</span>
      <Pipelines repo="example" privateRepo={privateRepo} nameId="name" />
    </>
  )

/** The toggle, once the pipelines have loaded. */
const findToggle = () => screen.findByTestId(PIPELINES.TOGGLE)

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('Pipelines', () => {
  it("names its toggle for the status the repo's pipelines sum up to, on its branch", async () => {
    const fetchMock = mockFetch(REPO_PIPELINES)
    renderPipelines()

    // Sync Conventions failed, which fails them all.
    const toggle = await findToggle()
    expect(toggle.getAttribute('aria-label')).toBe('CI failed on main')
    // Described by the project's name, which "CI" needs beside it.
    expect(toggle.getAttribute('aria-describedby')).toBe('name')
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/pipelines/example',
      expect.anything()
    )
  })

  it('opens the graph, under the commit it ran on, linked where the repo is public', async () => {
    const user = userEvent.setup()
    mockFetch(REPO_PIPELINES)
    renderPipelines()

    await user.click(await findToggle())

    expect(screen.getByTestId(PIPELINES.GRAPH)).toBeDefined()
    expect(
      screen.getByRole('link', { name: '6fbc63a' }).getAttribute('href')
    ).toBe(`https://github.com/bvandrc/example/commit/${REPO_PIPELINES.sha}`)
  })

  it("leaves a private repo's commit unlinked, where it would 404", async () => {
    const user = userEvent.setup()
    mockFetch(REPO_PIPELINES)
    renderPipelines(true)

    await user.click(await findToggle())

    expect(screen.getByText('6fbc63a')).toBeDefined()
    expect(screen.queryByRole('link', { name: '6fbc63a' })).toBeNull()
  })

  it("renders nothing where the pipelines fail to load, or there aren't any", async () => {
    const NO_PIPELINES = {
      branch: 'main',
      pipelines: [],
      fetchedAt: '2026-12-03T09:00:00Z',
    } satisfies RepoPipelines

    for (const [reason, body, status] of [
      ['a failed request', undefined, 500],
      ['no runs', NO_PIPELINES, 200],
    ] as const) {
      const fetchMock = mockFetch(body, status)
      const { unmount } = renderPipelines()

      // Waits for the response to be read.
      await vi.waitFor(() => expect(fetchMock).toHaveBeenCalled())
      await new Promise((resolve) => setTimeout(resolve, 0))
      expect(screen.queryByTestId(PIPELINES.TOGGLE), reason).toBeNull()
      unmount()
    }
  })
})
