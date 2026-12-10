import { DAY_MS } from '~/dates'
import { type DaySpan, getLastDaysSpan, panSpan, zoomSpan } from '../spans'

describe('zoomSpan', () => {
  const FULL = { start: '2025-04-11', end: '2026-04-11' } satisfies DaySpan
  /** A span's width, in days. */
  const getDays = ({ start, end }: DaySpan) =>
    (Date.parse(end) - Date.parse(start)) / DAY_MS
  /** How far across a span a time falls, from 0 to 1. */
  const getFraction = ({ start, end }: DaySpan, time: number) =>
    (time - Date.parse(start)) / (Date.parse(end) - Date.parse(start))

  it('zooms in for a factor under 1, keeping the anchor where it was across the span', () => {
    const ANCHOR = Date.parse('2026-03-01')
    const zoomed = zoomSpan(FULL, FULL, ANCHOR, 0.5)

    expect(zoomed).toBeDefined()
    expect(getDays(zoomed ?? FULL)).toBeCloseTo(getDays(FULL) / 2)
    expect(getFraction(zoomed ?? FULL, ANCHOR)).toBeCloseTo(
      getFraction(FULL, ANCHOR)
    )
  })

  it('goes no narrower than four weeks', () => {
    const zoomed = zoomSpan(FULL, FULL, Date.parse('2026-02-01'), 0.001)

    expect(getDays(zoomed ?? FULL)).toBeCloseTo(28)
  })

  it('goes no narrower than a quarter of a span shorter than 16 weeks', () => {
    const SHORT = { start: '2026-03-01', end: '2026-03-21' } satisfies DaySpan
    const zoomed = zoomSpan(SHORT, SHORT, Date.parse('2026-03-10'), 0.001)

    expect(getDays(zoomed ?? SHORT)).toBeCloseTo(5)
  })

  it('stays within the full span when zooming out near an edge', () => {
    const ZOOMED = { start: '2026-03-20', end: '2026-04-11' } satisfies DaySpan
    const zoomed = zoomSpan(ZOOMED, FULL, Date.parse('2026-04-10'), 1.25)

    expect(zoomed?.end).toBe(new Date(Date.parse(FULL.end)).toISOString())
  })
})

describe('panSpan', () => {
  const FULL = { start: '2026-01-01', end: '2026-04-11' } satisfies DaySpan
  const ZOOMED = { start: '2026-02-01', end: '2026-03-01' } satisfies DaySpan

  it('moves a zoomed-in span later or earlier, keeping its width', () => {
    expect(panSpan(ZOOMED, FULL, 7 * DAY_MS)).toEqual({
      start: '2026-02-08T00:00:00.000Z',
      end: '2026-03-08T00:00:00.000Z',
    })
  })

  it("stops at the full span's edges", () => {
    expect(panSpan(ZOOMED, FULL, -365 * DAY_MS)).toEqual({
      start: '2026-01-01T00:00:00.000Z',
      end: '2026-01-29T00:00:00.000Z',
    })
  })
})

describe('getLastDaysSpan', () => {
  const FULL = { start: '2026-01-01', end: '2026-06-30' } satisfies DaySpan

  it('spans the last days of the full span, to its end', () => {
    expect(getLastDaysSpan(FULL, 30)).toEqual({
      start: '2026-05-31',
      end: '2026-06-30',
    })
  })

  it('is undefined for all of it: for no days, or more than it spans', () => {
    for (const days of [
      // No days.
      undefined,
      // Exactly what it spans: Jan 1 to Jun 30 is 180 days.
      180,
      // More than it spans.
      365,
    ]) {
      expect(getLastDaysSpan(FULL, days), String(days)).toBeUndefined()
    }
  })
})
