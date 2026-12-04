import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'

export function ImageOverlay({
  src,
  onClose
}: {
  src: string
  onClose: () => void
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
    <button type="button" className="image-overlay" aria-label={t('image.close')} onClick={onClose}>
      <img src={src} alt="" />
    </button>
  )
}
