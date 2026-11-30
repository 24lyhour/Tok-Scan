import { describe, expect, it } from 'vitest'

import { contrastRatio } from './contrast'
import {
     canUseMenuTemplate,
     FREE_MENU_TEMPLATE,
     isDarkTemplate,
     MENU_TEMPLATE_IDS,
     MENU_TEMPLATES,
     menuTemplateOf,
} from './registry'

const AA = 4.5

describe('menu templates', () => {
     it('has the 6 templates, one of them free', () => {
          expect(MENU_TEMPLATE_IDS).toHaveLength(6)
          expect(MENU_TEMPLATE_IDS).toContain(FREE_MENU_TEMPLATE)
          for (const id of MENU_TEMPLATE_IDS) expect(MENU_TEMPLATES[id].id).toBe(id)
     })

     it.each(MENU_TEMPLATE_IDS)('%s: every text colour is readable (WCAG AA)', (id) => {
          const p = MENU_TEMPLATES[id].palette
          expect(contrastRatio(p.text, p.background)).toBeGreaterThanOrEqual(AA)
          expect(contrastRatio(p.text, p.surface)).toBeGreaterThanOrEqual(AA)
          expect(contrastRatio(p.muted, p.background)).toBeGreaterThanOrEqual(AA)
          expect(contrastRatio(p.onAccent, p.accent)).toBeGreaterThanOrEqual(AA)
          expect(contrastRatio(p.onHero, p.hero)).toBeGreaterThanOrEqual(AA)
     })

     it('champagne gold is an accent only — never readable as text on white', () => {
          expect(contrastRatio('#C5A46D', '#FFFFFF')).toBeLessThan(AA)
     })

     it('free trial and Starter: only the free template; Growth and up: all', () => {
          for (const id of MENU_TEMPLATE_IDS) {
               const free = id === FREE_MENU_TEMPLATE
               expect(canUseMenuTemplate(id, 'trial')).toBe(free)
               expect(canUseMenuTemplate(id, 'starter')).toBe(free)
               expect(canUseMenuTemplate(id, 'growth')).toBe(true)
               expect(canUseMenuTemplate(id, 'chain')).toBe(true)
          }
     })

     it('an unknown or missing template falls back to the free one', () => {
          expect(menuTemplateOf('nope').id).toBe(FREE_MENU_TEMPLATE)
          expect(menuTemplateOf(undefined).id).toBe(FREE_MENU_TEMPLATE)
          expect(menuTemplateOf('urban-bites').id).toBe('urban-bites')
     })

     it('knows the dark templates (light tok-scan logo on them)', () => {
          const dark = MENU_TEMPLATE_IDS.filter((id) => isDarkTemplate(MENU_TEMPLATES[id]))
          expect(dark.sort()).toEqual(['maison-luxe', 'urban-bites'])
     })
})
