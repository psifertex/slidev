import type { DecorationOptions } from 'vscode'
import { computed, defineService, useActiveTextEditor, useTextEditorVisibleRanges, watch } from 'reactive-vscode'
import { Position, Range, ThemeColor, window } from 'vscode'
import { useProjectFromDoc } from '../composables/useProjectFromDoc'
import { config } from '../configs'
import { formatTitle, getFoldStartLine, isFolded } from '../utils/foldedSlides'

const foldedTitleDecoration = window.createTextEditorDecorationType({})

export const useFoldedTitles = defineService(() => {
  const editor = useActiveTextEditor()
  const doc = computed(() => editor.value?.document)
  const projectInfo = useProjectFromDoc(doc)
  const visibleRanges = useTextEditorVisibleRanges(editor)

  watch(
    [
      editor,
      doc,
      projectInfo,
      visibleRanges,
      () => config['folded-slide-titles'],
    ],
    ([editor, doc, projectInfo, visibleRanges, enabled]) => {
      if (!editor || !doc)
        return

      if (!projectInfo || !enabled || !visibleRanges.length) {
        editor.setDecorations(foldedTitleDecoration, [])
        return
      }

      const decorations: DecorationOptions[] = []
      for (const slide of projectInfo.md.slides) {
        const startLine = getFoldStartLine(slide)
        if (startLine >= doc.lineCount)
          continue

        const title = slide.title && formatTitle(slide.title)
        if (!title || !isFolded(slide, doc.lineCount, visibleRanges))
          continue

        const end = new Position(startLine, doc.lineAt(startLine).text.length)
        decorations.push({
          range: new Range(end, end),
          renderOptions: {
            after: {
              contentText: `  ${title}`,
              color: new ThemeColor('editorCodeLens.foreground'),
              fontStyle: 'italic',
            },
          },
        })
      }

      editor.setDecorations(foldedTitleDecoration, decorations)
    },
    { immediate: true },
  )
})
