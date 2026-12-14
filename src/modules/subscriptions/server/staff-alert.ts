import 'server-only'

import type { Payload } from 'payload'

import { getNamespace } from '@/i18n/messages'
import { getPublicOrigin } from '@/modules/tenancy'
import { CONSOLE_ROUTES } from '@/shared/config/app-routes'
import { brandedEmailHtml } from '@/shared/email/branded-email'
import { formatDate, interpolate, localizeDigits } from '@/shared/i18n/format'

import type { StaffProblem } from '../logic/staff-alert'

/** Staff emails are in English: tok-scan staff accounts have no language of their own */
const STAFF_LOCALE = 'en' as const

/** The alert's lines, one per problem, each naming its restaurant */
export function staffAlertLines(problems: StaffProblem[], names: Map<number, string>): string[] {
     const m = getNamespace(STAFF_LOCALE, 'subscriptions').staffAlert
     return problems.map((p) =>
          interpolate(m.problems[p.kind], {
               restaurant: p.organizationId
                    ? (names.get(p.organizationId) ??
                      interpolate(m.unknown, { id: String(p.organizationId) }))
                    : '',
               message: p.message ?? '',
               count: localizeDigits(p.count ?? 0, STAFF_LOCALE),
          }),
     )
}

/**
 * Tells tok-scan staff what the daily plan job couldn't do by itself (logic/staff-alert.ts): one
 * email to every staff account (the `admins` table), linking to the console. Logged too, so it is
 * seen in Vercel's logs even when the email can't go. True when sent.
 */
export async function alertStaff(
     payload: Payload,
     problems: StaffProblem[],
     now = new Date(),
): Promise<boolean> {
     if (!problems.length) return false
     payload.logger.warn({ msg: 'Plan & billing: staff alert', problems })
     try {
          const { docs: staff } = await payload.find({
               collection: 'admins',
               pagination: false,
               depth: 0,
               overrideAccess: true,
          })
          const to = staff.map((a) => a.email).filter(Boolean)
          if (!to.length) {
               payload.logger.error({ msg: 'Plan & billing: no staff account to alert' })
               return false
          }
          const ids = [
               ...new Set(problems.flatMap((p) => (p.organizationId ? [p.organizationId] : []))),
          ]
          const orgs = ids.length
               ? await payload.find({
                      collection: 'organizations',
                      where: { id: { in: ids } },
                      pagination: false,
                      depth: 0,
                      overrideAccess: true,
                 })
               : { docs: [] }
          const names = new Map(orgs.docs.map((o) => [o.id, o.name]))
          const m = getNamespace(STAFF_LOCALE, 'subscriptions').staffAlert
          const origin = await getPublicOrigin()
          const subject = interpolate(m.subject, {
               count: localizeDigits(problems.length, STAFF_LOCALE),
          })
          await payload.sendEmail({
               to,
               subject,
               html: brandedEmailHtml({
                    locale: STAFF_LOCALE,
                    origin,
                    subject,
                    preheader: m.preheader,
                    title: m.title,
                    paragraphs: [interpolate(m.intro, { date: formatDate(now, STAFF_LOCALE) })],
                    list: staffAlertLines(problems, names),
                    button: {
                         label: m.button,
                         url: new URL(CONSOLE_ROUTES.home, origin).toString(),
                    },
                    footer: m.footer,
               }),
          })
          return true
     } catch (error) {
          payload.logger.error({ err: error, msg: 'Plan & billing: staff alert not sent' })
          return false
     }
}
