import { api, ApiError, qs, type Schemas } from '../api/http'
import i18n from '../i18n'

export type AdminStats = Schemas['AdminStats']
export type Plan = Schemas['PlanOut']
export type UserRow = Schemas['AdminUserRow']
export type UserDetail = Schemas['AdminUserDetail']
export type Subscription = Schemas['SubscriptionOut']
export type AdminJob = Schemas['AdminJobOut']
export type ActivityEvent = Schemas['ActivityOut']
export type UserPage = Schemas['Page_AdminUserRow_']
export type SubscriptionPage = Schemas['Page_SubscriptionOut_']
export type JobPage = Schemas['Page_AdminJobOut_']
export type ActivityPage = Schemas['Page_ActivityOut_']

export const PAGE_SIZE = 10

/**
 * Readable message for the admin UI in the current language: known error codes come from `errors.*`.
 * For unexpected server errors the server's own message is kept: it is more useful to an admin than a generic text.
 */
export function adminError(err: unknown): string {
  const t = i18n.t.bind(i18n)
  if (!(err instanceof ApiError)) return t('errors.internal_error')
  if (err.code === 'network_error') return t('errors.network_error')
  if (err.code === 'internal_error' || err.code === 'http_error') return err.message || t(`errors.${err.code}`)
  const details = (err.details ?? {}) as Record<string, unknown>
  return t(`errors.${err.code}`, { defaultValue: err.message || t('errors.internal_error'), ...details })
}

export const keys = {
  all: ['admin'] as const,
  stats: ['admin', 'stats'] as const,
  plans: ['admin', 'plans'] as const,
}

export const fetchStats = () => api<AdminStats>('/api/admin/stats')
export const fetchPlans = () => api<Plan[]>('/api/admin/plans')

export interface ListParams {
  page?: number
  size?: number
  q?: string
  plan?: string
  status?: string
  user?: string
  expiring_within_days?: number
}

export const fetchUsers = (p: ListParams) => api<UserPage>(`/api/admin/users${qs({ size: PAGE_SIZE, ...p })}`)
export const fetchUser = (id: string) => api<UserDetail>(`/api/admin/users/${id}`)
export const fetchUserActivity = (id: string, p: { type?: string; page?: number }) =>
  api<ActivityPage>(`/api/admin/users/${id}/activity${qs({ size: 8, ...p })}`)
export const patchUser = (id: string, body: Schemas['AdminUserPatch']) =>
  api<UserRow>(`/api/admin/users/${id}`, { method: 'PATCH', json: body })
export const createUser = (body: Schemas['AdminUserCreate']) => api<UserRow>('/api/admin/users', { method: 'POST', json: body })
export const assignSubscription = (id: string, body: Schemas['AssignSubscriptionIn']) =>
  api<Subscription>(`/api/admin/users/${id}/subscription`, { method: 'POST', json: body })
/** Cancels the user's paid plan right now and moves them to Free. 409 no_paid_subscription when there is none. */
export const revokeSubscription = (id: string, note: string | null) =>
  api<Subscription>(`/api/admin/users/${id}/subscription/revoke`, { method: 'POST', json: { note } })
export const fetchSubscriptions = (p: ListParams) => api<SubscriptionPage>(`/api/admin/subscriptions${qs({ size: PAGE_SIZE, ...p })}`)
export const fetchJobs = (p: ListParams) => api<JobPage>(`/api/admin/jobs${qs({ size: PAGE_SIZE, ...p })}`)
