/**
 * A template → CSS variables on one wrapper element. Guest screens style themselves only with
 * these variables (e.g. `bg-(--tpl-bg)`), so switching template switches every colour and font.
 */
import type { CSSProperties } from 'react'

import { HEADING_FONT_STACK } from './fonts'
import type { MenuTemplate } from './registry'

const RADIUS: Record<MenuTemplate['radius'], string> = { sm: '8px', md: '14px', lg: '20px' }

export function templateStyle(template: MenuTemplate): CSSProperties {
     const p = template.palette
     return {
          '--tpl-bg': p.background,
          '--tpl-surface': p.surface,
          '--tpl-text': p.text,
          '--tpl-muted': p.muted,
          '--tpl-accent': p.accent,
          '--tpl-on-accent': p.onAccent,
          '--tpl-border': p.border,
          '--tpl-hero': p.hero,
          '--tpl-on-hero': p.onHero,
          '--tpl-radius': RADIUS[template.radius],
          '--tpl-heading': HEADING_FONT_STACK[template.headingFont],
          '--tpl-card-shadow':
               template.cardStyle === 'shadow' ? '0 6px 20px -8px rgb(0 0 0 / 0.25)' : 'none',
     }
}
