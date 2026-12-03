import { expect, test } from '@playwright/test'

import { SELECTORS } from '~/test-support/selectors'
import { mockPipelines } from '../support/mock-pipelines'

const { PIPELINES, CARD } = SELECTORS.PROJECTS
const { LIVE_PREVIEW } = SELECTORS

test("a card's CI toggle opens its repo's pipeline, which a click inside leaves open, without opening the live preview", async ({
  page,
}) => {
  await mockPipelines(page)
  await page.goto('/')

  // The first card has a live preview, which a click on its surface opens.
  const card = page.getByTestId(CARD).first()
  const toggle = card.getByTestId(PIPELINES.TOGGLE)
  await expect(toggle).toHaveAccessibleName('CI failed on main')

  await toggle.click()
  const panel = card.getByTestId(PIPELINES.SELF)
  await expect(panel).toBeVisible()
  await expect(panel.getByTestId(PIPELINES.WORKFLOW)).toHaveCount(3)
  await expect(panel.getByRole('link', { name: /E2E Tests/ })).toHaveAttribute(
    'target',
    '_blank'
  )

  await panel
    .getByTestId(PIPELINES.STAGE)
    .first()
    .click({ position: { x: 1, y: 1 } })
  await expect(panel).toBeVisible()
  await expect(card.getByTestId(LIVE_PREVIEW.FRAME)).toHaveCount(0)

  await page.keyboard.press('Escape')
  await expect(panel).toBeHidden()
  await expect(toggle).toBeFocused()
})

test('a card shows no CI toggle where its repo has no pipelines', async ({
  page,
}) => {
  // The preview server, with no token, serves none.
  await page.goto('/')

  await expect(page.getByTestId(CARD).first()).toBeVisible()
  await expect(page.getByTestId(PIPELINES.TOGGLE)).toHaveCount(0)
})
