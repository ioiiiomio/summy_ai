import { CircleCheck, CircleX, Clock, Crown, Layers, LoaderCircle, CalendarClock, Ban } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { Schemas } from '../../api/http'
import { deriveSubscriptionStatus, isInProgress, modeLabel, type JobMode } from '../utils'

export function PlanBadge({ plan }: { plan: { code: string; name: string } }) {
  const pro = plan.code !== 'free'
  return (
    <span className={`adm-badge ${pro ? 'adm-badge-pro' : 'adm-badge-free'}`}>
      {pro ? <Crown size={14} aria-hidden /> : <Layers size={14} aria-hidden />}
      {plan.name}
    </span>
  )
}

export function UserStatusBadge({ status }: { status: 'active' | 'blocked' }) {
  const { t } = useTranslation()
  return (
    <span className={`adm-badge ${status === 'active' ? 'adm-badge-success' : 'adm-badge-danger'}`}>
      <span className="adm-dot" aria-hidden />
      {t(status === 'active' ? 'admin.status.active' : 'admin.status.blocked')}
    </span>
  )
}

export function JobStatusBadge({ job }: { job: Pick<Schemas['AdminJobOut'], 'status' | 'progress'> }) {
  const { t } = useTranslation()
  // stage names are shared with the user app (`status.*`)
  const stage = t(`status.${job.status}`, { defaultValue: job.status })
  if (job.status === 'done')
    return <span className="adm-badge adm-badge-success"><CircleCheck size={14} aria-hidden />{stage}</span>
  if (job.status === 'failed')
    return <span className="adm-badge adm-badge-danger"><CircleX size={14} aria-hidden />{stage}</span>
  if (job.status === 'queued')
    return <span className="adm-badge adm-badge-neutral"><Clock size={14} aria-hidden />{stage}</span>
  if (isInProgress(job.status))
    return (
      <span className="adm-badge adm-badge-info" title={`${stage} · ${job.progress}%`}>
        <LoaderCircle size={14} className="adm-spin" aria-hidden />
        {t('admin.status.processing')}
        <span className="sr-only"> ({stage}, {job.progress}%)</span>
      </span>
    )
  return <span className="adm-badge adm-badge-neutral">{stage}</span>
}

export function SubStatusBadge({ sub }: { sub: Pick<Schemas['SubscriptionOut'], 'status' | 'expires_at'> }) {
  const { t } = useTranslation()
  const s = deriveSubscriptionStatus(sub)
  if (s === 'active') return <span className="adm-badge adm-badge-success"><CircleCheck size={14} aria-hidden />{t('admin.status.active')}</span>
  if (s === 'expiring') return <span className="adm-badge adm-badge-warning"><CalendarClock size={14} aria-hidden />{t('admin.status.expiring')}</span>
  if (s === 'expired') return <span className="adm-badge adm-badge-danger"><CircleX size={14} aria-hidden />{t('admin.status.expired')}</span>
  return <span className="adm-badge adm-badge-neutral"><Ban size={14} aria-hidden />{t('admin.status.cancelled')}</span>
}

const LANG_CLASS = { en: 'adm-lang-en', ru: 'adm-lang-ru', kk: 'adm-lang-kk', auto: 'adm-lang-auto' } as const
/** `auto` = the worker has not detected the language yet. */
export function LangBadge({ lang }: { lang: 'en' | 'ru' | 'kk' | 'auto' }) {
  return <span className={`adm-lang ${LANG_CLASS[lang]}`}>{lang.toUpperCase()}</span>
}

const MODE_CLASS = { filtered: 'adm-mode-filtered', baseline: 'adm-mode-baseline', both: 'adm-mode-both' } as const
export function ModeBadge({ mode }: { mode: JobMode }) {
  useTranslation() // re-render on language change
  return <span className={`adm-mode ${MODE_CLASS[mode]}`}>{modeLabel(mode)}</span>
}
