/**
 * Legal pages DATA — the section order and the date of the last change. The words are in
 * `src/i18n/<lang>/legal.ts` (keyed by these ids). Update LEGAL_UPDATED whenever the text changes.
 */
export const LEGAL_UPDATED = '2026-12-01'

export const PRIVACY_SECTIONS = [
     'who',
     'collect',
     'use',
     'payments',
     'cookies',
     'providers',
     'keep',
     'rights',
     'changes',
] as const
export type PrivacySectionId = (typeof PRIVACY_SECTIONS)[number]

export const TERMS_SECTIONS = [
     'agreement',
     'service',
     'account',
     'plans',
     'content',
     'payments',
     'fairUse',
     'availability',
     'liability',
     'ending',
     'law',
] as const
export type TermsSectionId = (typeof TERMS_SECTIONS)[number]

export type LegalDoc = 'privacy' | 'terms'
