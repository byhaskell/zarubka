import { useTranslation } from 'react-i18next'
import { focusOnMount } from '../focusOnMount'
import { Modal } from './Modal'

type Props = {
  question: string
  confirmLabel: string
  onConfirm: () => void
  onCancel: () => void
}

/** Stands in for window.confirm, whose buttons follow the system language, not the app's. */
export function ConfirmDialog({
  question,
  confirmLabel,
  onConfirm,
  onCancel
}: Props): React.JSX.Element {
  const { t } = useTranslation()
  return (
    <Modal title={question} onClose={onCancel}>
      <div className="row end">
        <button type="button" onClick={onCancel}>
          {t('common.cancel')}
        </button>
        <button type="button" className="primary" ref={focusOnMount} onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </Modal>
  )
}
