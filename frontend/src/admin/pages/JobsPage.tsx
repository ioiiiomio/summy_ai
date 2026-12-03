import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ExternalLink, Play, Search, User } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { adminError, fetchJobs, PAGE_SIZE } from '../adminApi'
import { JobStatusBadge, LangBadge, ModeBadge } from '../components/Badges'
import { Pagination } from '../components/Pagination'
import { EmptyState, ErrorState, TableSkeleton } from '../components/States'
import { useParam, usePage, useSearchInput } from '../hooks'
import { fmtDateShort, fmtDuration, fmtProcessing, isInProgress } from '../utils'

const STATUSES = ['queued', 'transcribing', 'scoring', 'summarizing', 'done', 'failed']

export default function JobsPage() {
  const { t } = useTranslation()
  const [searchInput, setSearchInput] = useSearchInput('q')
  const [userInput, setUserInput] = useSearchInput('user')
  const [q] = useParam('q')
  const [user] = useParam('user')
  const [status, setStatus] = useParam('status')
  const [page, setPage] = usePage()

  const params = { q: q || undefined, user: user || undefined, status: status || undefined, page }
  const jobs = useQuery({
    queryKey: ['admin', 'jobs', params],
    queryFn: () => fetchJobs(params),
    placeholderData: keepPreviousData,
    // keep the list live while something on the page is still being processed
    refetchInterval: (query) => (query.state.data?.items.some((j) => isInProgress(j.status)) ? 5000 : false),
  })
  const data = jobs.data
  const filtered = !!(q || user || status)

  return (
    <>
      <div className="adm-page-head">
        <div>
          <h1>{t('admin.jobs.title')}</h1>
          <p className="muted">{t('admin.jobs.subtitle')}</p>
        </div>
      </div>

      <div className="adm-filters">
        <div className="adm-filter-search">
          <Search size={18} aria-hidden />
          <input
            type="search" value={searchInput} onChange={(e) => setSearchInput(e.target.value)}
            placeholder={t('admin.jobs.searchPlaceholder')} aria-label={t('admin.jobs.searchLabel')}
          />
        </div>
        <label className="adm-filter">
          <span>{t('admin.common.statusFilter')}</span>
          <select value={status} onChange={(e) => setStatus(e.target.value)} aria-label={t('admin.common.filterStatus')}>
            <option value="">{t('admin.common.all')}</option>
            {STATUSES.map((s) => <option key={s} value={s}>{t(`status.${s}`)}</option>)}
          </select>
        </label>
        <label className="adm-filter adm-filter-text">
          <User size={16} aria-hidden />
          <input
            type="search" value={userInput} onChange={(e) => setUserInput(e.target.value)}
            placeholder={t('admin.jobs.userPlaceholder')} aria-label={t('admin.jobs.userLabel')}
          />
        </label>
      </div>

      {jobs.isError ? (
        <div className="adm-card"><ErrorState message={adminError(jobs.error)} onRetry={() => void jobs.refetch()} /></div>
      ) : jobs.isPending ? (
        <div className="adm-card"><TableSkeleton rows={7} cols={8} /></div>
      ) : data && data.items.length === 0 ? (
        <div className="adm-card">
          <EmptyState icon={<Play size={22} />} title={t('admin.jobs.emptyTitle')} text={filtered ? t('admin.common.tryFilters') : t('admin.jobs.emptyNew')} />
        </div>
      ) : data ? (
        <>
          <div className={`table-wrap${jobs.isPlaceholderData ? ' adm-stale' : ''}`}>
            <table className="table adm-table">
              <thead>
                <tr>
                  <th scope="col"><span className="sr-only">{t('admin.jobs.col.open')}</span></th><th scope="col">{t('admin.jobs.col.title')}</th>
                  <th scope="col">{t('admin.jobs.col.user')}</th><th scope="col">{t('admin.jobs.col.language')}</th>
                  <th scope="col">{t('admin.jobs.col.duration')}</th><th scope="col">{t('admin.jobs.col.mode')}</th>
                  <th scope="col">{t('admin.jobs.col.status')}</th><th scope="col">{t('admin.jobs.col.created')}</th>
                  <th scope="col">{t('admin.jobs.col.processing')}</th><th scope="col">{t('admin.jobs.col.result')}</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((j) => (
                  <tr key={j.id}>
                    <td>
                      <Link to={`/jobs/${j.id}`} className="adm-round-btn" aria-label={t('admin.jobs.open', { title: j.title })}><Play size={15} aria-hidden /></Link>
                    </td>
                    <td className="adm-job-title">
                      <strong>{j.title}</strong>
                      {j.status === 'failed' && j.error && <small className="adm-job-error">{t('admin.common.error', { error: j.error })}</small>}
                    </td>
                    <td>
                      <Link to={`/admin/users/${j.user_id}`} className="adm-userline">
                        <strong>{j.user_name}</strong><small className="muted">{j.user_email}</small>
                      </Link>
                    </td>
                    <td><LangBadge lang={j.lang} /></td>
                    <td className="adm-nowrap">{fmtDuration(j.duration_sec)}</td>
                    <td><ModeBadge mode={j.mode} /></td>
                    <td><JobStatusBadge job={j} /></td>
                    <td className="muted">{fmtDateShort(j.created_at)}</td>
                    <td className="adm-nowrap">{fmtProcessing(j.started_at, j.finished_at)}</td>
                    <td>
                      {j.status === 'done' || j.status === 'failed' ? (
                        <Link to={`/jobs/${j.id}`} className="adm-link-arrow">
                          {t(j.status === 'done' ? 'admin.jobs.viewResult' : 'admin.jobs.viewError')}<ExternalLink size={14} aria-hidden />
                        </Link>
                      ) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination page={data.page} pages={data.pages} total={data.total} size={PAGE_SIZE} noun="jobs" onChange={setPage} />
        </>
      ) : null}
    </>
  )
}
