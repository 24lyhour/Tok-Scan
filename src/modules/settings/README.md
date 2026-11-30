# settings — Settings & audit (Module 13)

Design reference: guide p.18–19 (the Settings sections; only _Tax & charges_ is drawn). Started
2026-11-30 with **Restaurant profile** and **Guest menu**; the other sections come later.

| Folder / file                    | What                                                                             |
| -------------------------------- | -------------------------------------------------------------------------------- |
| `validation/errors.ts`           | Error codes (translated in `src/i18n/*/settings.ts → errors`)                    |
| `validation/restaurant-profile…` | Zod schema: logo, cover, description (en required, km/zh optional), social links |
| `validation/guest-menu.schema…`  | Zod schema: default design, first language, Riel prices                          |
| `components/`                    | `SettingsHeader` (section tabs + title) · `SettingsSection` (one white card)     |
| `restaurant-profile/`            | `/settings/profile` page, inline form and the `saveRestaurantProfile` action     |
| `guest-menu/`                    | `/settings/menu` page, inline form and the `saveGuestMenu` action                |

**Restaurant profile** = what is the same for the whole organization (every branch): logo, cover
photo, description and social links. It lives on the `organizations` collection; guests see it on
the menu in every template. Each branch's Wi-Fi, phone, address and hours are edited in
_Menu design → Profile_ (`src/modules/templates`).

Rules: owners / admins only (`getOrgContext().canEdit`), saved with the access rules on. Social
links: a link (https://…) or an @handle, checked by the same `isSocialLink` in the form and in the
Payload field. Photos go through `uploadMedia`; the form reuses the shared `ImageInput`.

**Guest menu** = the menu's defaults for the whole organization, on `organizations`:
`menuTemplate` (the same field Menu design sets; only designs the plan unlocks), `menuLanguage`
(the language guests see first; they can switch) and `menuShowKhr` (≈ KHR under USD prices, at
the branch's exchange rate from onboarding). The owner's preview follows both.

Routes: `/settings` → `/settings/profile` (the sidebar's Settings item) · `/settings/menu`.
