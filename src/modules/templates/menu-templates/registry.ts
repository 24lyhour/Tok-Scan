/**
 * Guest menu templates (decided 2026-11-30) — THE list. Each template is data only: a palette,
 * fonts and a layout style. Every template renders the same guest screens (one data contract),
 * so ordering behaves the same everywhere; payment screens and status colours stay tok-scan's
 * (guide p.25). Names, descriptions and "best for" are texts in src/i18n/<lang>/templates.ts.
 *
 * Colours are brand data (allowed as hex here): `text`/`muted` on `background`, and `onAccent`
 * on `accent`, must pass WCAG AA (checked by registry.test.ts) — e.g. champagne gold is only an
 * accent, never a text colour.
 */
import { MENU_TEMPLATE_ACCESS, type PlanTier } from '@/modules/core'

import { contrastRatio } from './contrast'

export const MENU_TEMPLATE_IDS = [
     'pure-elegance',
     'maison-luxe',
     'minimal-atelier',
     'rustic-harvest',
     'urban-bites',
     'grand-hospitality',
] as const
export type MenuTemplateId = (typeof MENU_TEMPLATE_IDS)[number]

/** The one template every plan may use (free trial + Starter) — change it here only */
export const FREE_MENU_TEMPLATE: MenuTemplateId = 'pure-elegance'

/** Heading font of a template (body text is always Inter + Kantumruy Pro for Khmer) */
export const TEMPLATE_FONTS = ['playfair', 'cormorant', 'fraunces', 'archivo', 'inter'] as const
export type TemplateFont = (typeof TEMPLATE_FONTS)[number]

export type TemplatePalette = {
     /** Page background */
     background: string
     /** Cards, sheets */
     surface: string
     /** Main text */
     text: string
     /** Secondary text (descriptions, meta) */
     muted: string
     /** Highlights: selected chip, prices, buttons */
     accent: string
     /** Text and icons on `accent` */
     onAccent: string
     /** Thin separators */
     border: string
     /** Welcome hero (S01) */
     hero: string
     onHero: string
}

export type MenuTemplate = {
     id: MenuTemplateId
     palette: TemplatePalette
     headingFont: TemplateFont
     /** list = rows with a thumbnail · cards = large photo cards · editorial = big photos, airy */
     layout: 'list' | 'cards' | 'editorial'
     /** Corner rounding of cards */
     radius: 'sm' | 'md' | 'lg'
     /** Cards: thin border only, or a soft shadow */
     cardStyle: 'outline' | 'shadow'
}

export const MENU_TEMPLATES: Record<MenuTemplateId, MenuTemplate> = {
     'pure-elegance': {
          id: 'pure-elegance',
          palette: {
               background: '#FFFFFF',
               surface: '#F8F7F4',
               text: '#202124',
               muted: '#5F6368',
               // Deeper gold, so buttons and chips carry WHITE text (5 : 1) — soft champagne gold
               // #C5A46D only passes with dark text (decided 2026-12-02, design-guide §7)
               accent: '#8C6A2F',
               onAccent: '#FFFFFF',
               border: '#EEEEEE',
               hero: '#F8F7F4',
               onHero: '#202124',
          },
          headingFont: 'cormorant',
          layout: 'editorial',
          radius: 'md',
          cardStyle: 'outline',
     },
     'maison-luxe': {
          id: 'maison-luxe',
          palette: {
               background: '#0E1320',
               surface: '#161C2C',
               text: '#F4EFE6',
               muted: '#B4AEA4',
               accent: '#C9A45C',
               onAccent: '#0E1320',
               border: '#2A3145',
               hero: '#0A0E18',
               onHero: '#F4EFE6',
          },
          headingFont: 'playfair',
          layout: 'editorial',
          radius: 'sm',
          cardStyle: 'outline',
     },
     'minimal-atelier': {
          id: 'minimal-atelier',
          palette: {
               background: '#FBF8F3',
               surface: '#FFFFFF',
               text: '#2B2B2B',
               muted: '#6E6A63',
               accent: '#2B2B2B',
               onAccent: '#FFFFFF',
               border: '#ECE7DF',
               hero: '#FFFFFF',
               onHero: '#2B2B2B',
          },
          headingFont: 'inter',
          layout: 'list',
          radius: 'lg',
          cardStyle: 'outline',
     },
     'rustic-harvest': {
          id: 'rustic-harvest',
          palette: {
               background: '#F3EBDD',
               surface: '#FBF6EE',
               text: '#3B2A1E',
               muted: '#6E5C49',
               accent: '#5E6B30',
               onAccent: '#FFFFFF',
               border: '#E2D6C2',
               hero: '#5E6B30',
               onHero: '#FBF6EE',
          },
          headingFont: 'fraunces',
          layout: 'cards',
          radius: 'lg',
          cardStyle: 'shadow',
     },
     'urban-bites': {
          id: 'urban-bites',
          palette: {
               background: '#0B0B0B',
               surface: '#171717',
               text: '#FFFFFF',
               muted: '#A3A3A3',
               accent: '#FF6B1A',
               onAccent: '#0B0B0B',
               border: '#262626',
               hero: '#FF6B1A',
               onHero: '#0B0B0B',
          },
          headingFont: 'archivo',
          layout: 'cards',
          radius: 'md',
          cardStyle: 'shadow',
     },
     'grand-hospitality': {
          id: 'grand-hospitality',
          palette: {
               background: '#F8F5EE',
               surface: '#FFFFFF',
               text: '#14213D',
               muted: '#5B6475',
               accent: '#C8A96A',
               onAccent: '#14213D',
               border: '#E8E1D3',
               hero: '#14213D',
               onHero: '#F8F5EE',
          },
          headingFont: 'cormorant',
          layout: 'editorial',
          radius: 'sm',
          cardStyle: 'outline',
     },
}

export const isMenuTemplateId = (value: unknown): value is MenuTemplateId =>
     MENU_TEMPLATE_IDS.some((id) => id === value)

/** The template to show: the saved one, or the free one when it's missing or unknown */
export function menuTemplateOf(id: unknown): MenuTemplate {
     return MENU_TEMPLATES[isMenuTemplateId(id) ? id : FREE_MENU_TEMPLATE]
}

/** May an organization on `plan` use this template? Free template: always; others: Growth and up. */
export function canUseMenuTemplate(id: MenuTemplateId, plan: PlanTier): boolean {
     return id === FREE_MENU_TEMPLATE || MENU_TEMPLATE_ACCESS[plan] === 'all'
}

/** A dark template (light text on a dark background) — e.g. to show the light tok-scan logo */
export function isDarkTemplate(template: MenuTemplate): boolean {
     const bg = template.palette.background
     return contrastRatio(bg, '#FFFFFF') > contrastRatio(bg, '#000000')
}
