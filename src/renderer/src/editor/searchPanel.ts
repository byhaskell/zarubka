import {
  closeSearchPanel,
  findNext,
  findPrevious,
  getSearchQuery,
  openSearchPanel,
  replaceAll,
  replaceNext,
  SearchQuery,
  search,
  searchKeymap,
  setSearchQuery
} from '@codemirror/search'
import { type Extension, StateEffect, StateField } from '@codemirror/state'
import {
  type EditorView,
  keymap,
  type Panel,
  runScopeHandlers,
  type ViewUpdate
} from '@codemirror/view'

const setReplacing = StateEffect.define<boolean>()

/** Whether the panel shows the replace row: Mod-f opens the search alone, the replace keys both. */
const replacing = StateField.define<boolean>({
  create: () => false,
  update: (value, tr) => {
    for (const e of tr.effects) if (e.is(setReplacing)) return e.value
    return value
  }
})

const open =
  (withReplace: boolean) =>
  (view: EditorView): boolean => {
    view.dispatch({ effects: setReplacing.of(withReplace) })
    return openSearchPanel(view)
  }

function textField(name: string, label: string, value: string): HTMLInputElement {
  const input = document.createElement('input')
  input.type = 'text'
  input.name = name
  input.value = value
  input.placeholder = label
  input.setAttribute('aria-label', label)
  return input
}

function button(text: string, label: string, onClick: () => void): HTMLButtonElement {
  const b = document.createElement('button')
  b.type = 'button'
  b.textContent = text
  b.title = label
  b.setAttribute('aria-label', label)
  b.addEventListener('click', onClick)
  return b
}

function row(...children: HTMLElement[]): HTMLElement {
  const div = document.createElement('div')
  div.className = 'zr-search-row'
  div.append(...children)
  return div
}

class FindPanel implements Panel {
  readonly dom: HTMLElement
  readonly top = true
  private query: SearchQuery
  private readonly findField: HTMLInputElement
  private readonly replaceField: HTMLInputElement
  private readonly matchCase: HTMLButtonElement
  private readonly regexp: HTMLButtonElement
  private readonly wholeWord: HTMLButtonElement
  private readonly replaceRow: HTMLElement

  constructor(private readonly view: EditorView) {
    const phrase = (p: string): string => view.state.phrase(p)
    this.query = getSearchQuery(view.state)
    this.findField = textField('search', phrase('Find'), this.query.search)
    // openSearchPanel focuses this field when the panel is already open
    this.findField.setAttribute('main-field', 'true')
    this.replaceField = textField('replace', phrase('Replace'), this.query.replace)
    for (const field of [this.findField, this.replaceField])
      field.addEventListener('input', () => this.commit())
    this.matchCase = this.toggle('Aa', phrase('match case'))
    this.regexp = this.toggle('.*', phrase('regexp'))
    this.wholeWord = this.toggle('ab', phrase('by word'))
    this.showToggles()

    const close = button('×', phrase('close'), () => closeSearchPanel(view))
    close.classList.add('zr-search-close')
    this.replaceRow = row(
      this.replaceField,
      button(phrase('replace'), phrase('replace'), () => replaceNext(view)),
      button(phrase('replace all'), phrase('replace all'), () => replaceAll(view))
    )
    this.replaceRow.hidden = !view.state.field(replacing)
    this.dom = document.createElement('div')
    this.dom.className = 'zr-search'
    this.dom.addEventListener('keydown', (e) => this.keydown(e))
    this.dom.append(
      row(
        this.findField,
        this.matchCase,
        this.regexp,
        this.wholeWord,
        button('↑', phrase('previous'), () => findPrevious(view)),
        button('↓', phrase('next'), () => findNext(view)),
        close
      ),
      this.replaceRow
    )
  }

  private toggle(text: string, label: string): HTMLButtonElement {
    const b = button(text, label, () => {
      b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'))
      this.commit()
    })
    b.classList.add('zr-search-toggle')
    return b
  }

  private showToggles(): void {
    this.matchCase.setAttribute('aria-pressed', String(this.query.caseSensitive))
    this.regexp.setAttribute('aria-pressed', String(this.query.regexp))
    this.wholeWord.setAttribute('aria-pressed', String(this.query.wholeWord))
  }

  private commit(): void {
    const pressed = (b: HTMLButtonElement): boolean => b.getAttribute('aria-pressed') === 'true'
    const query = new SearchQuery({
      search: this.findField.value,
      replace: this.replaceField.value,
      caseSensitive: pressed(this.matchCase),
      regexp: pressed(this.regexp),
      wholeWord: pressed(this.wholeWord)
    })
    this.query = query
    this.view.dispatch({ effects: setSearchQuery.of(query) })
  }

  private keydown(e: KeyboardEvent): void {
    if (runScopeHandlers(this.view, e, 'search-panel')) e.preventDefault()
    else if (e.key === 'Enter' && e.target === this.findField) {
      e.preventDefault()
      ;(e.shiftKey ? findPrevious : findNext)(this.view)
    } else if (e.key === 'Enter' && e.target === this.replaceField) {
      e.preventDefault()
      replaceNext(this.view)
    }
  }

  update(u: ViewUpdate): void {
    for (const tr of u.transactions)
      for (const e of tr.effects) {
        if (e.is(setReplacing)) this.replaceRow.hidden = !e.value
        if (e.is(setSearchQuery) && !e.value.eq(this.query)) {
          this.query = e.value
          this.findField.value = e.value.search
          this.replaceField.value = e.value.replace
          this.showToggles()
        }
      }
  }

  mount(): void {
    this.findField.focus()
    this.findField.select()
  }
}

/** Mod-f finds; Mod-Alt-f on macOS (Ctrl-h elsewhere) also shows the replace row. */
export function findAndReplace(): Extension {
  return [
    replacing,
    search({ top: true, createPanel: (view) => new FindPanel(view) }),
    keymap.of([
      { key: 'Mod-f', run: open(false), scope: 'editor search-panel' },
      { key: 'Ctrl-h', mac: 'Mod-Alt-f', run: open(true), scope: 'editor search-panel' },
      ...searchKeymap.filter((binding) => binding.key !== 'Mod-f')
    ])
  ]
}
