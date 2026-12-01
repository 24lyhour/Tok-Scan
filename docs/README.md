# tok-scan — Product Docs

tok-scan is a multi-tenant SaaS for restaurants: QR menu ordering, kitchen display, cashier POS, billing and KHQR payments.

> **Naming rule:** the product is always **tok-scan**. "Mahob Group", "Kafe Sabay", "Lotus Bakery" and the other restaurants in the design guide are sample tenants: tenant data, never the product name.

## Sources of truth

| What                                                                 | Where                                                                                                                                   |
| -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Visual design, screens, tokens, business rules (**source of truth**) | [`/Tok_UIUX_Design_Guide.pdf`](../Tok_UIUX_Design_Guide.pdf) (28 pages, includes multi-tenant, landing, onboarding, plans, super-admin) |
| Design guide in text: every page, token, rule + **open questions**   | [`docs/design-guide.md`](./design-guide.md)                                                                                             |
| Older single-restaurant guide (superseded)                           | [`/Mahob_UIUX_Design_Guide.pdf`](../Mahob_UIUX_Design_Guide.pdf)                                                                        |
| Code layout & conventions                                            | [`docs/ARCHITECTURE.md`](./ARCHITECTURE.md)                                                                                             |
| Module specs (this folder)                                           | [`docs/modules/`](./modules/)                                                                                                           |
| Payload CMS conventions                                              | [`.claude/skills/payload/SKILL.md`](../.claude/skills/payload/SKILL.md)                                                                 |

## Tenancy model (decided 2026-11-25)

**Organization with multiple outlets.**

```
Platform (tok-scan)
 └─ Organization        ← the Payload "tenant"; the restaurant business
     └─ Outlet          ← a branch/location; owns tables, orders, invoices
```

Read the full spec in [Module 14](./modules/14-organization-tenant.md) before you build any other module. Every business collection must be scoped to an organization, and most are scoped to an outlet too.

## Modules

Status checked against the code on 2026-11-30.

| #      | Module                    | Scope                    | Guide pages   | Code / spec                                                         | Status                                                                                                                                                                                                  |
| ------ | ------------------------- | ------------------------ | ------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1      | Customer QR Ordering      | outlet                   | S01–S04       | `src/modules/ordering` (empty)                                      | not started                                                                                                                                                                                             |
| 2      | Order Tracking            | outlet                   | S05–S06       | —                                                                   | not started                                                                                                                                                                                             |
| 3      | Billing / Invoice         | outlet                   | S07, p.11     | `src/modules/billing` (empty)                                       | not started                                                                                                                                                                                             |
| 4      | Payments                  | outlet                   | S08–S12, p.12 | `src/modules/payments` (empty)                                      | not started                                                                                                                                                                                             |
| 5      | Receipt                   | outlet                   | S11           | —                                                                   | not started                                                                                                                                                                                             |
| 6      | Kitchen Display (KDS)     | outlet                   | p.13          | —                                                                   | not started                                                                                                                                                                                             |
| 7      | Cashier POS               | outlet                   | p.14          | —                                                                   | not started                                                                                                                                                                                             |
| 8      | Menu / Catalogue          | org (+ outlet overrides) | p.9           | `src/modules/catalog` · [spec](./modules/08-menu.md)                | **built** (first version): owner Menu page `/menu`, categories, dishes, options, sold out, 3 languages                                                                                                  |
| 9      | Order Management          | outlet                   | p.10          | —                                                                   | not started                                                                                                                                                                                             |
| 10     | Tables & QR Codes         | outlet                   | p.15          | `src/modules/tables`                                                | **partly built**: tables + QR keys + printable QR sheet; no floor plan, no sessions yet                                                                                                                 |
| 11     | Dashboard & Sales Reports | org / outlet             | p.8, p.16     | `src/modules/workspace`                                             | **started**: app shell + dashboard layout + "Get X live" checklist; KPIs have no data yet                                                                                                               |
| 12     | Staff & Permissions       | org / outlet             | p.17          | —                                                                   | not started (only org roles `owner · admin · member` exist)                                                                                                                                             |
| 13     | Settings & Audit          | org / outlet             | p.18–19       | `src/modules/settings`                                              | **started**: Restaurant profile `/settings/profile` (logo, cover, description, social links) · Guest menu `/settings/menu` (default design, language, Riel prices); tax/currency set once in onboarding |
| **14** | **Organization / Tenant** | platform                 | p.20, 23–25   | `src/modules/tenancy` · [spec](./modules/14-organization-tenant.md) | **mostly built**: what's left is listed in spec §10                                                                                                                                                     |
| 15     | Subscription & Plans      | platform                 | p.26          | `src/modules/core/plans.ts` · `organizations.plan`                  | started: plan stored per organization, set by tok-scan staff in the console (limits + templates); no online billing yet                                                                                 |
| 16     | Platform Super-admin      | platform                 | p.27          | `src/modules/super-admin`                                           | **in progress**: `/console` Organizations, Approvals, Edit organization; staff in `admins`                                                                                                              |
| M      | Marketing / Landing       | public                   | p.21–22       | `src/modules/marketing`                                             | **built** (landing + cookie consent + Privacy / Terms; SEO)                                                                                                                                             |
| T      | Menu templates            | org                      | p.25          | `src/modules/templates`                                             | **built**: 6 templates (1 free, all from Growth), Menu design page `/menu/design`; guest page next                                                                                                      |
| A      | TOKSCAN assistant         | public + app             | —             | `src/modules/agents/assistant`                                      | **built** with ready-made answers (real AI later)                                                                                                                                                       |

## What to build next (decided 2026-11-30)

**First make one complete flow work: a guest orders and the restaurant gets paid.** A basic version of
each step, then improve:

1. **8 · Menu**: the owner adds categories and dishes (the dashboard checklist's next item)
2. **1 · Customer QR ordering**: scan → menu → cart → order (`/r/{orgSlug}/t/{table}?k={key}`)
3. **6 · Kitchen display**: accept → preparing → ready
4. **3 · Bill + cash payment**: one bill per table session (KHQR / ABA come after approval, Module 4)

Then: 12 Staff & roles → 4 Payments (KHQR / ABA) → 2 Tracking → 5 Receipt → 7 POS → 9 Orders → 13 Settings & audit → 11 Reports → 15 Plans → 16 Console.

Before building a module, read its pages in [`design-guide.md`](./design-guide.md) and settle its **open questions** there.

logistics i want the the table used the seatlayer react

- table can the assignt the QR code
- and the QR code can the assignt to table also
