import userEvent from '@testing-library/user-event'
import { screen, within } from '@testing-library/react'
import { Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import DashboardPage from '../pages/DashboardPage'
import JobsPage from '../pages/JobsPage'
import UserDetailPage from '../pages/UserDetailPage'
import { mockFetch, PLANS, renderAdmin } from './helpers'

vi.mock('../../auth/AuthContext', () => ({ useAuth: () => ({ user: { id: 'admin-1', role: 'admin', name: 'Admin', email: 'admin@summyai.kz' } }) }))

afterEach(() => vi.unstubAllGlobals())

const today = new Date()
const iso = (offsetDays: number) => new Date(today.getTime() + offsetDays * 86_400_000).toISOString()

describe('DashboardPage', () => {
  it('renders totals with trends, uploads chart, plan split, recent jobs, new users, activity and expiring subscriptions', async () => {
    const user = userEvent.setup()
    mockFetch((url) => {
      if (url === '/api/admin/stats') {
        return {
          body: {
            total_users: 1248, active_users_7d: 436, active_users_30d: 800, jobs_today: 97, jobs_total_30d: 2914,
            jobs_per_day: Array.from({ length: 30 }, (_, i) => ({ date: new Date(2026, 10, 1 + i).toISOString().slice(0, 10), count: i * 3 })),
            failed_jobs: 12, failure_rate: 2.6, audio_minutes_processed: 18420, audio_minutes_this_month: 3100,
            users_per_plan: [{ plan: 'free', name: 'Free', count: 852 }, { plan: 'pro', name: 'Pro', count: 396 }],
            recent_activity: [
              { id: 1, type: 'login', job_id: null, meta: { method: 'register' }, created_at: iso(0), user_id: 'u1', user_email: 'a@x.kz', user_name: 'Aruzhan' },
              { id: 2, type: 'subscription_revoked', job_id: null, meta: { from_plan: 'pro', to_plan: 'free', admin_email: 'admin@summyai.kz', reason: 'trial ended' }, created_at: iso(0), user_id: 'u2', user_email: 'b@x.kz', user_name: 'Askar' },
            ],
            expiring_subscriptions: [
              { id: 9, user_id: 'u3', user_email: 'aigerim@mail.ru', user_name: 'Aigerim', plan: PLANS[1], status: 'active', started_at: iso(-60), expires_at: iso(3), assigned_by: null },
            ],
            total_jobs: 5320, completed_jobs: 5101, paid_subscribers: 396,
            trends: { uploads: 12, users: 8.2, paid_subscribers: null, completed_jobs: -3.4 },
          },
        }
      }
      if (url === '/api/admin/jobs?size=5') {
        return { body: { items: [{
          id: 'j1', title: 'interview.mp3', lang: 'ru', lang_confidence: null, mode: 'filtered', threshold: 2, status: 'done', progress: 100,
          error: null, duration_sec: 2901, created_at: iso(0), started_at: iso(0), finished_at: iso(0),
          user_id: 'u1', user_email: 'aigerim.k@mail.com', user_name: 'Aigerim',
        }], total: 1, page: 1, size: 5, pages: 1 } }
      }
      if (url === '/api/admin/users?size=5') {
        return { body: { items: [{
          id: 'u9', email: 'nurali.t@mail.com', name: 'Nurali', role: 'user', status: 'active', plan: PLANS[0], plan_expires_at: null,
          minutes_used: 0, jobs_count: 0, last_active_at: null, created_at: iso(0),
        }], total: 1, page: 1, size: 5, pages: 1 } }
      }
    })
    renderAdmin(<DashboardPage />, '/admin')
    const kpis = within(await screen.findByRole('region', { name: 'Key figures' }))
    expect(await kpis.findByText('5,320')).toBeInTheDocument()
    expect(kpis.getByText('1,248')).toBeInTheDocument()
    expect(kpis.getByText('396')).toBeInTheDocument()
    expect(kpis.getByText('5,101')).toBeInTheDocument()
    expect(kpis.getByText(/\+12%/)).toBeInTheDocument()
    expect(kpis.getByText(/−3\.4%/)).toBeInTheDocument()
    expect(kpis.queryAllByText(/%/)).toHaveLength(3) // no badge without a baseline (paid_subscribers: null)

    // uploads chart: 7 days by default, switchable to 30
    expect(screen.getByRole('img', { name: 'Uploads per day, last 7 days' })).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Period'), '30')
    expect(screen.getByRole('img', { name: 'Uploads per day, last 30 days' })).toBeInTheDocument()

    expect(screen.getByText('32% (396)')).toBeInTheDocument()
    expect(screen.getByText('68% (852)')).toBeInTheDocument()
    expect(await screen.findByText('interview.mp3')).toBeInTheDocument()
    expect(screen.getByText('48:21')).toBeInTheDocument()
    expect(await screen.findByRole('link', { name: 'nurali.t@mail.com' })).toHaveAttribute('href', '/admin/users/u9')
    expect(screen.getByText('New user signed up')).toBeInTheDocument()
    expect(screen.getByText('Subscription revoked: pro → free')).toBeInTheDocument()
    const hrefs = screen.getAllByRole('link', { name: /View all/ }).map((l) => l.getAttribute('href'))
    expect(hrefs).toEqual(['/admin/jobs', '/admin/users', '/admin/subscriptions?expiring=7'])
    expect(screen.getByText('3 days')).toBeInTheDocument()
  })

  it('shows an error with retry when stats fail', async () => {
    mockFetch(() => ({ status: 500, body: { code: 'internal_error', message: 'DB down' } }))
    renderAdmin(<DashboardPage />, '/admin')
    expect(await screen.findByText('DB down')).toBeInTheDocument()
  })
})

describe('JobsPage', () => {
  it('renders status groups, processing time and result links', async () => {
    mockFetch((url) => {
      if (!url.startsWith('/api/admin/jobs?')) return
      const base = { threshold: 2, error: null, created_at: iso(-1), user_id: 'u1', user_email: 'aruzhan@kbtu.kz', user_name: 'Aruzhan S.', lang: 'en', mode: 'filtered' }
      return {
        body: {
          items: [
            { ...base, id: 'j1', title: 'Marketing Lecture', status: 'done', progress: 100, duration_sec: 3381, started_at: '2026-11-26T14:00:00Z', finished_at: '2026-11-26T14:04:18Z' },
            { ...base, id: 'j2', title: 'Интервью с экспертом', status: 'transcribing', progress: 40, duration_sec: 5047, started_at: iso(0), finished_at: null, lang: 'ru', mode: 'both' },
            { ...base, id: 'j3', title: 'Research Interview', status: 'failed', progress: 10, duration_sec: 3734, started_at: '2026-11-26T11:00:00Z', finished_at: '2026-11-26T11:01:09Z', error: 'unsupported audio format' },
          ],
          total: 3, page: 1, size: 10, pages: 1,
        },
      }
    })
    renderAdmin(<JobsPage />, '/admin/jobs')
    expect(await screen.findByText('Marketing Lecture')).toBeInTheDocument()
    expect(screen.getByText('4 min 18 s')).toBeInTheDocument()
    expect(screen.getByText('Processing')).toBeInTheDocument()
    expect(screen.getByText('Error: unsupported audio format')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /View result/ })).toHaveAttribute('href', '/jobs/j1')
    expect(screen.getByRole('link', { name: /View error/ })).toHaveAttribute('href', '/jobs/j3')
    expect(screen.getByText('Compare')).toBeInTheDocument()
  })
})

describe('UserDetailPage', () => {
  it('renders profile, plan usage, history, jobs, timeline and danger zone', async () => {
    mockFetch((url) => {
      if (url === '/api/admin/plans') return { body: PLANS }
      if (url === '/api/admin/users/u1')
        return {
          body: {
            id: 'u1', email: 'aruzhan.sapar@kbtu.kz', name: 'Aruzhan Sapar', role: 'user', status: 'active', plan: PLANS[1],
            plan_expires_at: iso(30), minutes_used: 320, jobs_count: 4, last_active_at: iso(0), created_at: '2026-08-14T10:00:00Z', last_login_at: iso(-1),
            subscriptions: [
              { id: 2, user_id: 'u1', plan: PLANS[1], status: 'active', started_at: iso(-10), expires_at: iso(30), assigned_by: 'a', assigned_by_email: 'admin@summyai.kz', note: null },
              { id: 1, user_id: 'u1', plan: PLANS[0], status: 'cancelled', started_at: iso(-90), expires_at: iso(-10), assigned_by: null, assigned_by_email: null, note: null },
            ],
            recent_jobs: [
              { id: 'j1', title: 'Marketing lecture', lang: 'en', mode: 'filtered', threshold: 2, status: 'done', progress: 100, error: null, duration_sec: 2901, created_at: iso(-2), started_at: null, finished_at: null, user_id: 'u1' },
            ],
          },
        }
      if (url.startsWith('/api/admin/users/u1/activity'))
        return {
          body: {
            items: [{ id: 1, type: 'plan_changed', job_id: null, meta: { from_plan: 'free', to_plan: 'pro', admin_email: 'admin@summyai.kz' }, created_at: iso(-10), user_id: 'u1' }],
            total: 20, page: 1, size: 8, pages: 3,
          },
        }
    })
    renderAdmin(
      <Routes><Route path="/admin/users/:id" element={<UserDetailPage />} /></Routes>,
      '/admin/users/u1',
    )
    expect(await screen.findByRole('heading', { name: 'Aruzhan Sapar' })).toBeInTheDocument()
    expect(screen.getByText('320 / 600 min used this month')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Monthly usage' })).toHaveAttribute('aria-valuenow', '53')
    const history = screen.getByRole('region', { name: 'Subscription history' })
    expect(within(history).getByText('system')).toBeInTheDocument()
    expect(within(history).getByText('admin@summyai.kz')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Marketing lecture' })).toHaveAttribute('href', '/jobs/j1')
    expect(await screen.findByText('Plan changed: free → pro')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Show more' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Block user' })).toBeEnabled()
    expect(screen.getByRole('button', { name: 'Extend' })).toBeInTheDocument()
  })

  it('shows an error state for an unknown user', async () => {
    mockFetch(() => ({ status: 404, body: { code: 'user_not_found', message: 'User not found.' } }))
    renderAdmin(<Routes><Route path="/admin/users/:id" element={<UserDetailPage />} /></Routes>, '/admin/users/nope')
    expect(await screen.findByText('User not found.')).toBeInTheDocument()
  })
})
