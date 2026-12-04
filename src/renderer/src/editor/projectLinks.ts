import {
  autocompletion,
  type Completion,
  type CompletionContext,
  type CompletionResult,
  insertCompletionText
} from '@codemirror/autocomplete'
import { type Extension, StateEffect } from '@codemirror/state'
import {
  Decoration,
  type DecorationSet,
  EditorView,
  MatchDecorator,
  ViewPlugin,
  type ViewUpdate
} from '@codemirror/view'
import { LINK } from '../../../shared/links'
import i18n from '../i18n'
import { languageChanged } from './secretMask'

/** The new project labels: a missing link may exist now, or the other way round. */
export const linksChanged = StateEffect.define<string[]>()

type Options = {
  /** Full labels of all projects, offered after `[[`. */
  names: () => string[]
  exists: (name: string) => boolean
  open: (name: string) => void
}

const openKeys = (): string => (navigator.platform.startsWith('Mac') ? 'Cmd' : 'Ctrl')

function linkMarks(opts: Options): Extension {
  const decorator = new MatchDecorator({
    regexp: new RegExp(LINK.source, LINK.flags),
    decoration: (m) => {
      const name = m[1].trim()
      if (!name) return null
      return opts.exists(name)
        ? Decoration.mark({
            class: 'zr-link',
            attributes: {
              'data-link': name,
              title: i18n.t('editor.openLink', { keys: openKeys() })
            }
          })
        : Decoration.mark({
            class: 'zr-link-missing',
            attributes: { title: i18n.t('editor.noSuchProject') }
          })
    }
  })
  return ViewPlugin.fromClass(
    class {
      links: DecorationSet
      constructor(view: EditorView) {
        this.links = decorator.createDeco(view)
      }
      update(u: ViewUpdate): void {
        const redo = u.transactions.some((t) =>
          t.effects.some((e) => e.is(linksChanged) || e.is(languageChanged))
        )
        this.links = redo ? decorator.createDeco(u.view) : decorator.updateDeco(u, this.links)
      }
    },
    { decorations: (v) => v.links }
  )
}

function projectNames(opts: Options) {
  return (context: CompletionContext): CompletionResult | null => {
    const typed = context.matchBefore(/\[\[[^[\]\n]*/)
    if (!typed) return null
    const options = opts.names().map(
      (label): Completion => ({
        label,
        // inside an existing link the closing brackets are already there
        apply: (view, _completion, from, to) => {
          const closed = view.state.sliceDoc(to, to + 2) === ']]'
          view.dispatch(insertCompletionText(view.state, closed ? label : `${label}]]`, from, to))
        }
      })
    )
    return { from: typed.from + 2, options, validFor: /^[^[\]\n]*$/ }
  }
}

/** `[[Project]]` links: marked, opened with Cmd+click (Ctrl+click), completed after `[[`. */
export function projectLinks(opts: Options): Extension {
  return [
    linkMarks(opts),
    EditorView.domEventHandlers({
      mousedown: (event) => {
        if (!(event.metaKey || event.ctrlKey)) return false
        const link = (event.target as HTMLElement).closest('[data-link]')
        if (!link) return false
        event.preventDefault()
        opts.open(link.getAttribute('data-link') as string)
        return true
      }
    }),
    autocompletion({ override: [projectNames(opts)], icons: false }),
    EditorView.theme({
      '.cm-tooltip': {
        background: 'var(--surface)',
        color: 'var(--text)',
        border: '1px solid var(--border)'
      },
      '.cm-tooltip-autocomplete ul li[aria-selected]': {
        background: 'var(--accent)',
        color: 'var(--accent-text)'
      }
    })
  ]
}
