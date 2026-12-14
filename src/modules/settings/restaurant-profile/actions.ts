'use server'

import { revalidatePath } from 'next/cache'

import { ownMediaId, uploadMedia } from '@/modules/core/payload'
import { getWritableOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formValues } from '@/shared/lib/validation'

import { type SettingsFormState, validate } from '../validation/errors'
import {
     type RestaurantProfileField,
     restaurantProfileSchema,
} from '../validation/restaurant-profile.schema'

/**
 * Save the organization's profile: logo, cover, description and social links (every branch).
 * Owner / admin only, written with the access rules on (Payload checks the social links again).
 */
export async function saveRestaurantProfile(
     _prev: SettingsFormState<RestaurantProfileField>,
     formData: FormData,
): Promise<SettingsFormState<RestaurantProfileField>> {
     const { payload, user, organization, canSetUp: canEdit } = await getWritableOrgContext()
     if (!canEdit) return { status: 'error', formError: 'generic' }

     const result = validate(restaurantProfileSchema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     const p = result.data
     const upload = (file: File, alt: string) =>
          uploadMedia(payload, { file, alt, tenant: organization.id, user })
     // Photos from the media library must be this restaurant's own images
     const own = (id: number | null) => (id ? ownMediaId(payload, id, organization.id) : null)
     const [libraryLogo, libraryCover] = await Promise.all([own(p.logoId), own(p.coverId)])
     if (p.logoId && libraryLogo === null)
          return { status: 'error', fieldErrors: { logo: 'photoType' } }
     if (p.coverId && libraryCover === null)
          return { status: 'error', fieldErrors: { cover: 'photoType' } }

     try {
          // A new file replaces the image; "remove" clears it; otherwise it stays
          const logo = p.logo
               ? await upload(p.logo, `${organization.name} logo`)
               : libraryLogo
                 ? libraryLogo
                 : p.removeLogo
                   ? null
                   : undefined
          const cover = p.cover
               ? await upload(p.cover, `${organization.name} cover`)
               : libraryCover
                 ? libraryCover
                 : p.removeCover
                   ? null
                   : undefined
          await payload.update({
               collection: 'organizations',
               id: organization.id,
               data: {
                    description: p.description,
                    social: p.social,
                    ...(logo !== undefined ? { logo } : {}),
                    ...(cover !== undefined ? { cover } : {}),
               },
               user,
               overrideAccess: false,
          })
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Restaurant profile: saving failed' })
          return { status: 'error', formError: 'generic' }
     }

     revalidatePath(APP_ROUTES.settingsProfile)
     revalidatePath(APP_ROUTES.menuDesign)
     return { status: 'idle' }
}
