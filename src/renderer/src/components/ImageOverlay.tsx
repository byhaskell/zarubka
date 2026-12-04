import { useEffect } from 'react'

export function ImageOverlay({
  src,
  onClose
}: {
  src: string
  onClose: () => void
}): React.JSX.Element {
  useEffect(() => {
    const onEscapeKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onEscapeKey)
    return () => document.removeEventListener('keydown', onEscapeKey)
  }, [onClose])

  return (
    <button type="button" className="image-overlay" aria-label="Закрити картинку" onClick={onClose}>
      <img src={src} alt="" />
    </button>
  )
}
