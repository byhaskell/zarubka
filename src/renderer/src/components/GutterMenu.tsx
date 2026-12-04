import { useEffect, useRef, useState } from 'react'
import { MAX_TAG_CHARS, type TagStyle } from '../../../shared/types'
import { tagStyle } from '../view'
import { focusOnMount } from '../focusOnMount'
import { useTranslation } from 'react-i18next'

const TAG_NAME = /^\p{L}[\p{L}\p{N}_-]*$/u

type Props = {
  x: number
  y: number
  tags: string[]
  lineTags: string[]
  /** Tags of this line that have another block further on. */
  nextTags: string[]
  styles: TagStyle[]
  onTask: () => void
  onTag: (tag: string) => void
  onNext: (tag: string) => void
  onPassword: () => void
  onClose: () => void
}

export function GutterMenu(props: Props): React.JSX.Element {
  const { t } = useTranslation()
  const ref = useRef<HTMLDivElement>(null)
  const [newTag, setNewTag] = useState<string | null>(null)
  const { onClose } = props

  useEffect(() => {
    const outside = (e: MouseEvent): void => {
      if (!ref.current?.contains(e.target as Node)) onClose()
    }
    const onEscapeKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    // the mousedown that opened the menu is still bubbling; listen from the next event on
    const timer = window.setTimeout(() => document.addEventListener('mousedown', outside))
    document.addEventListener('keydown', onEscapeKey)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('mousedown', outside)
      document.removeEventListener('keydown', onEscapeKey)
    }
  }, [onClose])

  const valid = newTag !== null && TAG_NAME.test(newTag.trim())

  return (
    <div
      ref={ref}
      className="gutter-menu"
      role="menu"
      style={{ left: props.x, top: Math.min(props.y, window.innerHeight - 320) }}
    >
      <button type="button" role="menuitem" onClick={props.onTask}>
        <span className="tag-icon">☐</span>
        {t('gutter.task')}
      </button>
      {props.tags.map((tag) => {
        const style = tagStyle(props.styles, tag)
        const on = props.lineTags.includes(tag)
        return (
          <button
            type="button"
            key={tag}
            role="menuitemcheckbox"
            aria-checked={on}
            className={on ? 'on' : ''}
            onClick={() => props.onTag(tag)}
          >
            <span className="tag-icon" style={{ color: style.color || undefined }}>
              {style.icon}
            </span>
            {tag}
            {on && <span className="count">{t('gutter.remove')}</span>}
          </button>
        )
      })}
      {props.nextTags.map((tag) => (
        <button type="button" key={`next-${tag}`} role="menuitem" onClick={() => props.onNext(tag)}>
          <span className="tag-icon">↓</span>
          {t('gutter.next', { tag })}
        </button>
      ))}
      <button type="button" role="menuitem" onClick={props.onPassword}>
        <span className="tag-icon">🔑</span>
        {t('gutter.password')}
      </button>
      {newTag === null ? (
        <button type="button" role="menuitem" onClick={() => setNewTag('')}>
          <span className="tag-icon">+</span>
          {t('gutter.newTag')}
        </button>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault()
            if (valid) props.onTag(newTag.trim().toLowerCase())
          }}
        >
          <input
            type="text"
            ref={focusOnMount}
            placeholder={t('gutter.tagName')}
            maxLength={MAX_TAG_CHARS}
            value={newTag}
            onChange={(e) => setNewTag(e.target.value)}
          />
          {newTag && !valid && <p className="hint">{t('gutter.tagRule')}</p>}
        </form>
      )}
    </div>
  )
}
