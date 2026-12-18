import type { SourceSlideInfo } from '@slidev/types'
import type { Range } from 'vscode'

const RE_HTML_TAG = /<[^>]+>/g
const RE_WHITESPACE = /\s+/g
const MAX_TITLE_LENGTH = 72

/**
 * The line carrying the fold marker of a slide, mirroring the ranges handed out
 * by `useFoldings`.
 */
export function getFoldStartLine(slide: SourceSlideInfo) {
  return Math.max(0, slide.frontmatterStyle === 'frontmatter'
    ? slide.start
    : slide.start - 1)
}

/**
 * Titles are markdown, so they may carry inline HTML (`<br>` being the common
 * one) and run to any length. Decorations render a single literal line.
 */
export function formatTitle(title: string) {
  const flat = title.replace(RE_HTML_TAG, ' ').replace(RE_WHITESPACE, ' ').trim()
  if (flat.length <= MAX_TITLE_LENGTH)
    return flat
  const clipped = flat.slice(0, MAX_TITLE_LENGTH - 1)
  const lastSpace = clipped.lastIndexOf(' ')
  // Prefer a word boundary, but not one so early that most of the title is lost.
  const cut = lastSpace > MAX_TITLE_LENGTH / 2
    ? clipped.slice(0, lastSpace)
    : clipped.trimEnd()
  return `${cut}…`
}

function isLineVisible(visibleRanges: readonly Range[], line: number) {
  return visibleRanges.some(range => range.start.line <= line && line <= range.end.line)
}

/**
 * Whether a slide is currently folded shut.
 *
 * VS Code offers no API for labelling a folding range, nor for asking whether
 * one is collapsed. It does however drop hidden lines out of `visibleRanges`,
 * so a collapsed slide shows its first line (the one wearing the `⋯`) with the
 * rest of its body missing and the following line back in view.
 *
 * Requiring the line *after* the fold to be visible again is what separates a
 * collapsed slide from one that merely runs off the bottom of the viewport.
 */
export function isFolded(slide: SourceSlideInfo, lineCount: number, visibleRanges: readonly Range[]) {
  const startLine = getFoldStartLine(slide)
  const endLine = slide.end - 1
  if (endLine <= startLine)
    return false
  return isLineVisible(visibleRanges, startLine)
    && !isLineVisible(visibleRanges, startLine + 1)
    // A slide folded at the end of the document has no following line to check.
    && (endLine >= lineCount - 1 || isLineVisible(visibleRanges, endLine + 1))
}
