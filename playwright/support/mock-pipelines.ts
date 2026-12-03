import type { Page } from '@playwright/test'

import { PIPELINES_PATH } from '~/pipelines'
import { REPO_PIPELINES } from '~/test-support/pipelines'

/**
 * Serves `REPO_PIPELINES` as every project repo's pipelines.
 *
 * The preview server CI tests against has no token to read GitHub with, so
 * serves none, and the live runs would change under the tests anyway.
 */
export const mockPipelines = (page: Page) =>
  page.route(`**/${PIPELINES_PATH}/*`, (route) =>
    route.fulfill({ json: REPO_PIPELINES })
  )
