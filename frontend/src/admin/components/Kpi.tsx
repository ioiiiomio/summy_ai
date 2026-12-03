import { ArrowDown, ArrowUp } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { fmtNum } from '../utils'

/** "+12%" / "−3.4%" change over the last 30 days. Nothing when there is no baseline (null). */
export function TrendBadge({ value }: { value: number | null | undefined }) {
  const { t } = useTranslation()
  if (value == null) return null
  const down = value < 0
  return (
    <span className={`adm-trend ${down ? 'is-down' : 'is-up'}`} title={t('admin.kpi.trendTitle')}>
      {down ? <ArrowDown size={13} aria-hidden /> : <ArrowUp size={13} aria-hidden />}
      {down ? '−' : '+'}{fmtNum(Math.abs(value))}%
      <span className="sr-only">{t('admin.kpi.trendSr')}</span>
    </span>
  )
}

export function Kpi({ icon, label, value, trend }: { icon: ReactNode; label: string; value: string; trend?: number | null }) {
  return (
    <div className="adm-card adm-kpi">
      <span className="adm-kpi-icon" aria-hidden>{icon}</span>
      <div className="adm-kpi-body">
        <span className="adm-kpi-label">{label}</span>
        <div className="adm-kpi-row">
          <span className="adm-kpi-value">{value}</span>
          <TrendBadge value={trend} />
        </div>
      </div>
    </div>
  )
}
