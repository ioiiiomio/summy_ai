import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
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
    <Modal title={`Revoke ${planName}?`} onClose={onClose} maxWidth={480}>
      <p className="muted adm-modal-sub">
        {who} loses {planName} immediately{expiresAt ? ` (it was valid until ${fmtDate(expiresAt)})` : ''} and moves to the Free plan.
        Their recordings stay; Free limits apply to new uploads.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          revoke.mutate()
        }}
      >
        <div className="field" style={{ marginTop: 16 }}>
          <label htmlFor={`${id}-note`}>Reason <span className="faint">(optional)</span></label>
          <textarea
            id={`${id}-note`} className="textarea" value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)}
            placeholder="E.g., trial ended, account shared, refund."
          />
          <span className="faint" style={{ fontSize: 13 }}>Saved in the subscription history and the activity log.</span>
        </div>

        {revoke.isError && <p className="alert alert-danger" role="alert" style={{ marginTop: 14 }}>{adminError(revoke.error)}</p>}

        <div className="adm-modal-actions">
          <button type="button" className="btn" onClick={onClose} disabled={revoke.isPending}>Cancel</button>
          <button type="submit" className="btn adm-btn-danger-solid" disabled={revoke.isPending} data-autofocus>
            {revoke.isPending ? 'Revoking…' : `Revoke ${planName}`}
          </button>
        </div>
      </form>
    </Modal>
  )
}
