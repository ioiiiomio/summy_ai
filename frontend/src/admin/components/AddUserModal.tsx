import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { adminError, createUser, fetchPlans, keys } from '../adminApi'
import { Modal } from './Modal'

/** Admin creates an account (POST /api/admin/users). */
export function AddUserModal({ onClose, onCreated }: { onClose: () => void; onCreated?: (id: string) => void }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const ids = useId()
  const plans = useQuery({ queryKey: keys.plans, queryFn: fetchPlans, staleTime: 5 * 60_000 })
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'user' as 'user' | 'admin', plan: 'free' })
  const set = <K extends keyof typeof form>(k: K, v: (typeof form)[K]) => setForm((f) => ({ ...f, [k]: v }))

  const create = useMutation({
    mutationFn: () => createUser({ ...form, name: form.name.trim(), email: form.email.trim() }),
    onSuccess: async (u) => {
      await qc.invalidateQueries({ queryKey: keys.all })
      onCreated?.(u.id)
      onClose()
    },
  })

  return (
    <Modal title={t('admin.addUser.title')} subtitle={t('admin.addUser.subtitle')} onClose={onClose}>
      <form
        className="adm-form"
        onSubmit={(e) => {
          e.preventDefault()
          create.mutate()
        }}
      >
        <div className="field">
          <label htmlFor={`${ids}-name`}>{t('admin.addUser.name')}</label>
          <input id={`${ids}-name`} className="input" required maxLength={200} value={form.name} onChange={(e) => set('name', e.target.value)} data-autofocus />
        </div>
        <div className="field">
          <label htmlFor={`${ids}-email`}>{t('admin.addUser.email')}</label>
          <input id={`${ids}-email`} className="input" type="email" required value={form.email} onChange={(e) => set('email', e.target.value)} />
        </div>
        <div className="field">
          <label htmlFor={`${ids}-pw`}>{t('admin.addUser.password')} <span className="faint">{t('admin.addUser.passwordHint')}</span></label>
          <input id={`${ids}-pw`} className="input" type="password" required minLength={8} maxLength={128} autoComplete="new-password" value={form.password} onChange={(e) => set('password', e.target.value)} />
        </div>
        <div className="adm-form-row">
          <div className="field">
            <label htmlFor={`${ids}-plan`}>{t('admin.addUser.plan')}</label>
            <select id={`${ids}-plan`} className="select" value={form.plan} onChange={(e) => set('plan', e.target.value)}>
              {(plans.data ?? [{ code: 'free', name: 'Free' }]).map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor={`${ids}-role`}>{t('admin.addUser.role')}</label>
            <select id={`${ids}-role`} className="select" value={form.role} onChange={(e) => set('role', e.target.value as 'user' | 'admin')}>
              <option value="user">{t('admin.roles.user')}</option>
              <option value="admin">{t('admin.roles.admin')}</option>
            </select>
          </div>
        </div>
        {create.isError && <p className="alert alert-danger" role="alert">{adminError(create.error)}</p>}
        <div className="adm-modal-actions">
          <button type="button" className="btn" onClick={onClose} disabled={create.isPending}>{t('admin.common.cancel')}</button>
          <button type="submit" className="btn btn-primary" disabled={create.isPending}>{create.isPending ? t('admin.addUser.creating') : t('admin.addUser.create')}</button>
        </div>
      </form>
    </Modal>
  )
}
