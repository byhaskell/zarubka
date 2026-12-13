import qrcode from 'qrcode-generator'
import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'

// the library keeps one byte per character, which breaks Cyrillic
qrcode.stringToBytes = (s) => Array.from(new TextEncoder().encode(s))

const SHOW_MS = 60_000
const QUIET = 4

function modulesPath(text: string): { size: number; d: string } {
  const qr = qrcode(0, 'M')
  qr.addData(text, 'Byte')
  qr.make()
  const size = qr.getModuleCount()
  let d = ''
  for (let r = 0; r < size; r++)
    for (let c = 0; c < size; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`
  return { size, d }
}

/** A secret as a QR code for a phone; closes by itself after a minute. */
export function QrOverlay({
  value,
  onClose
}: {
  value: string
  onClose: () => void
}): React.JSX.Element {
  const { t } = useTranslation()
  useEffect(() => {
    const onEscapeKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onEscapeKey)
    const timer = setTimeout(onClose, SHOW_MS)
    return () => {
      document.removeEventListener('keydown', onEscapeKey)
      clearTimeout(timer)
    }
  }, [onClose])

  const { size, d } = modulesPath(value)
  const box = size + QUIET * 2
  return (
    <button type="button" className="qr-overlay" aria-label={t('qr.close')} onClick={onClose}>
      <svg
        viewBox={`${-QUIET} ${-QUIET} ${box} ${box}`}
        shapeRendering="crispEdges"
        aria-hidden="true"
      >
        <rect x={-QUIET} y={-QUIET} width={box} height={box} fill="#fff" />
        <path d={d} fill="#000" />
      </svg>
    </button>
  )
}
