/**
 * Core — platform-wide building blocks shared by every module.
 *
 *   plans.ts       plan limits (outlets, tables, staff) + the free-trial limits ← public (index.ts)
 *   staff-permissions.ts  staff roles + the permission matrix (guide p.17)   ← public (index.ts)
 *   plan-limits.ts hook that refuses creates over the plan limit            ← backend (payload.ts)
 *   access.ts      who-can-do-what rules used by every collection          ← backend (payload.ts)
 *   collections/   data: media (+ Vercel Blob storage)                     ← backend (payload.ts)
 *   i18n/          Payload content localization + admin UI languages       ← backend (payload.ts)
 *   email.ts       outgoing email via Resend (RESEND_API_KEY)               ← backend (payload.ts)
 *
 * Public API — safe in pages, server actions and client components.
 */
export * from './plans'
export * from './staff-permissions'
