/**
 * Heading fonts of the menu templates. Each Latin display font is paired with a Khmer font, because
 * elegant serif fonts have no Khmer letters (Khmer menus would otherwise fall back to a default).
 * Not preloaded: the browser downloads only the fonts the chosen template uses.
 */
import {
     Archivo,
     Cormorant_Garamond,
     Fraunces,
     Noto_Serif_Khmer,
     Playfair_Display,
} from 'next/font/google'

import type { TemplateFont } from './registry'

const playfair = Playfair_Display({
     subsets: ['latin'],
     variable: '--font-tpl-playfair',
     display: 'swap',
     preload: false,
})
const cormorant = Cormorant_Garamond({
     subsets: ['latin'],
     weight: ['500', '600', '700'],
     variable: '--font-tpl-cormorant',
     display: 'swap',
     preload: false,
})
const fraunces = Fraunces({
     subsets: ['latin'],
     variable: '--font-tpl-fraunces',
     display: 'swap',
     preload: false,
})
const archivo = Archivo({
     subsets: ['latin'],
     variable: '--font-tpl-archivo',
     display: 'swap',
     preload: false,
})
const serifKhmer = Noto_Serif_Khmer({
     subsets: ['khmer'],
     variable: '--font-tpl-serif-khmer',
     display: 'swap',
     preload: false,
})

/** Put on a wrapper so its templates can use their fonts */
export const templateFontVariables = [playfair, cormorant, fraunces, archivo, serifKhmer]
     .map((f) => f.variable)
     .join(' ')

/** Heading font stack per template font: display font → Khmer pairing → system fallback */
export const HEADING_FONT_STACK: Record<TemplateFont, string> = {
     playfair: 'var(--font-tpl-playfair), var(--font-tpl-serif-khmer), Georgia, serif',
     cormorant: 'var(--font-tpl-cormorant), var(--font-tpl-serif-khmer), Georgia, serif',
     fraunces: 'var(--font-tpl-fraunces), var(--font-tpl-serif-khmer), Georgia, serif',
     archivo: 'var(--font-tpl-archivo), var(--font-kantumruy), system-ui, sans-serif',
     inter: 'var(--font-inter), var(--font-kantumruy), system-ui, sans-serif',
}
