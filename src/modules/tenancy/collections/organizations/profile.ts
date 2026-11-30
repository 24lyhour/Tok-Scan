/**
 * The organization's public profile — the same for every branch: name, logo, cover, description,
 * social links. Edited in Settings → Restaurant profile; shown on the guest menu. Pure mapping.
 */
import type { Organization } from '@/payload-types'

import { type SocialNetwork } from './constants'

export type OrganizationProfile = {
     name: string
     logoUrl: string | null
     coverUrl: string | null
     description: Organization['description'] | null
     social: Record<SocialNetwork, string>
}

const urlOf = (media: Organization['logo']) => (typeof media === 'object' && media?.url) || null

export function organizationProfileOf(organization: Organization): OrganizationProfile {
     const link = (n: SocialNetwork) => organization.social?.[n] ?? ''
     return {
          name: organization.name,
          logoUrl: urlOf(organization.logo),
          coverUrl: urlOf(organization.cover),
          description: organization.description ?? null,
          social: {
               facebook: link('facebook'),
               instagram: link('instagram'),
               tiktok: link('tiktok'),
               telegram: link('telegram'),
          },
     }
}
