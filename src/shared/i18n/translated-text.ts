/**
 * Restaurant content in several languages — a dish name, a category, an option — stored as
 * `{ en, km, zh }`. English is required; the others are optional and fall back to English.
 * (The website's own copy lives in src/i18n; this is for data the restaurant types in.)
 *
 * Plain data, no server imports: safe in client components.
 */
import { defaultLocale, type Locale } from './locales'

type Flat<T> = { [K in keyof T]: T[K] }

/** `{ en: string; km?: string | null; zh?: string | null }` — the exact shape Payload stores */
export type TranslatedText = Flat<{ en: string } & { [L in Exclude<Locale, 'en'>]?: string | null }>

/** Any `{ en?, km?, zh? }` group — a name (English required) or a description (all optional) */
type AnyTranslatedText = { [L in Locale]?: string | null }

/** Is this stored JSON a translated text? (dish names and choices copied into an order) */
export const isTranslatedText = (v: unknown): v is TranslatedText =>
     typeof v === 'object' && v !== null && 'en' in v && typeof v.en === 'string'

/** The text in `locale`, or English when that translation is missing. */
export function pickText(text: AnyTranslatedText | null | undefined, locale: Locale): string {
     if (!text) return ''
     return text[locale]?.trim() || text[defaultLocale] || ''
}

/** Form values → stored text: blank translations are saved as null (= use English). */
export function toTranslatedText(en: string, km = '', zh = ''): TranslatedText {
     return { en: en.trim(), km: km.trim() || null, zh: zh.trim() || null }
}
