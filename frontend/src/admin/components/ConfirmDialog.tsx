import { useTranslation } from 'react-i18next'
import { Modal } from './Modal'

export function ConfirmDialog({
  title, message, confirmLabel, danger = false, busy = false, error, onConfirm, onClose,
}: {
  title: string
  message: string
  confirmLabel?: string
  danger?: boolean
  busy?: boolean
  error?: string | null
  onConfirm: () => void
  onClose: () => void
}) {
  const { t } = useTranslation()
  return (
    <Modal title={title} onClose={onClose} maxWidth={440}>
      <p className="muted adm-modal-sub">{message}</p>
      {error && <p className="alert alert-danger" role="alert" style={{ marginTop: 12 }}>{error}</p>}
      <div className="adm-modal-actions">
        <button type="button" className="btn" onClick={onClose} disabled={busy}>{t('admin.common.cancel')}</button>
        <button type="button" className={`btn ${danger ? 'adm-btn-danger-solid' : 'btn-primary'}`} onClick={onConfirm} disabled={busy} data-autofocus>
          {busy ? t('admin.common.working') : (confirmLabel ?? t('admin.common.confirm'))}
        </button>
      </div>
    </Modal>
  )
}
