import { screen, within } from '@testing-library/react'
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest'
import i18n from '../../i18n'
import en from '../../i18n/locales/admin.en.json'
import kk from '../../i18n/locales/admin.kk.json'
import ru from '../../i18n/locales/admin.ru.json'
import { RevokePlanModal } from '../components/RevokePlanModal'
import UsersPage from '../pages/UsersPage'
import { describeActivity, fmtDate, fmtDateShort, fmtNum, fmtProcessing, timeAgo } from '../utils'
import { mockFetch, PLANS, renderAdmin } from './helpers'

afterEach(() => vi.unstubAllGlobals())
afterAll(async () => {
  await i18n.changeLanguage('en')
})

const PLURAL = /_(zero|one|two|few|many|other)$/

/** Flattened keys with plural suffixes folded into the base key: { "dashboard.daysLeft": ["few", "many", "one", "other"] } */
function keyMap(obj: Record<string, unknown>, prefix = ''): Map<string, string[]> {
  const out = new Map<string, string[]>()
  for (const [k, v] of Object.entries(obj)) {
    const path = prefix ? `${prefix}.${k}` : k
    if (v && typeof v === 'object') {
      for (const [ck, cv] of keyMap(v as Record<string, unknown>, path)) out.set(ck, cv)
      continue
    }
    const m = path.match(PLURAL)
    const base = m ? path.replace(PLURAL, '') : path
    out.set(base, [...(out.get(base) ?? []), ...(m ? [m[1]] : [])].sort())
  }
  return out
}

describe('admin locale files', () => {
  const base = keyMap(en)
  const forms = { en: ['one', 'other'], ru: ['few', 'many', 'one', 'other'], kk: ['one', 'other'] }

  it.each([['ru', ru], ['kk', kk]] as const)('%s has exactly the English keys', (_lang, dict) => {
    expect([...keyMap(dict).keys()].sort()).toEqual([...base.keys()].sort())
  })

  it.each([['en', en], ['ru', ru], ['kk', kk]] as const)('%s plural keys have every form the language needs', (lang, dict) => {
    for (const [key, got] of keyMap(dict)) {
      if (base.get(key)?.length) expect(got, key).toEqual(forms[lang])
    }
  })

  it.each([['en', en], ['ru', ru], ['kk', kk]] as const)('%s values are non-empty and keep the English placeholders', (_lang, dict) => {
    const vars = (s: string) => [...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort()
    const flat = (o: Record<string, unknown>, p = ''): [string, string][] =>
      Object.entries(o).flatMap(([k, v]) => (typeof v === 'string' ? [[p + k, v] as [string, string]] : flat(v as Record<string, unknown>, `${p}${k}.`)))
    const enFlat = new Map(flat(en).map(([k, v]) => [k.replace(PLURAL, ''), v]))
    for (const [k, v] of flat(dict)) {
      expect(v.trim(), k).not.toBe('')
      expect(vars(v).filter((x) => x !== 'count'), k).toEqual(vars(enFlat.get(k.replace(PLURAL, '')) ?? '').filter((x) => x !== 'count'))
    }
  })
})

describe('admin UI in Russian and Kazakh', () => {
  const NOW = new Date('2026-11-29T12:00:00Z').getTime()

  it('formats relative times, durations and activity in the UI language', async () => {
    await i18n.changeLanguage('ru')
    expect(timeAgo(new Date(NOW - 5 * 60_000).toISOString(), NOW)).toBe('5 мин назад')
    expect(fmtProcessing('2026-11-26T14:32:00Z', '2026-11-26T14:36:18Z')).toBe('4 мин 18 с')
    expect(describeActivity({ type: 'job_done', meta: { duration_sec: 2901, lang: 'ru', mode: 'both' } }).detail).toBe('48:21 · RU · Сравнение')
    await i18n.changeLanguage('kk')
    expect(timeAgo(new Date(NOW - 3 * 3_600_000).toISOString(), NOW)).toBe('3 сағ бұрын')
    expect(describeActivity({ type: 'subscription_revoked', meta: { from_plan: 'pro', to_plan: 'free' } }).title).toBe('Жазылым қайтарып алынды: pro → free')
  })

  it('formats Kazakh dates by hand and Kazakh numbers with Russian-style separators', async () => {
    await i18n.changeLanguage('kk')
    expect(fmtDate('2026-12-03T10:00:00')).toBe('3 жел. 2026')
    expect(fmtDateShort('2026-05-09T08:05:00')).toBe('9 мам., 08:05')
    expect(fmtNum(1248.5)).toMatch(/^1\s248,5$/)
    await i18n.changeLanguage('en')
    expect(fmtDate('2026-12-03T10:00:00')).toBe('Dec 03, 2026')
  })

  it('renders the users list in Russian with Russian plurals and number format', async () => {
    mockFetch((url) => {
      if (url === '/api/admin/plans') return { body: PLANS }
      if (url.startsWith('/api/admin/users'))
        return {
          body: {
            items: [{
              id: 'u1', email: 'aigerim@kbtu.kz', name: 'Aigerim', role: 'admin', status: 'blocked', plan: PLANS[1], plan_expires_at: null,
              minutes_used: 412, jobs_count: 3, last_active_at: null, created_at: '2026-08-14T10:00:00Z',
            }],
            total: 1248, page: 1, size: 10, pages: 125,
          },
        }
    })
    renderAdmin(<UsersPage />, '/admin/users', 'ru')
    expect(await screen.findByText('Aigerim')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/^Пользователи/)
    const table = within(screen.getByRole('table'))
    expect(table.getByText('Заблокирован')).toBeInTheDocument()
    expect(table.getByText('админ')).toBeInTheDocument()
    expect(table.getByText('412 / 600 мин')).toBeInTheDocument()
    expect(table.getByText('Никогда')).toBeInTheDocument()
    // 1248 -> "1 248" with a no-break space; "из 1 248 пользователей" (many form)
    expect(screen.getByText(/Показано 1–10 из 1\s248 пользователей/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Добавить пользователя' })).toBeInTheDocument()
  })

  it('renders the revoke dialog in Kazakh', async () => {
    mockFetch(() => undefined)
    renderAdmin(
      <RevokePlanModal user={{ id: 'u1', name: 'Aruzhan', email: 'a@kbtu.kz' }} planName="Pro" expiresAt={null} onClose={() => {}} />,
      '/',
      'kk',
    )
    expect(screen.getByRole('dialog', { name: 'Pro тарифін қайтарып алу керек пе?' })).toBeInTheDocument()
    expect(screen.getByText(/Aruzhan Pro тарифінен бірден айырылып, Free тарифіне ауысады/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Бас тарту' })).toBeInTheDocument()
  })
})
