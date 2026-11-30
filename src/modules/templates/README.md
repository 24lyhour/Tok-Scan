# templates — guest menu designs

Decision: [docs/design-guide.md §7](../../../docs/design-guide.md) (2026-11-30) · Design reference: guide p.25

Six templates for the menu guests see when they scan the table QR. **Pure Élégance is free**
(free trial + Starter); **Growth and up get all six**. tok-scan staff set a restaurant's plan in
the console (_Edit organization → Plan_), which unlocks the templates (and the plan's limits).

| Folder / file                | What                                                                                                                                                                                           |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `menu-templates/registry.ts` | **THE list**: palette, heading font, layout, radius, card style · `FREE_MENU_TEMPLATE` · `canUseMenuTemplate`                                                                                  |
| `menu-templates/contrast.ts` | WCAG contrast — `registry.test.ts` fails if a template's text isn't readable (AA)                                                                                                              |
| `menu-templates/fonts.ts`    | Heading fonts, each paired with a Khmer font (serif fonts have no Khmer letters)                                                                                                               |
| `menu-templates/theme.ts`    | Template → CSS variables (`--tpl-bg`, `--tpl-accent`…) on one wrapper                                                                                                                          |
| `menu-templates/components/` | `TemplatePreview` (small phone in the picker) · `GuestMenu` (the menu guests see) · `SocialLinks` · `CopyButton`                                                                               |
| `validation/`                | Error codes · Zod schemas for choosing a template and for the restaurant profile                                                                                                               |
| `server/profile.ts`          | `profileOf(organization, outlet)` → `RestaurantProfile` · `todayAtRestaurant()` (Asia/Phnom_Penh)                                                                                              |
| `design/`                    | Owner's **Menu design** page `/menu/design`: tab **Design** (pick a template; locked ones show ✦ Growth) · tab **Profile** (`?tab=profile`: restaurant profile read-only + this branch's info) |
| `design/profile/`            | Profile tab cards, `ProfileFormModal` (branch info: right drawer, persistent) and the `saveProfile` action                                                                                     |
| `preview/`                   | `/menu/design/preview?template=…` — full-page preview in a new tab (owner only), with the real menu + profile                                                                                  |

Rules: the organizations collection stores `menuTemplate` and `plan`; the hook
`requireUnlockedTemplate` refuses a locked template for owners (the API can't bypass it); only
tok-scan staff change `plan`. Payment screens, status colours and "Powered by tok-scan" never change.

Restaurant profile (shown at the top and bottom of every template): logo, cover, description
(en/km/zh) and social links live on the **organization** and are edited in **Settings →
Restaurant profile** (`src/modules/settings`); phone, address, opening hours and Wi-Fi (name,
password, "show on menu") live on the **outlet** (each branch has its own) and are edited here,
in the Profile tab. `profileOf()` joins both (`organizationProfileOf()` from tenancy + the
branch). Missing photos get themed fallbacks (`placeholders.tsx`, `FallbackImage`).

Adding a template: add its id + palette in `registry.ts`, its name/description in
`src/i18n/*/templates.ts`, and a migration (the id list is a database enum).

Entry points: `index.ts` (registry, `MenuDesignPage`, `MenuPreviewPage`) · `rules.ts` (registry only — safe for
collections and client forms).
