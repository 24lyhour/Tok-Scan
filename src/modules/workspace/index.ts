/**
 * Workspace — the signed-in app (guide p.8 / p.24): sidebar with organization/outlet switcher,
 * top bar, and the pages inside it. Every staff/owner page (menu, orders, staff …) renders in
 * <AppShell>.
 *
 *   shell/       AppShell · Sidebar · Switcher · nav.ts (menu items)
 *   dashboard/   Overview (go-live checklist, today's numbers, live tables) + DashboardTabs
 *                (Overview · Analytics — the Analytics page itself is the reports module's)
 *   server/      getWorkspaceContext (owner, organization, outlet, plan, checklist)
 *   content/     en · km · zh (`workspace` namespace)
 */
export { DashboardTabs } from './dashboard/dashboard-tabs'
export { DashboardPage, dashboardMetadata } from './dashboard/page'
export { AppShell } from './shell/app-shell'
export type { NavGroupId, NavItemId } from './shell/nav'
