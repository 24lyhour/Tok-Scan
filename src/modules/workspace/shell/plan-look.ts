import { Building2, Clock, Crown, type LucideIcon, Sparkles } from 'lucide-react'

import type { PlanTier } from '@/modules/core'

/**
 * How each plan looks in the app frame (the top bar's badge, the sidebar's plan card icon): the
 * higher the plan, the richer the badge. Premium and Chain look like a membership card — deep green,
 * gold edge, gold crown / building (decided 2026-12-14). Colours are the global tokens only.
 */
export const PLAN_LOOK: Record<PlanTier, { icon: LucideIcon; badge: string; tint: string }> = {
     trial: {
          icon: Clock,
          badge: 'border border-line bg-white text-ink-2 hover:bg-paper',
          tint: 'text-ink-3',
     },
     starter: {
          icon: Sparkles,
          badge: 'bg-brand-50 text-brand-700 hover:bg-brand-100',
          tint: 'text-brand-600',
     },
     growth: {
          icon: Sparkles,
          badge: 'bg-brand-700 text-white hover:bg-brand-800',
          tint: 'text-saffron-300',
     },
     premium: {
          icon: Crown,
          badge: 'bg-linear-to-br from-brand-800 to-brand-900 text-saffron-100 shadow-raised ring-1 ring-saffron-500/70 hover:from-brand-700 hover:to-brand-800',
          tint: 'text-saffron-300',
     },
     chain: {
          icon: Building2,
          badge: 'bg-linear-to-br from-brand-800 to-brand-900 text-saffron-100 shadow-raised ring-1 ring-saffron-500/70 hover:from-brand-700 hover:to-brand-800',
          tint: 'text-saffron-300',
     },
}
