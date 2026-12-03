import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarDays } from 'lucide-react'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { adminError, assignSubscription, fetchPlans, keys } from '../adminApi'
import { dateInputValue, endOfDayISO, isFutureDay } from '../utils'
import { Modal } from './Modal'

export interface PlanTarget {
  id: string
  name: string
  email: string
}

/** Admin assigns a plan with an optional expiry date and note (POST /api/admin/users/{id}/subscription). */
export function ChangePlanModal({
  user, initialPlan, initialExpiry, title, onClose,
}: {
  user: PlanTarget
  /** plan code to pre-select (defaults to "pro") */
  initialPlan?: string
  /** YYYY-MM-DD to pre-fill (used by "Extend") */
  initialExpiry?: string
  title?: string
  onClose: () => void
}) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const ids = useId()
  const plans = useQuery({ queryKey: keys.plans, queryFn: fetchPlans, staleTime: 5 * 60_000 })
  const [plan, setPlan] = useState(initialPlan ?? 'pro')
  // null = "not touched": Pro then defaults to +30 days, Free to no expiry
  const [expiry, setExpiry] = useState<string | null>(initialExpiry ?? null)
  const [note, setNote] = useState('')

  const effective = expiry ?? (plan === 'pro' ? dateInputValue(30) : '')
  const pastDate = effective !== '' && !isFutureDay(effective)

  const save = useMutation({
    mutationFn: () =>
      assignSubscription(user.id, { plan, expires_at: effective ? endOfDayISO(effective) : null, note: note.trim() || null }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: keys.all })
      onClose()
    },
  })

  return (
    <Modal title={title ?? t('admin.changePlan.title')} subtitle={t('admin.changePlan.subtitle', { name: user.name || user.email })} onClose={onClose}>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (!pastDate) save.mutate()
        }}
      >
        <fieldset className="adm-plan-cards">
          <legend className="sr-only">{t('admin.changePlan.legend')}</legend>
          {plans.isPending && <span className="skeleton" style={{ height: 64, gridColumn: '1 / -1' }} />}
          {plans.isError && <p className="alert alert-danger" role="alert" style={{ gridColumn: '1 / -1' }}>{adminError(plans.error)}</p>}
          {plans.data?.map((p) => (
            <label key={p.code} className={`adm-plan-card${plan === p.code ? ' is-selected' : ''}`}>
              <input type="radio" name={`${ids}-plan`} value={p.code} checked={plan === p.code} onChange={() => setPlan(p.code)} />
              <span className="adm-radio" aria-hidden />
              <span>
                <strong>{p.name}</strong>
                <small>{t('admin.changePlan.upTo', { count: p.monthly_minutes })}</small>
              </span>
            </label>
          ))}
        </fieldset>

        <div className="field" style={{ marginTop: 18 }}>
          <label htmlFor={`${ids}-exp`}>{t('admin.changePlan.expiry')}</label>
          <div className="adm-input-icon">
            <CalendarDays size={18} aria-hidden />
            <input
              id={`${ids}-exp`} className="input" type="date" value={effective} min={dateInputValue(0)}
              onChange={(e) => setExpiry(e.target.value)} aria-invalid={pastDate}
            />
          </div>
          {pastDate ? (
            <span className="field-error" role="alert">{t('admin.changePlan.pastDate')}</span>
          ) : (
            <span className="faint" style={{ fontSize: 13 }}>
              {effective ? t('admin.changePlan.fallback') : t('admin.changePlan.noExpiry')}
            </span>
          )}
        </div>

        <div className="field" style={{ marginTop: 14 }}>
          <label htmlFor={`${ids}-note`}>{t('admin.changePlan.note')} <span className="faint">{t('admin.common.optional')}</span></label>
          <textarea
            id={`${ids}-note`} className="textarea" value={note} maxLength={1000} onChange={(e) => setNote(e.target.value)}
            placeholder={t('admin.changePlan.notePlaceholder')}
          />
        </div>

        {save.isError && <p className="alert alert-danger" role="alert" style={{ marginTop: 14 }}>{adminError(save.error)}</p>}

        <div className="adm-modal-actions">
          <button type="button" className="btn" onClick={onClose} disabled={save.isPending}>{t('admin.common.cancel')}</button>
          <button type="submit" className="btn btn-primary" disabled={save.isPending || plans.isPending || pastDate}>
            {save.isPending ? t('admin.common.saving') : t('admin.common.confirm')}
          </button>
        </div>
      </form>
    </Modal>
  )
}
