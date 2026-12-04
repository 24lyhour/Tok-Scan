# Module 12 — Staff, PIN sign-in & shift reports

Guide p.17 (Staff management & permissions), p.24 note "Kitchen & cashier devices can also sign in
with a 4-digit PIN". Decisions taken with the product owner on 2026-12-02 are marked **(decided)**.

## 1. What it does

1. The owner adds staff on **Staff** (`/staff`): name, role, branch, work shift, clock-in mode, a
   4-digit PIN. Staff have **no email and no password** **(decided)**.
2. A restaurant device (tablet, phone, the cashier's PC) is put into **staff mode** by the owner.
   Staff then sign in on it with their PIN.
3. Each staff member has an **Auto** switch **(decided: per staff member)**:
     - **Auto on** — their time follows their shift: the first PIN sign-in of a shift opens it at the
       shift's start, and it ends at the shift's end. No clicking.
     - **Auto off** — they press **Clock in** and **Clock out** themselves.
4. **My shift** (`/my-shift`, staff only): clock in / out, **Start break / End break**, their own
   sales summary for the shift, and **Close my shift**, which saves an **end-of-shift report**
   **(decided)**.
5. Every order step a staff member does (accept, prepare, serve, cancel, close the table) is saved
   under their name **and** their id. Sales Reports → By staff shows the sales by staff (as before)
   plus every staff shift of the period with its report; the Excel file gets a **Staff shifts** sheet.
6. **Money each person took (decided 2026-12-04):** "sales" above means orders a person marked
   Served, which says nothing about a cashier's till (a takeaway they charged may be served by
   someone else). So, from the payments and refunds (each names who did it, `staff` / `by`):
   - **My shift → Payments I took:** bills paid, collected, refunds given, net taken, and per method
     (Cash, KHQR, Card…) — each part of a split payment counts on its own. Saved in the
     end-of-shift report (`report.money`; reports saved before have none).
   - **Sales Reports → By staff → Collected by staff:** the same per person for the report's days,
     branches and shifts (each payment placed by its own time); the owner shows by name. The Excel
     file gets a **Collected by staff** sheet (a column per method used). The served view stays,
     renamed **Orders served by staff**.
   - **Sales Reports → By staff → Staff shifts** (and its Excel sheet) add the money of each shift:
     bills paid, a column per method, collected, refunds, net taken (blank for shifts closed
     before 2026-12-04). Each closed shift has **View report**: the same end-of-shift card as My
     shift, with Print, for the owner.
   - **Every transaction (decided 2026-12-04):** each payment and refund a person took, one per
     line — time, TXN / RFD number, invoice (opens its receipt), table or Takeaway / Dine-in,
     method, amount (refunds minus). On **My shift** (Payments I took), inside the end-of-shift
     report (My shift history, the owner's View report), and in **Sales Reports → By staff →
     Payments by staff** (with a Taken by filter) and its Excel sheet **Payments by staff**.
   One calculation for both (`moneyTaken`, staff/logic/money-taken.ts).

## 2. Roles & permissions (decided: the guide's roles)

The owner (org `owner` / `admin`, signed in with email) is **Admin**. Staff have one role.

| Permission                 | Admin | Manager | Cashier | Kitchen | Waiter | Now used by                       |
| -------------------------- | ----- | ------- | ------- | ------- | ------ | --------------------------------- |
| View dashboard             | ✓     | ✓       | –       | –       | –      | Dashboard, Analytics              |
| Edit menu & prices 🛡       | ✓     | ✓       | –       | –       | –      | Menu, Menu design                 |
| Accept / reject orders     | ✓     | ✓       | –       | ✓       | ✓      | Orders page (every order step)    |
| Kitchen display            | ✓     | ✓       | –       | ✓       | ✓      | Kitchen screen (`/kitchen`)       |
| Apply discount ≤10%        | ✓     | ✓       | ✓       | –       | –      | Billing (Module 3)                |
| Apply discount >10% 🛡      | ✓     | ✓       | –       | –       | –      | Billing                           |
| Process payments           | ✓     | ✓       | ✓       | –       | –      | Payments (Module 4)               |
| Issue refunds 🛡            | ✓     | ✓       | –       | –       | –      | Payments                          |
| Void / cancel paid order 🛡 | ✓     | ✓       | –       | –       | –      | Billing                           |
| View sales reports         | ✓     | ✓       | –       | –       | –      | Sales Reports                     |
| Manage staff & roles 🛡     | ✓     | –       | –       | –       | –      | Staff, Settings, Tables, QR codes |

- The matrix lives once in `core/staff-permissions.ts`; pages and actions ask `can.<permission>`.
- A cashier can open the Orders page too ("Take payment" there opens Billing with the table).
- **Cashier menu = Orders only (decided 2026-12-04):** My shift + Orders (tabs POS · Paid today ·
  Cash drawer). No Kitchen screen; staff devices never list "Soon" items.
- Settings, Tables and QR codes are the owner's, in their own browser only (`canSetUp`): a device in
  staff mode is sent to My shift, even for a manager.
- **Branch (decided 2026-12-04):** the Staff page lists the whole restaurant's staff, with a
  Branch column and filter once there are 2+ branches. Add / Edit has a **Branch** field (only
  with 2+ branches), preset to the person's branch, or for a new person the branch the owner is
  working in; the Work shift list follows that branch's shifts. A PIN works in one branch, so
  **moving someone needs a new PIN**, and their open shift at the old branch closes then.
- Every staff member has **My shift**. The owner has no My shift (they are not a staff member).
- 🛡 "PIN re-entry" for sensitive actions comes with Billing / Payments; in this version the 🛡 rows
  are simply refused to the roles without them.

## 3. Staff mode on a device (security)

- The owner starts it from **Staff → Use this device for staff sign-in**. The owner is **signed out
  on that device** and the device keeps a signed **device pass** (httpOnly cookie, 30 days) for that
  restaurant and branch. Deleting the cookie gives no access at all — never the owner's.
- The **PIN pad** (`/staff-sign-in`) is the only page without a staff member signed in.
- **Opening `/staff-sign-in` on a browser that isn't a staff device yet (decided 2026-12-04):**
  signed out → the login page, then back to `/staff-sign-in`; the owner signed in → asked right
  there "Use this device for staff sign-in?" (the same action as on Staff); anyone else → the
  dashboard.
- PIN sign-in sets a second signed cookie (the staff member, 12 h). **Switch staff** / **Sign out**
  goes back to the PIN pad.
- Wrong PINs: after 5 wrong tries the pad locks for 60 s (per device).
- **Exit staff mode** needs the owner's email password; it signs the owner back in.
- The owner can **sign out every staff device** of a branch (Staff page); passes from before stop
  working at once (`outlets.staffDevices.epoch`).
- **Staff devices list (decided 2026-12-04)** on the Staff page, every branch: the browser label
  ("Chrome · Mac"), branch, **Active now** (seen in the last 10 min, green dot) or "Last active …",
  who is signed in (PIN sign-in in the last 12 h), who started it and when. **Sign out** ends one
  device at once. A device's row ends on Exit staff mode, on its own Sign out, or on "sign out every
  staff device"; an ended row makes its pass stop working. "Last active" is written at most every
  5 min. Devices started before the list existed get their row the next time they are used.
- **Sign-in log (decided 2026-12-04):** every PIN sign-in is saved (`staff-sign-ins`): who, which
  device, signed in, signed out and how — Sign out / Switch staff, the next person signed in on that
  device, the 12 h pass ran out, or the device left staff mode. The Staff list has a **Sign-in**
  column (green "Signed in · 09:12" + device, or "Signed out · 17:05" + how); tapping a name or that
  cell — or the row's 👁 **View** — opens their detail: role, presence, branch, work shift with its
  hours (Auto clock-in), sign-in, last active; then the last 30 days day by day: each shift (planned
  hours, clock in → out, late / left early, worked, breaks, orders served, collected) and each
  sign-in (in → out, how long, device, how it ended), with the day's time signed in.
- PINs: 4 digits, unique in a branch, never stored as such — only an HMAC of branch + PIN with the
  server secret (so a PIN can be looked up, and checked as unique, without storing it).

## 4. Data

| Collection       | Scope  | Fields                                                                                                                                                                                                                |
| ---------------- | ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `staff-members`  | outlet | name · role · outlet · shiftKey (the shift they work, `''` = none) · autoClock · active · pinDigest (hidden, unique per outlet) · lastActiveAt                                                                        |
| `staff-shifts`   | outlet | staff · outlet · businessDay · shift {key, name} · mode (auto / manual) · planned {from, to} · clockIn · clockOut · breaks [{start, end}] · status (open / closed) · closedAt · closedBy · report (json)              |
| `orders`         | —      | `activity[].staff` (→ staff-members) next to the existing `by` name                                                                                                                                                   |
| `outlets`        | —      | `staffDevices.epoch` (sign out every staff device)                                                                                                                                                                    |
| `staff-sign-ins` | outlet | staff · outlet · deviceId · deviceLabel · signedInAt · signedOutAt · endedHow (signedOut / switched / expired / deviceEnded). Server-written; managers read                                                           |
| `staff-devices`  | org    | deviceId (unique, in the pass) · outlet · label · startedBy · startedByName · startedAt · lastSeenAt · staffName · staffAt · endedAt · endedReason (exited / signedOut / signedOutAll). Server-written; managers read |

- Staff are never deleted (their name stays on orders): the owner **deactivates** them. Inactive
  staff can't sign in and don't take a plan seat (free trial 3 · Starter 5 · Growth 25 · Premium 50).
- `staff-shifts` are written by the server only. One open shift per staff member.

## 5. Time rules

- A shift's window on a business day comes from the branch's shifts (`shiftWindow`), so a night
  shift 22:00–06:00 belongs to the day it starts.
- **Auto**: the first PIN sign-in (or opening My shift) from 30 min before the shift's start until its
  end opens the shift with **clock in = the shift's start**. It ends at the shift's end by itself;
  closing it earlier ends it then. No shift set (or the branch works "All day") → like Auto off.
- **Manual**: Clock in opens a shift now (business day + shift of that moment); Clock out closes it.
- Breaks: one at a time; closing a shift ends a break still running. Worked time = clock in → clock
  out minus breaks.
- An open shift whose end has passed (auto) or that is older than 16 h (manual, forgotten) is
  closed by the server the next time anyone looks (`closedBy: 'auto'`), with its report.
- **My sales** = orders this staff member **served** while the shift was open (served step in the
  activity, by their id): orders, net, service charge, VAT, total collected, plus cancelled orders
  they cancelled and how many order steps they did.

## 6. Screens

| Route            | Who                    | What                                                                                                                                    |
| ---------------- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `/staff`         | Admin                  | Team list (search, role filter, status On shift / On break / Off shift / Inactive, Auto switch per row), Add / Edit, deactivate, matrix |
| `/staff-sign-in` | a device in staff mode | PIN pad; Exit staff mode (owner password)                                                                                               |
| `/my-shift`      | staff                  | status + clock / break buttons, my sales, Close my shift → printable report, my last reports                                            |
| `/reports/staff` | Admin, Manager         | sales by staff + **Staff shifts** of the period; Excel sheet "Staff shifts"                                                             |

## 7. Not in this version

Email invites and staff with their own login (p.24 Members) · a role per branch for one person ·
"Edit roles" (custom roles) · PIN re-entry for 🛡 actions (with Billing) · payroll / pay rates ·
staff photos.
