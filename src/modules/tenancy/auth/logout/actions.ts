'use server'

import { redirect } from 'next/navigation'

import { formValues } from '@/shared/lib/validation'

import { getCurrentUser } from '../server/current-user'
import { clearAuthCookie, endSession } from '../server/session'
import { logoutSchema } from './schema'

/**
 * Log out on the server: end this session, then ALWAYS delete the cookie, so nothing (an expired
 * token, a refused request) can leave the browser signed in.
 */
export async function logoutAction(formData: FormData): Promise<never> {
     const { next } = logoutSchema.parse(formValues(formData))
     const { payload, user, staff } = await getCurrentUser()
     const account = user ?? staff
     const sid = (account as { _sid?: string } | null)?._sid
     if (account && sid) {
          await endSession(payload, staff ? 'admins' : 'users', account.id, sid).catch(
               (error: unknown) =>
                    payload.logger.error({ err: error, msg: 'Logout: could not end the session' }),
          )
     }
     await clearAuthCookie(payload)
     redirect(next)
}
