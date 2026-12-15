# staff

Module 12 — staff, PIN sign-in and shift reports. Spec: [`docs/modules/12-staff.md`](../../../docs/modules/12-staff.md).
Layout: the CRUD module standard (docs/ARCHITECTURE.md).

| Folder / file                | What                                                                                         |
| ---------------------------- | -------------------------------------------------------------------------------------------- |
| `collections/staff-members/` | staff (outlet-scoped): name, role, work shift, Auto clock-in, active, PIN digest             |
| `collections/staff-shifts/`  | one row per worked shift: clock in / out, breaks, status, the end-of-shift report (json)     |
| `logic/`                     | pure: shift time (worked, breaks, late, auto window), shift sales + report, restaurant clock |
| `server/`                    | PIN digest + lookup, wrong-PIN lock, shifts (open / break / close / settle), report rows     |
| `validation/`                | error codes + Zod schemas (staff form, PIN, exit staff mode)                                 |
| `staff-members/`             | `/staff` (owner): team, Add / Edit drawer, Auto switch, switch off, roles matrix, device     |
| `sign-in/`                   | `/staff-sign-in`: the PIN pad of a device in staff mode, Exit staff mode                     |
| `my-shift/`                  | `/my-shift` (staff): clock in / out, breaks, my sales, end-of-shift reports                  |
| `components/`                | shared UI: role chip, presence pill, durations, the printable report card                    |

Who: the owner / an admin manages staff from their own browser. Staff sign in with their PIN on a
device in staff mode (signed device pass — `tenancy/auth/server/device.ts`); what they may do is
`permissionsOf(role)` in `core/staff-permissions.ts`.
Entry points: `index.ts` (pages, `loadStaffShifts` for Reports) · `rules.ts` (browser-safe) · `payload.ts` (collections).

End-of-shift report (redesigned 2026-12-15) — saved as json on the shift when it closes
(`closeShift`): time; the orders they served, gross − their bills' discounts (shared over the
bill's orders, as the Sales summary does) = net sales; the money they took per method with counts;
the cash drawer they closed in the shift (float, cash in / out, expected, counted, short / over);
the top 5 dishes; and who / where (role, restaurant, outlet) as at closing. Reports saved before
then lack the new parts and still show (`asShiftReport`). The card: three key numbers, a ⚠️ banner
when the drawer was short or over, then Time · Sales · Money taken · Cash drawer · Top items;
"Print slip" prints an 80 mm slip with staff and manager signature lines. The restaurant's Telegram
group gets a short "Shift closed" alert, and a "Clocked in" one when a shift opens — late, on
time, or Auto (`server/shift-alert.ts`, one switch in Settings → Notifications: "Staff clock in & out").

Decided 2026-12-15: the Staff page lists the CURRENT outlet's staff only (as the PIN pad: a PIN
works in its own branch only); seats still count the whole restaurant. The PIN pad says so when the
outlet has no active staff. On My shift, staff who take payments (cashier, manager, admin) can
"Send today's sales to Telegram" once a group gets the daily summary — the owner's summary, signed
with their name (`sendTodaysSalesAction`; reports is loaded inside it, as reports imports staff).
