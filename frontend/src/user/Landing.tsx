import {
  ArrowDown, ArrowRight, AudioLines, Briefcase, ChartColumnIncreasing, CloudUpload, FileText, GraduationCap, Languages,
  Layers, Mic, Play, Plus, Sparkles, Users, Zap,
} from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { LanguageSwitcher } from '../ui/LanguageSwitcher'
import { Logo, LogoMark } from '../ui/Logo'
import './user.css'

/* ------------------------------------------------------------------ decorative pieces (aria-hidden) */

const HERO_BARS = [14, 26, 18, 34, 22, 40, 28, 16, 36, 24, 30, 14, 26, 38, 20, 30, 16, 24]
const CTA_BARS = [26, 44, 30, 60, 38, 74, 50, 30, 64, 42, 54, 28, 46]

/** Audio file -> arrow -> summary card. */
function HeroVisual() {
  const { t } = useTranslation()
  return (
    <div className="land-visual" aria-hidden>
      <div className="land-audio">
        <span className="land-play"><Play size={18} fill="currentColor" /></span>
        <div className="land-wave">{HERO_BARS.map((h, i) => <i key={i} style={{ height: h }} />)}</div>
        <div className="land-file"><strong>interview.mp3</strong><span>48:21</span></div>
      </div>
      <ArrowDown className="land-arrow" size={30} strokeWidth={2.2} />
      <div className="land-summary">
        <div className="land-summary-head"><Sparkles size={18} />{t('landing.visual.summary')}</div>
        {[100, 84, 58].map((w, i) => <div key={i} className="land-line"><i /><span style={{ width: `${w}%` }} /></div>)}
      </div>
    </div>
  )
}

/** A small, simplified picture of the app: sidebar + a finished summary. */
function AppMockup() {
  const { t } = useTranslation()
  return (
    <div className="land-mock" aria-hidden>
      <div className="land-mock-side">
        <div className="land-mock-logo"><LogoMark size={18} /><strong>Summy</strong></div>
        <div className="land-mock-new"><Plus size={14} />{t('landing.mock.newRecording')}</div>
        {[78, 56, 62].map((w, i) => (
          <div key={i} className={`land-mock-item ${i === 0 ? 'active' : ''}`}><i /><span style={{ width: `${w}%` }} /></div>
        ))}
      </div>
      <div className="land-mock-main">
        <strong className="land-mock-title">{t('landing.mock.title')}</strong>
        <div className="land-mock-tabs">
          <span>{t('landing.mock.transcript')}</span>
          <span className="active">{t('landing.mock.summary')}</span>
        </div>
        <div className="land-mock-card">
          <div className="land-mock-label"><i className="dot-lime" />{t('landing.mock.keyPoints')}</div>
          {[92, 74, 66].map((w, i) => <div key={i} className="land-line sm"><i /><span style={{ width: `${w}%` }} /></div>)}
          <div className="land-mock-label" style={{ marginTop: 10 }}><i className="dot-indigo" />{t('landing.mock.topics')}</div>
          <div className="land-mock-chips">{[0, 1, 2].map((i) => <span key={i}><i /></span>)}</div>
        </div>
      </div>
    </div>
  )
}

function IconTile({ children, tone = 'indigo' }: { children: ReactNode; tone?: 'indigo' | 'lime' }) {
  return <span className={`land-icon land-icon-${tone}`} aria-hidden>{children}</span>
}

/* ------------------------------------------------------------------ page */

const STRIP = [
  { key: 'transcribe', icon: <Mic size={22} /> },
  { key: 'score', icon: <Layers size={22} /> },
  { key: 'summary', icon: <FileText size={22} /> },
] as const

const STEPS = [
  { key: 'upload', icon: <CloudUpload size={22} /> },
  { key: 'transcribe', icon: <AudioLines size={22} /> },
  { key: 'analyze', icon: <Layers size={22} /> },
  { key: 'summary', icon: <FileText size={22} /> },
] as const

const FEATURES = [
  { key: 'speakers', icon: <Users size={20} /> },
  { key: 'importance', icon: <Sparkles size={20} /> },
  { key: 'smartSummary', icon: <FileText size={20} /> },
  { key: 'languages', icon: <Languages size={20} /> },
  { key: 'fast', icon: <Zap size={20} /> },
] as const

const AUDIENCES = [
  { key: 'students', icon: <GraduationCap size={26} />, tone: 'indigo' },
  { key: 'researchers', icon: <ChartColumnIncreasing size={26} />, tone: 'lime' },
  { key: 'professionals', icon: <Briefcase size={26} />, tone: 'indigo' },
] as const

export default function Landing() {
  const { t } = useTranslation()

  return (
    <div className="land">
      <header className="land-header">
        <Link to="/" aria-label="Summy"><Logo size={26} /></Link>
        <nav className="land-nav" aria-label={t('shell.mainNav')}>
          <a href="#features">{t('landing.nav.features')}</a>
          <a href="#how">{t('landing.nav.how')}</a>
        </nav>
        <div className="land-header-actions">
          <LanguageSwitcher />
          <Link to="/login" className="btn btn-sm">{t('landing.nav.login')}</Link>
          <Link to="/register" className="btn btn-sm btn-lime">{t('landing.nav.start')}</Link>
        </div>
      </header>

      <main>
        {/* ---------- hero ---------- */}
        <section className="land-hero">
          <div className="land-hero-text">
            <h1 className="land-title">
              <span className="land-title-line">{t('landing.hero.titleA')}</span>
              <span className="land-title-line">{t('landing.hero.titleB')}</span>
              <span className="land-hl">{t('landing.hero.titleHighlight')}</span>
            </h1>
            <p className="land-lead">{t('landing.hero.text')}</p>
            <div className="land-cta-row">
              <Link to="/register" className="btn btn-primary btn-lg">{t('landing.ctaStart')}<ArrowRight size={18} aria-hidden /></Link>
              <a href="#how" className="btn btn-lg"><Play size={16} aria-hidden />{t('landing.ctaHow')}</a>
            </div>
          </div>
          <HeroVisual />
        </section>

        <section className="land-wrap" aria-label={t('landing.strip.label')}>
          <ul className="land-strip">
            {STRIP.map((s) => (
              <li key={s.key}>
                <IconTile>{s.icon}</IconTile>
                <div><strong>{t(`landing.strip.${s.key}.title`)}</strong><p>{t(`landing.strip.${s.key}.text`)}</p></div>
              </li>
            ))}
          </ul>
        </section>

        {/* ---------- how it works ---------- */}
        <section id="how" className="land-wrap land-section">
          <h2 className="land-h2">{t('landing.how.title')}</h2>
          <p className="land-sub">{t('landing.how.subtitle')}</p>
          <ol className="land-steps">
            {STEPS.map((s, i) => (
              <li key={s.key} className="land-step">
                <IconTile>{s.icon}</IconTile>
                <h3>{i + 1}. {t(`landing.how.${s.key}.title`)}</h3>
                <p>{t(`landing.how.${s.key}.text`)}</p>
                {i < STEPS.length - 1 && <ArrowRight className="land-step-arrow" size={20} aria-hidden />}
              </li>
            ))}
          </ol>
        </section>

        {/* ---------- features ---------- */}
        <section id="features" className="land-wrap land-section">
          <h2 className="land-h2">{t('landing.features.title')}</h2>
          <p className="land-sub">{t('landing.features.subtitle')}</p>
          <div className="land-features">
            <AppMockup />
            <ul className="land-feature-list">
              {FEATURES.map((f) => (
                <li key={f.key}>
                  <IconTile>{f.icon}</IconTile>
                  <div><strong>{t(`landing.features.${f.key}.title`)}</strong><p>{t(`landing.features.${f.key}.text`)}</p></div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ---------- audiences ---------- */}
        <section className="land-wrap land-section">
          <h2 className="land-h2">{t('landing.audiences.title')}</h2>
          <p className="land-sub">{t('landing.audiences.subtitle')}</p>
          <ul className="land-audiences">
            {AUDIENCES.map((a) => (
              <li key={a.key} className={`land-audience land-audience-${a.tone}`}>
                <span className={`land-aud-icon ${a.tone}`} aria-hidden>{a.icon}</span>
                <div><strong>{t(`landing.audiences.${a.key}.title`)}</strong><p>{t(`landing.audiences.${a.key}.text`)}</p></div>
              </li>
            ))}
          </ul>
        </section>

        {/* ---------- final call to action ---------- */}
        <section className="land-wrap land-section">
          <div className="land-banner">
            <div>
              <h2>{t('landing.banner.title')}</h2>
              <p>{t('landing.banner.text')}</p>
            </div>
            <div className="land-banner-wave" aria-hidden>{CTA_BARS.map((h, i) => <i key={i} style={{ height: h }} />)}</div>
            <Link to="/register" className="btn btn-lg land-banner-btn">{t('landing.ctaStart')}<ArrowRight size={18} aria-hidden /></Link>
          </div>
        </section>
      </main>
      <footer className="land-footer">{t('landing.footer')}</footer>
    </div>
  )
}
