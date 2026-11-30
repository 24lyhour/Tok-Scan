/** Log out — Zod schema for the server action (every server action checks its input with Zod). */
import { z } from 'zod'

import { CONSOLE_ROUTES } from '@/shared/config/app-routes'

import { authRoutes } from '../routes'

/**
 * Where to land after logging out: one of OUR login pages (owners' /login or the staff login),
 * never another site. Anything else — missing, unknown, a full URL — goes to /login.
 */
export const logoutSchema = z.object({
     next: z.enum([authRoutes.login, CONSOLE_ROUTES.login]).catch(authRoutes.login),
})
