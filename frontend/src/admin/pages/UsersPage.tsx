import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Ban, CircleMinus, Crown, Eye, Search, ShieldCheck, UserPlus, Users } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router-dom'
import { adminError, fetchPlans, fetchUsers, keys, PAGE_SIZE, patchUser, type UserRow } from '../adminApi'
import { AddUserModal } from '../components/AddUserModal'
import { Avatar } from '../components/Avatar'
import { PlanBadge, UserStatusBadge } from '../components/Badges'
import { ChangePlanModal } from '../components/ChangePlanModal'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Pagination } from '../components/Pagination'
import { RevokePlanModal } from '../components/RevokePlanModal'
import { RowMenu } from '../components/RowMenu'
import { EmptyState, ErrorState, TableSkeleton } from '../components/States'
import { useParam, usePage, useSearchInput } from '../hooks'
import { fmtDate, fmtNum, lastActive } from '../utils'

export default function UsersPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [searchInput, setSearchInput] = useSearchInput('q')
  const [q] = useParam('q')
  const [plan, setPlan] = useParam('plan')
  const [status, setStatus] = useParam('status')
  const [page, setPage] = usePage()
  const [planUser, setPlanUser] = useState<UserRow | null>(null)
  const [blockUser, setBlockUser] = useState<UserRow | null>(null)
  const [revokeUser, setRevokeUser] = useState<UserRow | null>(null)
  const [adding, setAdding] = useState(false)

  const plans = useQuery({ queryKey: keys.plans, queryFn: fetchPlans, staleTime: 5 * 60_000 })
  const params = { q: q || undefined, plan: plan || undefined, status: status || undefined, page }
  const users = useQuery({
    queryKey: ['admin', 'users', params],
    queryFn: () => fetchUsers(params),
    placeholderData: keepPreviousData,
  })

  const toggleBlock = useMutation({
    mutationFn: (u: UserRow) => patchUser(u.id, { status: u.status === 'blocked' ? 'active' : 'blocked' }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: keys.all })
      setBlockUser(null)
    },
  })

  const data = users.data
  const filtered = !!(q || plan || status)

  return (
    <>
      <div className="adm-page-head">
        <div>
          <h1>{t('admin.users.title')} {data && <span className="adm-count">{fmtNum(data.total)}</span>}</h1>
          <p className="muted">{t('admin.users.subtitle')}</p>
        </div>
      </div>

      <div className="adm-filters">
        <div className="adm-filter-search">
          <Search size={18} aria-hidden />
          <input
            type="search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t('admin.common.searchNameEmail')} aria-label={t('admin.users.searchLabel')}
          />
        </div>
        <label className="adm-filter">
          <span>{t('admin.common.planFilter')}</span>
          <select value={plan} onChange={(e) => setPlan(e.target.value)} aria-label={t('admin.common.filterPlan')}>
            <option value="">{t('admin.common.all')}</option>
            {plans.data?.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
          </select>
        </label>
        <label className="adm-filter">
          <span>{t('admin.common.statusFilter')}</span>
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t('admin.common.filterStatus')}>
            <option value="">{t('admin.common.all')}</option>
            <option value="active">{t('admin.status.active')}</option>
            <option value="blocked">{t('admin.status.blocked')}</option>
          </select>
        </label>
        <div className="spacer" />
        <button type="button" className="btn btn-lime" onClick={() => setAdding(true)}>
          <UserPlus size={18} aria-hidden />{t('admin.users.add')}
        </button>
      </div>

      {users.isError ? (
        <div className="adm-card"><ErrorState message={adminError(users.error)} onRetry={() => void users.refetch()} /></div>
      ) : users.isPending ? (
        <div className="adm-card"><TableSkeleton rows={8} cols={7} /></div>
      ) : data && data.items.length === 0 ? (
        <div className="adm-card">
          <EmptyState
            icon={<Users size={22} />} title={t('admin.users.emptyTitle')}
            text={filtered ? t('admin.common.tryFilters') : t('admin.users.emptyNew')}
          />
        </div>
      ) : data ? (
        <>
          <div className={`table-wrap${users.isPlaceholderData ? ' adm-stale' : ''}`}>
            <table className="table adm-table">
              <thead>
                <tr>
                  <th scope="col">{t('admin.users.col.user')}</th><th scope="col">{t('admin.users.col.plan')}</th>
                  <th scope="col">{t('admin.users.col.status')}</th><th scope="col">{t('admin.users.col.minutes')}</th>
                  <th scope="col">{t('admin.users.col.jobs')}</th><th scope="col">{t('admin.users.col.lastActive')}</th>
                  <th scope="col">{t('admin.users.col.signup')}</th><th scope="col"><span className="sr-only">{t('admin.common.actions')}</span></th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((u) => {
                  const pct = Math.min((u.minutes_used / Math.max(u.plan.monthly_minutes, 1)) * 100, 100)
                  return (
                    <tr key={u.id} className="adm-row-link" onClick={() => navigate(`/admin/users/${u.id}`)}>
                      <td>
                        <Link to={`/admin/users/${u.id}`} className="adm-person" onClick={(e) => e.stopPropagation()}>
                          <Avatar name={u.name} email={u.email} />
                          <span>
                            <strong>{u.name}{u.role === 'admin' && <span className="adm-role-tag">{t('admin.roles.adminTag')}</span>}</strong>
                            <small className="muted">{u.email}</small>
                          </span>
                        </Link>
                      </td>
                      <td><PlanBadge plan={u.plan} /></td>
                      <td><UserStatusBadge status={u.status} /></td>
                      <td>
                        <div className="adm-usage">
                          <span>{t('admin.common.minOf', { used: fmtNum(u.minutes_used), total: fmtNum(u.plan.monthly_minutes) })}</span>
                          <div className={`adm-bar-track${pct >= 90 ? ' is-high' : ''}`} role="progressbar" aria-label={t('admin.common.monthlyUsage')}
                            aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100}>
                            <span style={{ width: `${pct}%` }} />
                          </div>
                        </div>
                      </td>
                      <td>{fmtNum(u.jobs_count)}</td>
                      <td className="muted" title={u.last_active_at ?? undefined}>{lastActive(u.last_active_at)}</td>
                      <td className="muted">{fmtDate(u.created_at)}</td>
                      <td>
                        <RowMenu
                          label={t('admin.common.actionsFor', { name: u.name })}
                          items={[
                            { label: t('admin.users.menu.view'), icon: <Eye size={16} />, onSelect: () => navigate(`/admin/users/${u.id}`) },
                            { label: t('admin.users.menu.changePlan'), icon: <Crown size={16} />, onSelect: () => setPlanUser(u) },
                            ...(u.plan.code !== 'free'
                              ? [{ label: t('admin.users.menu.revoke', { plan: u.plan.name }), icon: <CircleMinus size={16} />, danger: true, onSelect: () => setRevokeUser(u) }]
                              : []),
                            u.status === 'blocked'
                              ? { label: t('admin.users.menu.unblock'), icon: <ShieldCheck size={16} />, onSelect: () => setBlockUser(u) }
                              : { label: t('admin.users.menu.block'), icon: <Ban size={16} />, danger: true, onSelect: () => setBlockUser(u) },
                          ]}
                        />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} pages={data.pages} total={data.total} size={PAGE_SIZE} noun="users" onChange={setPage} />
        </>
      ) : null}

      {adding && <AddUserModal onClose={() => setAdding(false)} onCreated={(id) => navigate(`/admin/users/${id}`)} />}
      {planUser && (
        <ChangePlanModal user={planUser} initialPlan={planUser.plan.code} onClose={() => setPlanUser(null)} />
      )}
      {revokeUser && (
        <RevokePlanModal user={revokeUser} planName={revokeUser.plan.name} expiresAt={revokeUser.plan_expires_at} onClose={() => setRevokeUser(null)} />
      )}
      {blockUser && (
        <ConfirmDialog
          title={t(blockUser.status === 'blocked' ? 'admin.users.unblockTitle' : 'admin.users.blockTitle')}
          message={t(blockUser.status === 'blocked' ? 'admin.users.unblockMessage' : 'admin.users.blockMessage', { name: blockUser.name })}
          confirmLabel={t(blockUser.status === 'blocked' ? 'admin.users.unblockConfirm' : 'admin.users.blockConfirm')}
          danger={blockUser.status !== 'blocked'}
          busy={toggleBlock.isPending}
          error={toggleBlock.isError ? adminError(toggleBlock.error) : null}
          onConfirm={() => toggleBlock.mutate(blockUser)}
          onClose={() => { toggleBlock.reset(); setBlockUser(null) }}
        />
      )}
    </>
  )
}
