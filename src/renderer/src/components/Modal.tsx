import { useEffect, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'

export function Modal({
  title,
  onClose,
  children
}: {
  title: string
  onClose: () => void
  children: ReactNode
}): React.JSX.Element {
  const { t } = useTranslation()
  useEffect(() => {
    const onEscapeKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onEscapeKey)
    return () => document.removeEventListener('keydown', onEscapeKey)
  }, [onClose])

  return (
    <div className="modal-backdrop">
      <button
        type="button"
        className="modal-dismiss"
        aria-label={t('common.close')}
        tabIndex={-1}
        onMouseDown={onClose}
      />
      <div className="modal" role="dialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  )
}
