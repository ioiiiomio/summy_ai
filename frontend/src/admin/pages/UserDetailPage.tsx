import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Ban, ChevronDown, Layers, Play, ShieldCheck, ShieldX, Activity } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { adminError, fetchUser, fetchUserActivity, keys, patchUser } from '../adminApi'
import { ActivityIcon } from '../components/ActivityIcon'
import { Avatar } from '../components/Avatar'
import { JobStatusBadge, LangBadge, ModeBadge, PlanBadge, SubStatusBadge, UserStatusBadge } from '../components/Badges'
import { ChangePlanModal } from '../components/ChangePlanModal'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { RevokePlanModal } from '../components/RevokePlanModal'
import { EmptyState, ErrorState } from '../components/States'
import {
  ACTIVITY_TYPES, activityTypeLabel, describeActivity, extendExpiryValue, fmtDate, fmtDateTime, fmtDuration, fmtNum, roleLabel,
} from '../utils'

export default function UserDetailPage() {
  const { t } = useTranslation()
  const { id = '' } = useParams()
  const { user: me } = useAuth()
  const qc = useQueryClient()
  const [type, setType] = useState('')
  const [modal, setModal] = useState<'change' | 'extend' | 'revoke' | null>(null)
  const [confirm, setConfirm] = useState<'block' | 'role' | null>(null)

  const detail = useQuery({ queryKey: ['admin', 'user', id], queryFn: () => fetchUser(id) })
  const activity = useInfiniteQuery({
    queryKey: ['admin', 'activity', id, type],
    queryFn: ({ pageParam }) => fetchUserActivity(id, { type: type || undefined, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.pages ? last.page + 1 : undefined),
  })

  const patch = useMutation({
    mutationFn: (body: Parameters<typeof patchUser>[1]) => patchUser(id, body),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: keys.all })
      setConfirm(null)
    },
  })

  const back = (
    <nav className="adm-crumbs" aria-label={t('admin.detail.breadcrumb')}>
      <Link to="/admin/users" className="adm-icon-btn" aria-label={t('admin.detail.backToUsers')}><ArrowLeft size={18} aria-hidden /></Link>
      <Link to="/admin/users">{t('admin.nav.users')}</Link><span aria-hidden>/</span><span aria-current="page">{t('admin.detail.crumb')}</span>
    </nav>
  )

  if (detail.isPending) {
    return (
      <>
        {back}
        <div className="adm-card"><span className="skeleton" style={{ height: 80 }} /></div>
        <div className="adm-detail-grid">
          <div className="adm-stack"><div className="adm-card"><span className="skeleton" style={{ height: 150 }} /></div><div className="adm-card"><span className="skeleton" style={{ height: 150 }} /></div></div>
          <div className="adm-stack"><div className="adm-card"><span className="skeleton" style={{ height: 300 }} /></div></div>
        </div>
      </>
    )
  }
  if (detail.isError) {
    return (
      <>
        {back}
        <div className="adm-card"><ErrorState message={adminError(detail.error)} onRetry={() => void detail.refetch()} /></div>
      </>
    )
  }

  const u = detail.data
  const isSelf = me?.id === u.id
  const pct = Math.min((u.minutes_used / Math.max(u.plan.monthly_minutes, 1)) * 100, 100)
  const events = activity.data?.pages.flatMap((p) => p.items) ?? []
  const nextRole = u.role === 'admin' ? 'user' : 'admin'
  const blocked = u.status === 'blocked'

  return (
    <>
      {back}

      <section className="adm-card adm-profile" aria-label={t('admin.detail.profile')}>
        <Avatar name={u.name} email={u.email} size={72} />
        <div className="adm-profile-id">
          <h1>{u.name}</h1>
          <span className="muted">{u.email}</span>
        </div>
        <dl className="adm-meta">
          <div><dt>{t('admin.detail.role')}</dt><dd>{roleLabel(u.role)}</dd></div>
          <div><dt>{t('admin.detail.status')}</dt><dd><UserStatusBadge status={u.status} /></dd></div>
          <div><dt>{t('admin.detail.signup')}</dt><dd>{fmtDate(u.created_at)}</dd></div>
          <div><dt>{t('admin.detail.lastLogin')}</dt><dd>{fmtDateTime(u.last_login_at)}</dd></div>
        </dl>
      </section>

      <div className="adm-detail-grid">
        <div className="adm-stack">
          <section className="adm-card" aria-labelledby="cp">
            <div className="adm-card-head"><span className="adm-card-icon" aria-hidden><Layers size={20} /></span><h2 id="cp">{t('admin.detail.currentPlan')}</h2></div>
            <div className="adm-plan-box">
              <div className="adm-plan-main">
                <PlanBadge plan={u.plan} />
                <p>{t('admin.detail.minutesUsed', { used: fmtNum(u.minutes_used), total: fmtNum(u.plan.monthly_minutes) })}</p>
                <div className="adm-usage-row">
                  <div className={`adm-bar-track adm-bar-track--wide${pct >= 90 ? ' is-high' : ''}`} role="progressbar" aria-label={t('admin.common.monthlyUsage')}
                    aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${pct}%` }} /></div>
                  <span className="muted">{Math.round(pct)}%</span>
                </div>
              </div>
              <div className="adm-plan-side">
                <div><span className="muted">{t('admin.detail.expires')}</span><strong>{u.plan_expires_at ? fmtDate(u.plan_expires_at) : t('admin.detail.noExpiry')}</strong></div>
                <div className="adm-plan-btns">
                  <button type="button" className="btn btn-sm" onClick={() => setModal('change')}>{t('admin.detail.changePlan')}</button>
                  <button type="button" className="btn btn-sm btn-lime" onClick={() => setModal('extend')}>{t('admin.detail.extend')}</button>
                  {u.plan.code !== 'free' && (
                    <button type="button" className="btn btn-sm adm-btn-danger-outline" onClick={() => setModal('revoke')}>{t('admin.detail.revoke')}</button>
                  )}
                </div>
              </div>
            </div>
          </section>

          <section className="adm-card" aria-labelledby="sh">
            <div className="adm-card-head"><span className="adm-card-icon" aria-hidden><Layers size={20} /></span><h2 id="sh">{t('admin.detail.history')}</h2></div>
            <div className="table-wrap adm-flat">
              <table className="table">
                <thead>
                  <tr>
                    <th scope="col">{t('admin.detail.col.plan')}</th><th scope="col">{t('admin.detail.col.start')}</th>
                    <th scope="col">{t('admin.detail.col.end')}</th><th scope="col">{t('admin.detail.col.assignedBy')}</th>
                    <th scope="col">{t('admin.detail.col.status')}</th>
                  </tr>
                </thead>
                <tbody>
                  {u.subscriptions.map((s) => (
                    <tr key={s.id}>
                      <td><PlanBadge plan={s.plan} /></td>
                      <td>{fmtDate(s.started_at)}</td>
                      <td>{s.expires_at ? fmtDate(s.expires_at) : '—'}</td>
                      <td title={s.note ?? undefined}>
                        {s.assigned_by_email ?? t('admin.common.system')}
                        {s.note && <small className="adm-sub-note adm-ellipsis">{s.note}</small>}
                      </td>
                      <td><SubStatusBadge sub={s} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="adm-card" aria-labelledby="rj">
            <div className="adm-card-head"><span className="adm-card-icon" aria-hidden><Play size={20} /></span><h2 id="rj">{t('admin.detail.recentJobs')}</h2></div>
            {u.recent_jobs.length === 0 ? (
              <EmptyState icon={<Play size={22} />} title={t('admin.detail.noJobs')} />
            ) : (
              <div className="table-wrap adm-flat">
                <table className="table">
                  <thead>
                    <tr>
                      <th scope="col">{t('admin.detail.col.title')}</th><th scope="col">{t('admin.detail.col.language')}</th>
                      <th scope="col">{t('admin.detail.col.duration')}</th><th scope="col">{t('admin.detail.col.mode')}</th>
                      <th scope="col">{t('admin.detail.col.status')}</th><th scope="col">{t('admin.detail.col.date')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {u.recent_jobs.map((j) => (
                      <tr key={j.id}>
                        <td className="adm-job-title">
                          <Link to={`/jobs/${j.id}`}><strong>{j.title}</strong></Link>
                          {j.status === 'failed' && j.error && <small className="adm-job-error">{t('admin.common.error', { error: j.error })}</small>}
                        </td>
                        <td><LangBadge lang={j.lang} /></td>
                        <td>{fmtDuration(j.duration_sec)}</td>
                        <td><ModeBadge mode={j.mode} /></td>
                        <td><JobStatusBadge job={j} /></td>
                        <td className="muted">{fmtDateTime(j.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <div className="adm-stack">
          <section className="adm-card" aria-labelledby="at">
            <div className="adm-card-head">
              <span className="adm-card-icon" aria-hidden><Activity size={20} /></span>
              <h2 id="at">{t('admin.detail.timeline')}</h2>
              <div className="spacer" />
              <label className="adm-filter adm-filter-compact">
                <select value={type} onChange={(e) => setType(e.target.value)} aria-label={t('admin.detail.filterActivity')}>
                  <option value="">{t('admin.detail.allActivities')}</option>
                  {ACTIVITY_TYPES.map((a) => <option key={a} value={a}>{activityTypeLabel(a)}</option>)}
                </select>
              </label>
            </div>
            {activity.isPending ? (
              <span className="skeleton" style={{ height: 220 }} />
            ) : activity.isError ? (
              <ErrorState message={adminError(activity.error)} onRetry={() => void activity.refetch()} />
            ) : events.length === 0 ? (
              <EmptyState icon={<Activity size={22} />} title={t('admin.detail.noActivity')} text={type ? t('admin.detail.noActivityType') : undefined} />
            ) : (
              <>
                <ul className="adm-timeline">
                  {events.map((e) => {
                    const d = describeActivity(e)
                    return (
                      <li key={e.id}>
                        <ActivityIcon kind={d.kind} />
                        <div className="adm-activity-main">
                          <strong>{d.title}</strong>
                          {d.detail && <span className="muted adm-ellipsis">{d.detail}</span>}
                        </div>
                        <time className="faint" dateTime={e.created_at}>{fmtDateTime(e.created_at)}</time>
                      </li>
                    )
                  })}
                </ul>
                {activity.hasNextPage && (
                  <div style={{ textAlign: 'center', marginTop: 12 }}>
                    <button type="button" className="btn btn-sm" onClick={() => void activity.fetchNextPage()} disabled={activity.isFetchingNextPage}>
                      {activity.isFetchingNextPage ? t('admin.detail.loadingMore') : <>{t('admin.detail.showMore')}<ChevronDown size={16} aria-hidden /></>}
                    </button>
                  </div>
                )}
              </>
            )}
          </section>

          <section className="adm-card adm-danger" aria-labelledby="dz">
            <div className="adm-card-head"><span className="adm-card-icon adm-tone-red" aria-hidden><ShieldX size={20} /></span><h2 id="dz">{t('admin.detail.danger')}</h2></div>
            <div className="adm-danger-row">
              <p className="muted">{t(blocked ? 'admin.detail.blockedText' : 'admin.detail.blockText')}</p>
              <button
                type="button" className={`btn ${blocked ? '' : 'btn-danger'}`} onClick={() => setConfirm('block')}
                disabled={isSelf && !blocked} title={isSelf ? t('admin.detail.cantBlockSelf') : undefined}
              >
                {blocked ? <ShieldCheck size={18} aria-hidden /> : <Ban size={18} aria-hidden />}
                {t(blocked ? 'admin.detail.unblockUser' : 'admin.detail.blockUser')}
              </button>
            </div>
            <div className="adm-danger-row">
              <p className="muted">{t('admin.detail.roleLabel')} <strong>{roleLabel(u.role)}</strong>. {t('admin.detail.roleHint')}</p>
              <button type="button" className="btn" onClick={() => setConfirm('role')} disabled={isSelf} title={isSelf ? t('admin.detail.cantChangeRole') : undefined}>
                {t(u.role === 'admin' ? 'admin.detail.makeUser' : 'admin.detail.makeAdmin')}
              </button>
            </div>
          </section>
        </div>
      </div>

      {modal === 'revoke' && (
        <RevokePlanModal
          user={{ id: u.id, name: u.name, email: u.email }} planName={u.plan.name} expiresAt={u.plan_expires_at}
          onClose={() => setModal(null)}
        />
      )}
      {(modal === 'change' || modal === 'extend') && (
        <ChangePlanModal
          user={{ id: u.id, name: u.name, email: u.email }}
          title={t(modal === 'extend' ? 'admin.detail.extendTitle' : 'admin.changePlan.title')}
          initialPlan={u.plan.code}
          initialExpiry={modal === 'extend' ? extendExpiryValue(u.plan_expires_at) : undefined}
          onClose={() => setModal(null)}
        />
      )}
      {confirm === 'block' && (
        <ConfirmDialog
          title={t(blocked ? 'admin.users.unblockTitle' : 'admin.users.blockTitle')}
          message={t(blocked ? 'admin.detail.unblockMessage' : 'admin.users.blockMessage', { name: u.name })}
          confirmLabel={t(blocked ? 'admin.users.unblockConfirm' : 'admin.users.blockConfirm')} danger={!blocked} busy={patch.isPending}
          error={patch.isError ? adminError(patch.error) : null}
          onConfirm={() => patch.mutate({ status: blocked ? 'active' : 'blocked' })}
          onClose={() => { patch.reset(); setConfirm(null) }}
        />
      )}
      {confirm === 'role' && (
        <ConfirmDialog
          title={t(nextRole === 'admin' ? 'admin.detail.makeAdminTitle' : 'admin.detail.makeUserTitle')}
          message={t(nextRole === 'admin' ? 'admin.detail.makeAdminMessage' : 'admin.detail.makeUserMessage', { name: u.name })}
          confirmLabel={t('admin.common.confirm')} busy={patch.isPending} error={patch.isError ? adminError(patch.error) : null}
          onConfirm={() => patch.mutate({ role: nextRole })}
          onClose={() => { patch.reset(); setConfirm(null) }}
        />
      )}
    </>
  )
}
