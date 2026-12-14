/**
 * Branded "reset your password" email (tok-scan logo, green button) in the reader's language — the
 * shared branded layout (src/shared/email).
 */
import type { CollectionConfig, PayloadRequest } from 'payload'

import { getNamespace } from '@/i18n/messages'
import { getServerURL } from '@/shared/config/server-url'
import { brandedEmailHtml } from '@/shared/email/branded-email'
import { interpolate } from '@/shared/i18n/format'
import { isLocale, LOCALE_COOKIE, type Locale } from '@/shared/i18n/locales'

import { authRoutes } from '../routes'

/** What the forgot-password action passes to Payload (`context`) so the email knows the site and language. */
export type ResetEmailContext = { resetOrigin?: string; resetLocale?: Locale }

/** The reset page URL with its single-use token (`staff`: a tok-scan staff account, `admins`). */
export function resetUrl(origin: string, token: string, staff = false): string {
     const url = `${origin.replace(/\/$/, '')}${authRoutes.resetPassword}?token=${encodeURIComponent(token)}`
     return staff ? `${url}&staff=1` : url
}

/** Subject + HTML for one reset email. */
export function resetPasswordEmail({
     origin,
     token,
     name,
     locale,
     staff = false,
}: {
     origin: string
     token: string
     name?: string | null
     locale: Locale
     staff?: boolean
}): { subject: string; html: string } {
     const m = getNamespace(locale, 'auth').resetEmail
     const url = resetUrl(origin, token, staff)
     const html = brandedEmailHtml({
          locale,
          origin,
          subject: m.subject,
          preheader: m.preheader,
          title: m.title,
          paragraphs: [interpolate(m.greeting, { name: name?.trim() || m.friend }), m.body],
          button: { label: m.button, url },
          notes: [m.expiry, m.ignore],
          fallback: { text: m.fallback, url },
          footer: m.footer,
     })
     return { subject: m.subject, html }
}

/** Language and site address for an email sent during this request. */
function emailSettings(req: PayloadRequest): { origin: string; locale: Locale } {
     const context = (req.context ?? {}) as ResetEmailContext
     const cookieLocale = req.headers
          ?.get('cookie')
          ?.match(new RegExp(`(?:^|;\\s*)${LOCALE_COOKIE}=([^;]+)`))?.[1]
     const host = req.headers?.get('x-forwarded-host') ?? req.headers?.get('host')
     const proto =
          req.headers?.get('x-forwarded-proto') ??
          (host?.startsWith('localhost') ? 'http' : 'https')
     return {
          origin:
               context.resetOrigin ||
               getServerURL() ||
               (host ? `${proto}://${host}` : 'http://localhost:3000'),
          locale: context.resetLocale ?? (isLocale(cookieLocale) ? cookieLocale : 'en'),
     }
}

/**
 * `auth.forgotPassword` for an auth table: Payload's reset email, branded, linking to tok-scan's
 * /reset-password page (also when the reset is started from Payload's admin).
 *   users:  brandedForgotPassword()          admins: brandedForgotPassword({ staff: true })
 */
export function brandedForgotPassword({ staff = false }: { staff?: boolean } = {}): NonNullable<
     Exclude<CollectionConfig['auth'], boolean | undefined>['forgotPassword']
> {
     return {
          generateEmailSubject: (args) => {
               const locale = args?.req ? emailSettings(args.req).locale : 'en'
               return getNamespace(locale, 'auth').resetEmail.subject
          },
          generateEmailHTML: (args) => {
               const settings = args?.req
                    ? emailSettings(args.req)
                    : { origin: getServerURL() || 'http://localhost:3000', locale: 'en' as const }
               const name = (args?.user as { name?: string | null } | undefined)?.name
               return resetPasswordEmail({ ...settings, token: args?.token ?? '', name, staff })
                    .html
          },
     }
}
