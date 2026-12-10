import { expect, type Page, test } from '@playwright/test'

import { SELECTORS } from '~/test-support/selectors'

const { CONTENTS, PROJECTS, SKILLS } = SELECTORS
const { BAR } = CONTENTS

const scrollToTop = (page: Page) =>
  page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }))

/** Scrolls the page's own contents' top to `top` px down the viewport. */
const scrollContentsTo = (page: Page, top: number) =>
  page.getByTestId(CONTENTS.SELF).evaluate(
    (contents, contentsTop) =>
      window.scrollTo({
        top:
          contents.getBoundingClientRect().top + window.scrollY - contentsTop,
        behavior: 'instant',
      }),
    top
  )

/** Scrolls the page's own contents just out of view off the top. */
const scrollPastContents = (page: Page) =>
  page.getByTestId(CONTENTS.SELF).evaluate((contents) =>
    window.scrollTo({
      top: contents.getBoundingClientRect().bottom + window.scrollY + 1,
      behavior: 'instant',
    })
  )

/** The href of every section the contents link to: each project group, then the skills. */
const getSectionHrefs = async (page: Page) => [
  ...(await page
    .getByTestId(PROJECTS.SELF)
    .locator('section[id]')
    .evaluateAll((sections) => sections.map(({ id }) => `#${id}`))),
  `#${await page.getByTestId(SKILLS.SELF).getAttribute('id')}`,
]

/** The href of each of the page's own contents chips. */
const getChipHrefs = (page: Page) =>
  page
    .getByTestId(CONTENTS.LINK)
    .evaluateAll((links) => links.map((link) => link.getAttribute('href')))

test('each contents link scrolls its section into view', async ({ page }) => {
  await page.goto('/')
  const links = page.getByTestId(CONTENTS.LINK)
  // A link per project group, and one for the skills.
  expect(await links.count()).toBeGreaterThan(1)

  for (const link of await links.all()) {
    const href = await link.getAttribute('href')
    await link.click()
    await expect(page.locator(`section${href}`), href ?? '').toBeInViewport()
    await scrollToTop(page)
  }
})

test('a URL naming a section or project card opens on it', async ({ page }) => {
  await page.goto('/')
  const ids = await page
    .locator('section[id]')
    .or(page.getByTestId(PROJECTS.CARD.SELF))
    .evaluateAll((targets) => targets.map(({ id }) => id))
  // Every section, every group in one, and every card.
  expect(ids.length).toBeGreaterThan(1)
  // Each from its title or name, so two alike would clash.
  expect(new Set(ids).size, ids.join(', ')).toBe(ids.length)

  for (const id of ids) {
    // A fresh load, where going from one `#` to another wouldn't reload.
    await page.goto('about:blank')
    await page.goto(`/#${id}`)
    // Its top where a link to it lands it, below what the page pins there,
    // unless the page ran out of room to scroll it that far.
    await expect
      .poll(
        () =>
          page.evaluate((targetId) => {
            const target = document.getElementById(targetId)
            if (target === null) {
              return 'missing'
            }
            const landing =
              Number.parseFloat(
                getComputedStyle(document.documentElement).scrollPaddingTop
              ) + Number.parseFloat(getComputedStyle(target).scrollMarginTop)
            const { scrollY, innerHeight } = window
            const atBottom =
              scrollY + innerHeight >= document.documentElement.scrollHeight - 1
            const top = target.getBoundingClientRect().top
            return Math.abs(top - landing) <= 1 ||
              (atBottom && top > landing && top < innerHeight)
              ? 'landed'
              : `at ${top}px, not ${landing}px`
          }, id),
        { message: id }
      )
      .toBe('landed')
  }
})

test.describe('Contents bar', () => {
  // Jumps rather than glides, so a section has landed once its link is current.
  test.use({ reducedMotion: 'reduce' })

  test('shows once the contents start to scroll off the top', async ({
    page,
  }) => {
    await page.goto('/')
    const bar = page.getByTestId(BAR.SELF)
    await expect(bar).toBeHidden()

    // Still all in view, just below the top.
    await scrollContentsTo(page, 1)
    await expect(bar).toBeHidden()

    // Their first px cut off.
    await scrollContentsTo(page, -1)
    await expect(bar).toBeVisible()

    await scrollToTop(page)
    await expect(bar).toBeHidden()
  })

  test('each link lands its section below the bar, and lights up', async ({
    page,
  }) => {
    await page.goto('/')
    await scrollPastContents(page)
    const bar = page.getByTestId(BAR.SELF)
    await expect(bar).toBeVisible()
    const barBox = await bar.boundingBox()
    const barBottom = (barBox?.y ?? 0) + (barBox?.height ?? 0)
    const links = bar.getByTestId(BAR.LINK)
    // As many as the page's own contents.
    await expect(links).toHaveCount(
      await page.getByTestId(CONTENTS.LINK).count()
    )

    for (const link of await links.all()) {
      const href = (await link.getAttribute('href')) ?? ''
      await link.click()
      await expect(link, href).toHaveAttribute('aria-current', 'location')
      // The one link lit up.
      await expect(bar.locator('[aria-current]'), href).toHaveCount(1)
      const sectionBox = await page.locator(`section${href}`).boundingBox()
      expect(sectionBox?.y, href).toBeGreaterThanOrEqual(barBottom)
    }
  })

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 800 } })

    test('fades only an edge with more chips past it', async ({ page }) => {
      await page.goto('/')
      await scrollPastContents(page)
      const scroller = page.getByTestId(BAR.SCROLLER)
      /** Which of its edges fade: its mask's gradient runs out toward each. */
      const getFadedEdges = () =>
        scroller.evaluate((element) => {
          const { maskImage } = getComputedStyle(element)
          return {
            left: maskImage.includes('to left'),
            right: maskImage.includes('to right'),
          }
        })

      const CASES = [
        ['start', 0, { left: false, right: true }],
        ['middle', 0.5, { left: true, right: true }],
        ['end', 1, { left: true, right: false }],
      ] as const
      for (const [name, fraction, fadedEdges] of CASES) {
        await scroller.evaluate((element, scrolledFraction) => {
          element.scrollTo({
            left:
              (element.scrollWidth - element.clientWidth) * scrolledFraction,
            behavior: 'instant',
          })
        }, fraction)
        await expect.poll(getFadedEdges, { message: name }).toEqual(fadedEdges)
      }
    })
  })

  test.describe('menu', () => {
    const { MENU_TOGGLE, MENU } = BAR

    test('lists every section, lights up the one in view, and closes on a link', async ({
      page,
    }) => {
      await page.goto('/')
      const contentsLinks = page.getByTestId(CONTENTS.LINK)
      // The second section, so the one lit up isn't just the first.
      const href = (await contentsLinks.nth(1).getAttribute('href')) ?? ''
      await contentsLinks.nth(1).click()

      await page.getByTestId(MENU_TOGGLE).click()
      const menu = page.getByTestId(MENU.SELF)
      await expect(menu).toBeVisible()
      const links = menu.getByTestId(MENU.LINK)
      // Every section, whether or not it has a chip.
      await expect(links).toHaveCount((await getSectionHrefs(page)).length)
      await expect(menu.locator('[aria-current]')).toHaveAttribute('href', href)

      const lastLink = links.last()
      const lastHref = (await lastLink.getAttribute('href')) ?? ''
      await lastLink.click()
      await expect(menu).toBeHidden()
      await expect(page.locator(`section${lastHref}`)).toBeInViewport()
    })

    test('goes back to the top', async ({ page }) => {
      await page.goto('/')
      await scrollPastContents(page)

      await page.getByTestId(MENU_TOGGLE).click()
      await page.getByTestId(MENU.TOP_LINK).click()
      await expect(page.getByTestId(CONTENTS.SELF)).toBeInViewport()
      await expect(page.getByTestId(BAR.SELF)).toBeHidden()
    })

    test('closes on Escape, handing focus back to its toggle', async ({
      page,
    }) => {
      await page.goto('/')
      await scrollPastContents(page)
      const toggle = page.getByTestId(MENU_TOGGLE)

      await toggle.click()
      await expect(page.getByTestId(MENU.SELF)).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(page.getByTestId(MENU.SELF)).toBeHidden()
      await expect(toggle).toBeFocused()
    })
  })
})

test.describe('Contents chips', () => {
  test('give every section a chip from 900px wide', async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 800 })
    await page.goto('/')
    expect(await getChipHrefs(page)).toEqual(await getSectionHrefs(page))
  })

  test.describe('below 900px wide', () => {
    // Jumps rather than glides, so a section has landed once its link is current.
    test.use({ viewport: { width: 899, height: 800 }, reducedMotion: 'reduce' })

    test('light the chip above a group that has none, and its own link in the menu', async ({
      page,
    }) => {
      await page.goto('/')
      const sectionHrefs = await getSectionHrefs(page)
      const chipHrefs = await getChipHrefs(page)
      const chiplessHrefs = sectionHrefs.filter(
        (href) => !chipHrefs.includes(href)
      )
      // DJ / Music and Hardware, today.
      expect(chiplessHrefs.length).toBeGreaterThan(0)
      const bar = page.getByTestId(BAR.SELF)
      const menu = page.getByTestId(BAR.MENU.SELF)

      for (const href of chiplessHrefs) {
        const chipHref = sectionHrefs
          .slice(0, sectionHrefs.indexOf(href))
          .findLast((sectionHref) => chipHrefs.includes(sectionHref))
        await scrollPastContents(page)
        await page.getByTestId(BAR.MENU_TOGGLE).click()
        await menu.locator(`[href="${href}"]`).click()
        await expect(page.locator(`section${href}`), href).toBeInViewport()

        await expect(
          bar.getByTestId(BAR.LINK).and(page.locator('[aria-current]')),
          href
        ).toHaveAttribute('href', chipHref ?? '')
        await page.getByTestId(BAR.MENU_TOGGLE).click()
        await expect(menu.locator('[aria-current]'), href).toHaveAttribute(
          'href',
          href
        )
        await page.keyboard.press('Escape')
      }
    })
  })
})
