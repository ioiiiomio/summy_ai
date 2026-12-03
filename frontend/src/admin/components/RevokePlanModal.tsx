import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { adminError, keys, revokeSubscription } from '../adminApi'
import { fmtDate } from '../utils'
import type { PlanTarget } from './ChangePlanModal'
import { Modal } from './Modal'

/** Admin takes a paid plan away right now (POST /api/admin/users/{id}/subscription/revoke). */
export function RevokePlanModal({
  user, planName, expiresAt, onClose,
}: {
  user: PlanTarget
  /** name of the paid plan being revoked, e.g. "Pro" */
  planName: string
  expiresAt: string | null
  onClose: () => void
}) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const id = useId()
  const [note, setNote] = useState('')
  const who = user.name || user.email

  const revoke = useMutation({
    mutationFn: () => revokeSubscription(user.id, note.trim() || null),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: keys.all })
      onClose()
    },
  })

  return (
    <Modal title={t('admin.revoke.title', { plan: planName })} onClose={onClose} maxWidth={480}>
      <p className="muted adm-modal-sub">
        {expiresAt
          ? t('admin.revoke.bodyUntil', { who, plan: planName, date: fmtDate(expiresAt) })
          : t('admin.revoke.body', { who, plan: planName })}{' '}
        {t('admin.revoke.keep')}
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          revoke.mutate()
        }}
      >
        <div className="field" style={{ marginTop: 16 }}>
          <label htmlFor={`${id}-note`}>{t('admin.revoke.reason')} <span className="faint">{t('admin.common.optional')}</span></label>
          <textarea
            id={`${id}-note`} className="textarea" value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)}
            placeholder={t('admin.revoke.reasonPlaceholder')}
          />
          <span className="faint" style={{ fontSize: 13 }}>{t('admin.revoke.saved')}</span>
        </div>

        {revoke.isError && <p className="alert alert-danger" role="alert" style={{ marginTop: 14 }}>{adminError(revoke.error)}</p>}

        <div className="adm-modal-actions">
          <button type="button" className="btn" onClick={onClose} disabled={revoke.isPending}>{t('admin.common.cancel')}</button>
          <button type="submit" className="btn adm-btn-danger-solid" disabled={revoke.isPending} data-autofocus>
            {revoke.isPending ? t('admin.revoke.revoking') : t('admin.revoke.confirm', { plan: planName })}
          </button>
        </div>
      </form>
    </Modal>
  )
}
