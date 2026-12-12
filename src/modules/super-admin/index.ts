/**
 * Super-admin — tok-scan's own console for the staff (guide p.27). Public entry point.
 *
 *   console/shell/           ConsoleShell (charcoal sidebar, top bar) · nav.ts (menu)
 *   console/overview/        Overview, the console's home: KPIs, GMV per day, needs attention,
 *                            top restaurants, plans, sign-ups
 *   console/logic/           pure numbers for Overview (unit-tested)
 *   console/server/          getConsoleContext (super-admin only) · platform.ts (KPIs, GMV query)
 *   console/organizations/   Organizations + Approvals pages, Approve / Suspend actions
 *     edit/                  Edit organization (basics, trial end, owner name + email)
 *   console/gateways/        Payment gateways: tok-scan's own ABA account (from subscriptions)
 *   console/content/         en · km · zh (`console` namespace)
 *   admin/ · payload.ts      the Payload data admin at /admin (backend entry: ./payload)
 */
export { ApprovalsPage, consoleMetadata, OrganizationsPage } from './console/organizations/page'
export { OverviewPage } from './console/overview/page'
export { GatewaysPage } from './console/gateways/page'
export { OrgEditPage, orgEditMetadata } from './console/organizations/edit/page'
export { ConsoleShell } from './console/shell/console-shell'
export type { ConsoleGroupId, ConsoleItemId } from './console/shell/nav'
export type { OrgTab } from './console/organizations/query'
