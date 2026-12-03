import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { fmtNum, pageWindow } from '../utils'

/** `noun` picks the "Showing 1–10 of 25 users" text (admin.pagination.<noun>, pluralised by total). */
export function Pagination({
  page, pages, total, size, noun, onChange,
}: { page: number; pages: number; total: number; size: number; noun: 'users' | 'subscriptions' | 'jobs'; onChange: (p: number) => void }) {
  const { t } = useTranslation()
  const from = total ? (page - 1) * size + 1 : 0
  const to = Math.min(page * size, total)
  return (
    <div className="adm-pagination">
      <span className="muted" aria-live="polite">
        {t(`admin.pagination.${noun}`, { count: total, from: fmtNum(from), to: fmtNum(to), total: fmtNum(total) })}
      </span>
      {pages > 1 && (
        <nav aria-label={t('admin.pagination.label')} className="adm-pages">
          <button type="button" className="adm-page" aria-label={t('admin.pagination.prev')} disabled={page <= 1} onClick={() => onChange(page - 1)}>
            <ChevronLeft size={16} aria-hidden />
          </button>
          {pageWindow(page, pages).map((p, i) =>
            p === '…' ? (
              <span key={`e${i}`} className="adm-page-gap" aria-hidden>…</span>
            ) : (
              <button
                key={p} type="button" className={`adm-page${p === page ? ' is-active' : ''}`}
                aria-current={p === page ? 'page' : undefined} aria-label={t('admin.pagination.page', { page: p })} onClick={() => onChange(p)}
              >
                {p}
              </button>
            ),
          )}
          <button type="button" className="adm-page" aria-label={t('admin.pagination.next')} disabled={page >= pages} onClick={() => onChange(page + 1)}>
            <ChevronRight size={16} aria-hidden />
          </button>
        </nav>
      )}
    </div>
  )
}
