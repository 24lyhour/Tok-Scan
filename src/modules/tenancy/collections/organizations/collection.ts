import type { CollectionConfig } from 'payload'

import { PLAN_PERIODS, PLAN_TIERS } from '@/modules/core'
import { defaultLocale, localeCodes } from '@/shared/i18n/locales'
import { isTelegramChatId, TELEGRAM_ALERTS, TELEGRAM_LIMITS } from '@/shared/lib/telegram'
import { guestPaymentsField, posPaymentsField } from '@/modules/payment-methods/payload'
import { FREE_MENU_TEMPLATE, MENU_TEMPLATE_IDS } from '@/modules/templates/rules'
import {
     ADMIN_GROUPS,
     nobody,
     orgManagersUpdate,
     orgMembersRead,
     ADMINS_SLUG,
     superAdminOnly,
     translatedTextField,
} from '@/modules/core/payload'
import {
     BUSINESS_TYPES,
     DEFAULT_BRAND_COLOR,
     isSocialLink,
     ONBOARDING_STEPS,
     ORG_STATUSES,
     ORGANIZATION_LIMITS,
     SOCIAL_NETWORKS,
} from './constants'
import { requireUnlockedTemplate } from './hooks/require-unlocked-template'
import { trackStatusChange } from './hooks/track-status-change'
import { accountsField, shiftsField } from '../../shifts/fields'
import { checkSlugFormat, slugify } from './slug'

/**
 * Organizations — the Payload multi-tenant "tenant": one restaurant business (Module 14 §3.1).
 * Created by onboarding (server action, overrideAccess); never hard-deleted.
 */
export const Organizations: CollectionConfig = {
     slug: 'organizations',
     admin: {
          useAsTitle: 'name',
          // Super-admin console: who signed up, their state, when
          defaultColumns: ['name', 'slug', 'status', 'owner', 'trialEndsAt', 'createdAt'],
          listSearchableFields: ['name', 'slug', 'code'],
          group: ADMIN_GROUPS.platform,
     },
     hooks: { beforeChange: [trackStatusChange, requireUnlockedTemplate] },
     access: {
          read: orgMembersRead,
          // Created by the onboarding action (server code); never deleted — closed instead
          create: superAdminOnly,
          update: orgManagersUpdate,
          delete: nobody,
     },
     fields: [
          { name: 'name', type: 'text', required: true, maxLength: ORGANIZATION_LIMITS.name },
          {
               name: 'slug',
               type: 'text',
               required: true,
               unique: true,
               index: true,
               admin: { description: 'Menu web address: tok-scan.store/r/<slug>' },
               hooks: {
                    beforeValidate: [
                         ({ value }) => (typeof value === 'string' ? slugify(value) : value),
                    ],
               },
               validate: (value: unknown) => {
                    const problem = checkSlugFormat(String(value ?? ''))
                    return problem ? `Invalid web address (${problem})` : true
               },
          },
          {
               name: 'code',
               type: 'text',
               required: true,
               unique: true,
               maxLength: ORGANIZATION_LIMITS.code,
               admin: { description: 'Short code used in invoice and order numbers, e.g. MHB' },
          },
          { name: 'logo', type: 'upload', relationTo: 'media' },
          // Guest menu profile (guide p.25): cover photo, short description, social links
          { name: 'cover', type: 'upload', relationTo: 'media' },
          translatedTextField({
               name: 'description',
               maxLength: ORGANIZATION_LIMITS.description,
               textarea: true,
          }),
          {
               name: 'social',
               type: 'group',
               fields: SOCIAL_NETWORKS.map((network) => ({
                    name: network,
                    type: 'text' as const,
                    maxLength: ORGANIZATION_LIMITS.social,
                    // Same rule as the Settings form (the API can't store a broken link)
                    validate: (value: unknown) => {
                         const link = String(value ?? '')
                         if (link.length > ORGANIZATION_LIMITS.social) return 'tooLong'
                         return isSocialLink(link) || 'linkInvalid'
                    },
               })),
          },
          {
               // Telegram alerts (Settings → Notifications): the restaurant's group that tok-scan's
               // bot posts to (a topic in it, optional) and which alerts it gets
               name: 'telegram',
               type: 'group',
               fields: [
                    {
                         name: 'chatId',
                         type: 'text',
                         maxLength: TELEGRAM_LIMITS.chatId,
                         // Same rule as the Settings form
                         validate: (value: unknown) =>
                              !value || isTelegramChatId(String(value)) || 'telegramChatId',
                    },
                    { name: 'topicId', type: 'number', min: 1, max: TELEGRAM_LIMITS.topicId },
                    // Each bill paid (counter or ABA online): its receipt
                    { name: 'payments', type: 'checkbox', defaultValue: true },
                    // Each refund (money given back): amount, how, why, who, who approved it
                    { name: 'refunds', type: 'checkbox', defaultValue: true },
                    // Each branch's day once it is over: sales, payments, best sellers
                    { name: 'daily', type: 'checkbox', defaultValue: true },
                    // Each staff shift when it closes: sales, money taken, the cash drawer
                    { name: 'shifts', type: 'checkbox', defaultValue: true },
                    // Each alert's own group (decided 2026-12-15): empty = the main group above;
                    // a topic alone = that topic in the main group
                    ...TELEGRAM_ALERTS.flatMap((alert) => [
                         {
                              name: `${alert}ChatId`,
                              type: 'text' as const,
                              maxLength: TELEGRAM_LIMITS.chatId,
                              validate: (value: unknown) =>
                                   !value || isTelegramChatId(String(value)) || 'telegramChatId',
                         },
                         {
                              name: `${alert}TopicId`,
                              type: 'number' as const,
                              min: 1,
                              max: TELEGRAM_LIMITS.topicId,
                         },
                    ]),
               ],
          },
          {
               name: 'brand',
               type: 'group',
               fields: [{ name: 'primaryColor', type: 'text', defaultValue: DEFAULT_BRAND_COLOR }],
          },
          {
               name: 'businessType',
               type: 'select',
               defaultValue: 'restaurant',
               options: [...BUSINESS_TYPES],
          },
          {
               // The owner's own words when businessType = 'other', e.g. "Bakery", "Karaoke"
               name: 'businessTypeOther',
               type: 'text',
               maxLength: ORGANIZATION_LIMITS.businessTypeOther,
               admin: { condition: (data) => data?.businessType === 'other' },
          },
          {
               name: 'status',
               type: 'select',
               defaultValue: 'trial',
               options: [...ORG_STATUSES],
               access: { update: superAdminOnly },
               admin: {
                    position: 'sidebar',
                    description:
                         'Approve: pending approval → active. Only tok-scan staff can change it.',
               },
          },
          {
               name: 'statusChangedAt',
               type: 'date',
               // Written by trackStatusChange when a super-admin changes the status
               access: { update: superAdminOnly },
               admin: { position: 'sidebar', readOnly: true },
          },
          {
               name: 'statusChangedBy',
               type: 'relationship',
               // tok-scan staff (only they approve / suspend)
               relationTo: ADMINS_SLUG,
               // Written by trackStatusChange when a super-admin changes the status
               access: { update: superAdminOnly },
               admin: { position: 'sidebar', readOnly: true },
          },
          {
               // Guest menu design (decided 2026-11-30): free trial / Starter get the free template,
               // Growth and up get all six; tok-scan staff can set any (requireUnlockedTemplate)
               name: 'menuTemplate',
               type: 'select',
               defaultValue: FREE_MENU_TEMPLATE,
               options: [...MENU_TEMPLATE_IDS],
          },
          {
               // Settings → Guest menu: the language guests see first (they can switch)
               name: 'menuLanguage',
               type: 'select',
               defaultValue: defaultLocale,
               options: [...localeCodes],
          },
          {
               // Settings → Guest menu: show "≈ KHR 26,700" under USD prices (branch exchange rate)
               name: 'menuShowKhr',
               type: 'checkbox',
               defaultValue: true,
          },
          // Payments (sidebar): what guests can choose on their bill (KHQR, ABA Pay, card, cash)
          guestPaymentsField,
          posPaymentsField,
          // Settings → Shifts & accounting: the Sales summary report's shifts and journal codes
          shiftsField("The restaurant's work shifts; a branch can set its own"),
          accountsField,
          {
               // Until billing exists (Module 15), tok-scan staff set it in the console. It decides
               // the limits (outlets, tables, staff) and which menu templates are unlocked.
               name: 'plan',
               type: 'select',
               defaultValue: 'trial',
               options: [...PLAN_TIERS],
               access: { update: superAdminOnly },
               admin: { position: 'sidebar' },
          },
          {
               name: 'trialEndsAt',
               type: 'date',
               // Set by onboarding; only tok-scan staff may change it (owners can't extend their trial)
               access: { update: superAdminOnly },
               admin: { position: 'sidebar' },
          },
          {
               // Settings → Plan & billing (subscriptions module): monthly or yearly, and the day the
               // paid plan runs out. Written when a plan invoice is paid (server, full access) —
               // never by the owner through the API.
               name: 'planPeriod',
               type: 'select',
               options: [...PLAN_PERIODS],
               access: { update: superAdminOnly },
               admin: { position: 'sidebar' },
          },
          {
               name: 'paidUntil',
               type: 'date',
               index: true,
               access: { update: superAdminOnly },
               admin: { position: 'sidebar' },
          },
          {
               name: 'onboarding',
               type: 'group',
               admin: { position: 'sidebar' },
               fields: [
                    {
                         name: 'step',
                         type: 'select',
                         defaultValue: 'outlet',
                         options: [...ONBOARDING_STEPS],
                    },
                    { name: 'completedAt', type: 'date' },
               ],
          },
          { name: 'owner', type: 'relationship', relationTo: 'users', required: true },
     ],
}
