import { useQuery } from '@tanstack/react-query'
import { ArrowRight, AudioLines, CloudUpload, FileText, Layers, Mic, Users } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { adminError, fetchJobs, fetchStats, fetchUsers, keys } from '../adminApi'
import { ActivityIcon } from '../components/ActivityIcon'
import { AreaChart } from '../components/AreaChart'
import { Avatar } from '../components/Avatar'
import { JobStatusBadge, ModeBadge, PlanBadge } from '../components/Badges'
import { Donut } from '../components/Donut'
import { Kpi } from '../components/Kpi'
import { EmptyState, ErrorState } from '../components/States'
import { daysUntil, describeActivity, fmtDate, fmtDuration, fmtNum, fmtStamp, timeAgo } from '../utils'

/** Paid plans in indigo shades, Free in a light lavender (as in the design). */
const PLAN_COLORS = ['#5b57f5', '#8f8cf8', '#38bdf8', '#f5a524']
const FREE_COLOR = '#dcdcfb'
const RANGES = [7, 30] as const

export default function DashboardPage() {
  const { t } = useTranslation()
  const q = useQuery({ queryKey: keys.stats, queryFn: fetchStats, refetchInterval: 30_000 })
  const jobs = useQuery({ queryKey: [...keys.all, 'dashboard', 'jobs'], queryFn: () => fetchJobs({ size: 5 }), refetchInterval: 30_000 })
  const users = useQuery({ queryKey: [...keys.all, 'dashboard', 'users'], queryFn: () => fetchUsers({ size: 5 }) })
  const [range, setRange] = useState<(typeof RANGES)[number]>(7)
  const s = q.data

  const plans = s ? [...s.users_per_plan].sort((a, b) => Number(a.plan === 'free') - Number(b.plan === 'free')) : []
  const planTotal = plans.reduce((sum, p) => sum + p.count, 0)
  let paidIdx = 0
  const planColor = new Map(plans.map((p) => [p.plan, p.plan === 'free' ? FREE_COLOR : PLAN_COLORS[paidIdx++ % PLAN_COLORS.length]]))
  const days = s ? s.jobs_per_day.slice(-range) : []
  const rangeTotal = days.reduce((sum, d) => sum + d.count, 0)

  return (
    <>
      <div className="adm-page-head">
        <div>
          <span className="adm-eyebrow">{t('admin.common.eyebrow')}</span>
          <h1>{t('admin.dashboard.title')}</h1>
        </div>
      </div>

      {q.isError && <div className="adm-card"><ErrorState message={adminError(q.error)} onRetry={() => void q.refetch()} /></div>}

      {!q.isError && (
        <>
          <section className="adm-kpis" aria-label={t('admin.dashboard.kpis')}>
            {!s ? (
              Array.from({ length: 4 }, (_, i) => <div key={i} className="adm-card"><span className="skeleton" style={{ height: 64 }} /></div>)
            ) : (
              <>
                <Kpi icon={<CloudUpload size={26} />} label={t('admin.dashboard.totalUploads')} value={fmtNum(s.total_jobs ?? 0)} trend={s.trends?.uploads} />
                <Kpi icon={<Users size={26} />} label={t('admin.dashboard.totalUsers')} value={fmtNum(s.total_users)} trend={s.trends?.users} />
                <Kpi icon={<Layers size={26} />} label={t('admin.dashboard.proSubscribers')} value={fmtNum(s.paid_subscribers ?? 0)} trend={s.trends?.paid_subscribers} />
                <Kpi icon={<FileText size={26} />} label={t('admin.dashboard.completedJobs')} value={fmtNum(s.completed_jobs ?? 0)} trend={s.trends?.completed_jobs} />
              </>
            )}
          </section>

          <div className="adm-grid-2">
            <section className="adm-card" aria-labelledby="up">
              <div className="adm-card-head">
                <div>
                  <h2 id="up">{t('admin.dashboard.uploads')}</h2>
                  <span className="muted">
                    {t('admin.dashboard.uploadsSub')}{s ? ` · ${t('admin.dashboard.inDays', { total: fmtNum(rangeTotal), count: range })}` : ''}
                  </span>
                </div>
                <div className="spacer" />
                <label className="sr-only" htmlFor="up-range">{t('admin.dashboard.period')}</label>
                <select id="up-range" className="select adm-range" value={range} onChange={(e) => setRange(Number(e.target.value) as 7 | 30)}>
                  {RANGES.map((r) => <option key={r} value={r}>{t('admin.dashboard.lastDays', { count: r })}</option>)}
                </select>
              </div>
              {s ? <AreaChart data={days} label={t('admin.dashboard.chartLabel', { count: range })} /> : <span className="skeleton" style={{ height: 220 }} />}
            </section>

            <section className="adm-card" aria-labelledby="subs">
              <div className="adm-card-head">
                <div>
                  <h2 id="subs">{t('admin.dashboard.subscriptions')}</h2>
                  <span className="muted">{t('admin.dashboard.subscriptionsSub')}</span>
                </div>
              </div>
              {s ? (
                <div className="adm-plan-split">
                  <Donut centerLabel={t('admin.dashboard.donutCenter')} segments={plans.map((p) => ({ label: p.name, value: p.count, color: planColor.get(p.plan)! }))} />
                  <ul className="adm-legend">
                    {plans.map((p) => (
                      <li key={p.plan}>
                        <span className="adm-swatch" style={{ background: planColor.get(p.plan) }} aria-hidden />
                        <span>{p.name}</span>
                        <span className="adm-legend-value">{planTotal ? Math.round((p.count / planTotal) * 100) : 0}% ({fmtNum(p.count)})</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : <span className="skeleton" style={{ height: 160 }} />}
            </section>
          </div>

          <div className="adm-grid-2 adm-grid-2--lists">
            <section className="adm-card" aria-labelledby="rj">
              <div className="adm-card-head">
                <div>
                  <h2 id="rj">{t('admin.dashboard.recentJobs')}</h2>
                  <span className="muted">{t('admin.dashboard.recentJobsSub')}</span>
                </div>
                <div className="spacer" />
                <Link to="/admin/jobs" className="adm-link-arrow">{t('admin.common.viewAll')}<ArrowRight size={16} aria-hidden /></Link>
              </div>
              {jobs.isError ? <ErrorState message={adminError(jobs.error)} onRetry={() => void jobs.refetch()} />
                : !jobs.data ? <span className="skeleton" style={{ height: 180 }} />
                : jobs.data.items.length === 0 ? <EmptyState icon={<Mic size={22} />} title={t('admin.dashboard.noJobs')} />
                : (
                  <div className="table-wrap adm-flat">
                    <table className="table adm-dash-table">
                      <thead>
                        <tr>
                          <th scope="col">{t('admin.dashboard.col.file')}</th><th scope="col" className="adm-col-user">{t('admin.dashboard.col.user')}</th>
                          <th scope="col">{t('admin.dashboard.col.type')}</th><th scope="col">{t('admin.dashboard.col.duration')}</th>
                          <th scope="col">{t('admin.dashboard.col.status')}</th><th scope="col">{t('admin.dashboard.col.created')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {jobs.data.items.map((j) => (
                          <tr key={j.id}>
                            <td>
                              <span className="adm-file">
                                <Mic size={17} aria-hidden />
                                <span className="adm-file-text">
                                  <span className="adm-ellipsis">{j.title}</span>
                                  {/* shown instead of the User column on narrower screens */}
                                  <Link to={`/admin/users/${j.user_id}`} className="adm-ellipsis adm-file-user" tabIndex={-1}>{j.user_email ?? j.user_name}</Link>
                                </span>
                              </span>
                            </td>
                            <td className="adm-col-user"><Link to={`/admin/users/${j.user_id}`} className="adm-ellipsis adm-muted-link">{j.user_email ?? j.user_name}</Link></td>
                            <td><ModeBadge mode={j.mode} /></td>
                            <td>{fmtDuration(j.duration_sec)}</td>
                            <td><JobStatusBadge job={j} /></td>
                            <td className="muted"><time dateTime={j.created_at}>{fmtStamp(j.created_at)}</time></td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
            </section>

            <section className="adm-card" aria-labelledby="nu">
              <div className="adm-card-head">
                <div>
                  <h2 id="nu">{t('admin.dashboard.newUsers')}</h2>
                  <span className="muted">{t('admin.dashboard.newUsersSub')}</span>
                </div>
                <div className="spacer" />
                <Link to="/admin/users" className="adm-link-arrow">{t('admin.common.viewAll')}<ArrowRight size={16} aria-hidden /></Link>
              </div>
              {users.isError ? <ErrorState message={adminError(users.error)} onRetry={() => void users.refetch()} />
                : !users.data ? <span className="skeleton" style={{ height: 180 }} />
                : users.data.items.length === 0 ? <EmptyState icon={<Users size={22} />} title={t('admin.dashboard.noUsers')} />
                : (
                  <ul className="adm-new-users">
                    {users.data.items.map((u) => (
                      <li key={u.id}>
                        <Avatar name={u.name} email={u.email} size={34} />
                        <Link to={`/admin/users/${u.id}`} className="adm-ellipsis adm-new-user-email" title={u.email}>{u.email}</Link>
                        <span className={`adm-mini-plan ${u.plan.code === 'free' ? 'is-free' : 'is-paid'}`}>{u.plan.name}</span>
                        <time className="muted" dateTime={u.created_at}>{fmtStamp(u.created_at)}</time>
                      </li>
                    ))}
                  </ul>
                )}
            </section>
          </div>

          <div className="adm-grid-2 adm-grid-2--even">
            <section className="adm-card" aria-labelledby="ra">
              <div className="adm-card-head">
                <span className="adm-card-icon" aria-hidden><AudioLines size={20} /></span>
                <h2 id="ra">{t('admin.dashboard.recentActivity')}</h2>
              </div>
              {!s ? <span className="skeleton" style={{ height: 200 }} /> : s.recent_activity.length === 0 ? (
                <EmptyState icon={<AudioLines size={22} />} title={t('admin.dashboard.noActivity')} />
              ) : (
                <ul className="adm-activity">
                  {s.recent_activity.map((e) => {
                    const d = describeActivity(e)
                    return (
                      <li key={e.id}>
                        <ActivityIcon kind={d.kind} />
                        <div className="adm-activity-main">
                          <strong>{d.title}</strong>
                          <span className="muted adm-ellipsis">
                            <Link to={`/admin/users/${e.user_id}`}>{e.user_name || e.user_email}</Link>
                            {e.user_name && e.user_email ? ` · ${e.user_email}` : ''}
                            {d.detail ? ` · ${d.detail}` : ''}
                          </span>
                        </div>
                        <time className="faint" dateTime={e.created_at} title={fmtStamp(e.created_at)}>{timeAgo(e.created_at)}</time>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>

            <section className="adm-card" aria-labelledby="exp">
              <div className="adm-card-head">
                <span className="adm-card-icon" aria-hidden><Layers size={20} /></span>
                <h2 id="exp">{t('admin.dashboard.expiring')}</h2>
                <div className="spacer" />
                <Link to="/admin/subscriptions?expiring=7" className="adm-link-arrow">{t('admin.common.viewAll')}<ArrowRight size={16} aria-hidden /></Link>
              </div>
              {!s ? <span className="skeleton" style={{ height: 200 }} /> : s.expiring_subscriptions.length === 0 ? (
                <EmptyState icon={<Layers size={22} />} title={t('admin.dashboard.nothingExpires')} />
              ) : (
                <div className="table-wrap adm-flat">
                  <table className="table">
                    <thead>
                      <tr>
                        <th scope="col">{t('admin.dashboard.col.user')}</th><th scope="col">{t('admin.dashboard.col.plan')}</th>
                        <th scope="col">{t('admin.dashboard.col.expires')}</th><th scope="col"><span className="sr-only">{t('admin.dashboard.col.daysLeft')}</span></th>
                      </tr>
                    </thead>
                    <tbody>
                      {s.expiring_subscriptions.map((x) => {
                        const left = x.expires_at ? daysUntil(x.expires_at) : 0
                        return (
                          <tr key={x.id}>
                            <td>
                              <Link to={`/admin/users/${x.user_id}`} className="adm-person">
                                <Avatar name={x.user_name} email={x.user_email} />
                                <span><strong>{x.user_name}</strong><small className="muted">{x.user_email}</small></span>
                              </Link>
                            </td>
                            <td><PlanBadge plan={x.plan} /></td>
                            <td>{fmtDate(x.expires_at)}</td>
                            <td><span className="adm-badge adm-badge-warning">{left <= 0 ? t('admin.dashboard.today') : t('admin.dashboard.daysLeft', { count: left })}</span></td>
                          </tr>
                        )
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        </>
      )}
    </>
  )
}
