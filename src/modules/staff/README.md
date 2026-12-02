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
