import i18n from 'i18next'
import LanguageDetector from 'i18next-browser-languagedetector'
import { initReactI18next } from 'react-i18next'
import en from './locales/en.json'
import kk from './locales/kk.json'
import ru from './locales/ru.json'
import adminEn from './locales/admin.en.json'
import adminKk from './locales/admin.kk.json'
import adminRu from './locales/admin.ru.json'
import resultsEn from './locales/results.en.json'
import resultsKk from './locales/results.kk.json'
import resultsRu from './locales/results.ru.json'

export const LANGUAGES = ['en', 'ru', 'kk'] as const
export type UiLang = (typeof LANGUAGES)[number]

void i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    // `results.*` and `admin.*` strings live in their own files (owned by the Results screen and the admin panel)
    resources: {
      en: { translation: { ...en, results: resultsEn, admin: adminEn } },
      ru: { translation: { ...ru, results: resultsRu, admin: adminRu } },
      kk: { translation: { ...kk, results: resultsKk, admin: adminKk } },
    },
    supportedLngs: LANGUAGES as unknown as string[],
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
    detection: { order: ['localStorage', 'navigator'], lookupLocalStorage: 'summyai.lang', caches: ['localStorage'] },
  })

i18n.on('languageChanged', (lng) => {
  document.documentElement.lang = lng
})
document.documentElement.lang = i18n.language

/** Current UI language as one of LANGUAGES. */
export const uiLang = (): UiLang => {
  const lang = (i18n.resolvedLanguage ?? i18n.language ?? 'en').slice(0, 2)
  return lang === 'ru' || lang === 'kk' ? lang : 'en'
}

/**
 * Intl locale for NUMBERS in the current UI language. Kazakh uses the same separators as Russian ("1 248,5"), and
 * many browsers (Chrome included) ship without Kazakh Intl data and fall back to "1,248.5", so kk maps to ru-RU.
 * Kazakh dates are formatted by hand for the same reason (see admin/utils.ts).
 */
export function intlLocale(): string {
  const lang = uiLang()
  return lang === 'en' ? 'en-US' : 'ru-RU'
}

export default i18n
