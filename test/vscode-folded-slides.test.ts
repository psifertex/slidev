import type { SourceSlideInfo } from '@slidev/types'
import type { Range } from 'vscode'
import { describe, expect, it } from 'vitest'
import { formatTitle, getFoldStartLine, isFolded } from '../packages/vscode/src/utils/foldedSlides'

/** A stand-in for `TextEditor.visibleRanges`, which only line numbers matter for. */
function ranges(...pairs: [number, number][]) {
  return pairs.map(([start, end]) => ({
    start: { line: start },
    end: { line: end },
  })) as unknown as readonly Range[]
}

/** Slides tile the document contiguously, exactly as the parser emits them. */
function deck(...bounds: [number, number][]) {
  return bounds.map(([start, end]) => ({
    start,
    end,
    frontmatterStyle: 'frontmatter',
  })) as SourceSlideInfo[]
}

// Three slides covering lines 0-29, 30-52 and 53-99 of a 100-line document.
const LINE_COUNT = 100
const [first, second, last] = deck([0, 30], [30, 53], [53, 100])

describe('getFoldStartLine', () => {
  it('uses the frontmatter line itself', () => {
    expect(getFoldStartLine(first)).toBe(0)
    expect(getFoldStartLine(second)).toBe(30)
  })

  it('backs up onto the divider for yaml-style slides', () => {
    const slide = { start: 30, end: 53, frontmatterStyle: 'yaml' } as SourceSlideInfo
    expect(getFoldStartLine(slide)).toBe(29)
  })

  it('never runs off the top of the document', () => {
    const slide = { start: 0, end: 30 } as SourceSlideInfo
    expect(getFoldStartLine(slide)).toBe(0)
  })
})

describe('isFolded', () => {
  it('is false when the whole document is on screen', () => {
    const visible = ranges([0, 99])
    expect(isFolded(first, LINE_COUNT, visible)).toBe(false)
    expect(isFolded(second, LINE_COUNT, visible)).toBe(false)
  })

  it('detects a collapsed slide by the gap it leaves', () => {
    // Slide one is shut: line 0 shows the marker, 1-29 are hidden, 30 is back.
    const visible = ranges([0, 0], [30, 99])
    expect(isFolded(first, LINE_COUNT, visible)).toBe(true)
    expect(isFolded(second, LINE_COUNT, visible)).toBe(false)
  })

  it('detects adjacent collapsed slides', () => {
    const visible = ranges([0, 0], [30, 30], [53, 99])
    expect(isFolded(first, LINE_COUNT, visible)).toBe(true)
    expect(isFolded(second, LINE_COUNT, visible)).toBe(true)
    expect(isFolded(last, LINE_COUNT, visible)).toBe(false)
  })

  it('detects a slide collapsed at the end of the document', () => {
    // Fold All: nothing follows the last slide to prove the gap exists.
    const visible = ranges([0, 0], [30, 30], [53, 53])
    expect(isFolded(last, LINE_COUNT, visible)).toBe(true)
  })

  it('does not mistake the bottom of the viewport for a fold', () => {
    // Scrolled so slide two's divider is the last line drawn.
    const visible = ranges([10, 30])
    expect(isFolded(second, LINE_COUNT, visible)).toBe(false)
  })

  it('ignores a fold nested inside an expanded slide', () => {
    // A collapsed code block at lines 40-45 leaves a gap of its own.
    const visible = ranges([0, 40], [46, 99])
    expect(isFolded(second, LINE_COUNT, visible)).toBe(false)
  })

  it('ignores a slide with nothing to fold', () => {
    const empty = { start: 30, end: 31, frontmatterStyle: 'frontmatter' } as SourceSlideInfo
    expect(isFolded(empty, LINE_COUNT, ranges([0, 30], [32, 99]))).toBe(false)
  })
})

describe('formatTitle', () => {
  it('leaves a plain title alone', () => {
    expect(formatTitle('The Question')).toBe('The Question')
  })

  it('flattens inline html and collapsed whitespace', () => {
    expect(formatTitle('A clean model<br>is worse')).toBe('A clean model is worse')
  })

  it('truncates a long title', () => {
    const long = formatTitle('A clean model with one invisible bug<br>is a worse place to debug from<br>than a sloppy model with a visible one')
    expect(long).toBe('A clean model with one invisible bug is a worse place to debug from…')
    expect(long.length).toBeLessThanOrEqual(72)
  })
})
