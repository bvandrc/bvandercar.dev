import { devices, expect, test } from '@playwright/test'

import { SELECTORS } from '~/test-support/selectors'

const { LIVE_PREVIEW, PROJECTS } = SELECTORS
const { THUMBNAIL } = PROJECTS.CARD

test('a live preview card shows its screenshot as a thumbnail', async ({
  page,
}) => {
  await page.goto('/')

  const thumbnail = page
    .getByTestId(PROJECTS.CARD.SELF)
    .first()
    .getByTestId(THUMBNAIL)
  await thumbnail.scrollIntoViewIfNeeded()
  await expect(thumbnail).toBeVisible()
  // Fails if the screenshot didn't load, as a missing file or the CSP would.
  await expect
    .poll(() => thumbnail.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0)
  // Beside the toggle, there's no screenshot across it.
  await expect(
    page
      .getByTestId(PROJECTS.CARD.SELF)
      .first()
      .getByTestId(LIVE_PREVIEW.POSTER)
  ).toBeHidden()
})

test("hovering a card's thumbnail draws its toggle as hovered", async ({
  page,
}) => {
  // The site's reduced motion drops the toggle's color transition, so each
  // color is read where it lands.
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')

  const card = page.getByTestId(PROJECTS.CARD.SELF).first()
  const toggle = card.getByTestId(LIVE_PREVIEW.TOGGLE)
  const getToggleColor = () =>
    toggle.evaluate((button) => getComputedStyle(button).color)
  const unhoveredColor = await getToggleColor()
  // A busy browser can apply a hover a frame or so after the pointer
  // arrives, so each color is waited for rather than read once.
  await toggle.hover()
  await expect.poll(getToggleColor).not.toBe(unhoveredColor)
  const hoveredColor = await getToggleColor()

  // Off the toggle first, so its own hover can't linger into the check below.
  await page.mouse.move(0, 0)
  await expect.poll(getToggleColor).toBe(unhoveredColor)

  await card.getByTestId(THUMBNAIL).hover()
  // The thumbnail opens the preview too, so it shows as the toggle's hover.
  await expect.poll(getToggleColor).toBe(hoveredColor)
})

test('on a phone, a live preview card shows its screenshot across its toggle, not beside it', async ({
  page,
}) => {
  // A phone's width, which is all that moves the screenshot.
  await page.setViewportSize(devices['Pixel 7'].viewport)
  await page.goto('/')

  const card = page.getByTestId(PROJECTS.CARD.SELF).first()
  const poster = card.getByTestId(LIVE_PREVIEW.POSTER)
  await poster.scrollIntoViewIfNeeded()
  await expect(poster).toBeVisible()
  // Fails if the screenshot didn't load, as a missing file or the CSP would.
  await expect
    .poll(() => poster.evaluate((img: HTMLImageElement) => img.naturalWidth))
    .toBeGreaterThan(0)
  await expect(card.getByTestId(THUMBNAIL)).toBeHidden()
})
