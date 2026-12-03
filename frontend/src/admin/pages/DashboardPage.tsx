import { useQuery } from '@tanstack/react-query'
import { ArrowRight, AudioLines, CloudUpload, FileText, Layers, Mic, Users } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { adminError, fetchJobs, fetchStats, fetchUsers, keys } from '../adminApi'
import { ActivityIcon } from '../components/ActivityIcon'
import { AreaChart } from '../components/AreaChart'
import { Avatar } from '../components/Avatar'
import { JobStatusBadge, ModeBadge, PlanBadge } from '../components/Badges'
import { Donut } from '../components/Donut'
import { Kpi } from '../components/Kpi'
import { EmptyState, ErrorState } from '../components/States'
import { daysUntil, describeActivity, fmtDate, fmtDuration, fmtNum, timeAgo } from '../utils'

/** "Dec 3, 14:26" */
const fmtStamp = (iso: string) =>
  new Date(iso).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })

/** Paid plans in indigo shades, Free in a light lavender (as in the design). */
const PLAN_COLORS = ['#5b57f5', '#8f8cf8', '#38bdf8', '#f5a524']
const FREE_COLOR = '#dcdcfb'
const RANGES = [7, 30] as const

export default function DashboardPage() {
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
          <span className="adm-eyebrow">Admin</span>
          <h1>Dashboard</h1>
        </div>
      </div>

      {q.isError && <div className="adm-card"><ErrorState message={adminError(q.error)} onRetry={() => void q.refetch()} /></div>}

      {!q.isError && (
        <>
          <section className="adm-kpis" aria-label="Key figures">
            {!s ? (
              Array.from({ length: 4 }, (_, i) => <div key={i} className="adm-card"><span className="skeleton" style={{ height: 64 }} /></div>)
            ) : (
              <>
                <Kpi icon={<CloudUpload size={26} />} label="Total uploads" value={fmtNum(s.total_jobs ?? 0)} trend={s.trends?.uploads} />
                <Kpi icon={<Users size={26} />} label="Total users" value={fmtNum(s.total_users)} trend={s.trends?.users} />
                <Kpi icon={<Layers size={26} />} label="Pro subscribers" value={fmtNum(s.paid_subscribers ?? 0)} trend={s.trends?.paid_subscribers} />
                <Kpi icon={<FileText size={26} />} label="Completed jobs" value={fmtNum(s.completed_jobs ?? 0)} trend={s.trends?.completed_jobs} />
              </>
            )}
          </section>

          <div className="adm-grid-2">
            <section className="adm-card" aria-labelledby="up">
              <div className="adm-card-head">
                <div>
                  <h2 id="up">Uploads</h2>
                  <span className="muted">Number of files uploaded{s ? ` · ${fmtNum(rangeTotal)} in ${range} days` : ''}</span>
                </div>
                <div className="spacer" />
                <label className="sr-only" htmlFor="up-range">Period</label>
                <select id="up-range" className="select adm-range" value={range} onChange={(e) => setRange(Number(e.target.value) as 7 | 30)}>
                  {RANGES.map((r) => <option key={r} value={r}>Last {r} days</option>)}
                </select>
              </div>
              {s ? <AreaChart data={days} label={`Uploads per day, last ${range} days`} /> : <span className="skeleton" style={{ height: 220 }} />}
            </section>

            <section className="adm-card" aria-labelledby="subs">
              <div className="adm-card-head">
                <div>
                  <h2 id="subs">Subscriptions</h2>
                  <span className="muted">User distribution by plan</span>
                </div>
              </div>
              {s ? (
                <div className="adm-plan-split">
                  <Donut centerLabel="Users" segments={plans.map((p) => ({ label: p.name, value: p.count, color: planColor.get(p.plan)! }))} />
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
                  <h2 id="rj">Recent jobs</h2>
                  <span className="muted">Latest transcription and summarization tasks</span>
                </div>
                <div className="spacer" />
                <Link to="/admin/jobs" className="adm-link-arrow">View all<ArrowRight size={16} aria-hidden /></Link>
              </div>
              {jobs.isError ? <ErrorState message={adminError(jobs.error)} onRetry={() => void jobs.refetch()} />
                : !jobs.data ? <span className="skeleton" style={{ height: 180 }} />
                : jobs.data.items.length === 0 ? <EmptyState icon={<Mic size={22} />} title="No jobs yet" />
                : (
                  <div className="table-wrap adm-flat">
                    <table className="table adm-dash-table">
                      <thead>
                        <tr>
                          <th scope="col">File name</th><th scope="col" className="adm-col-user">User</th><th scope="col">Type</th>
                          <th scope="col">Duration</th><th scope="col">Status</th><th scope="col">Created at</th>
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
                  <h2 id="nu">New users</h2>
                  <span className="muted">Recently registered accounts</span>
                </div>
                <div className="spacer" />
                <Link to="/admin/users" className="adm-link-arrow">View all<ArrowRight size={16} aria-hidden /></Link>
              </div>
              {users.isError ? <ErrorState message={adminError(users.error)} onRetry={() => void users.refetch()} />
                : !users.data ? <span className="skeleton" style={{ height: 180 }} />
                : users.data.items.length === 0 ? <EmptyState icon={<Users size={22} />} title="No users yet" />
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
                <h2 id="ra">Recent activity</h2>
              </div>
              {!s ? <span className="skeleton" style={{ height: 200 }} /> : s.recent_activity.length === 0 ? (
                <EmptyState icon={<AudioLines size={22} />} title="No activity yet" />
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
                        <time className="faint" dateTime={e.created_at} title={new Date(e.created_at).toLocaleString()}>{timeAgo(e.created_at)}</time>
                      </li>
                    )
                  })}
                </ul>
              )}
            </section>

            <section className="adm-card" aria-labelledby="exp">
              <div className="adm-card-head">
                <span className="adm-card-icon" aria-hidden><Layers size={20} /></span>
                <h2 id="exp">Subscriptions expiring in 7 days</h2>
                <div className="spacer" />
                <Link to="/admin/subscriptions?expiring=7" className="adm-link-arrow">View all →</Link>
              </div>
              {!s ? <span className="skeleton" style={{ height: 200 }} /> : s.expiring_subscriptions.length === 0 ? (
                <EmptyState icon={<Layers size={22} />} title="Nothing expires this week" />
              ) : (
                <div className="table-wrap adm-flat">
                  <table className="table">
                    <thead><tr><th scope="col">User</th><th scope="col">Plan</th><th scope="col">Expires</th><th scope="col"><span className="sr-only">Days left</span></th></tr></thead>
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
                            <td><span className="adm-badge adm-badge-warning">{left <= 0 ? 'today' : `${left} day${left === 1 ? '' : 's'}`}</span></td>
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
