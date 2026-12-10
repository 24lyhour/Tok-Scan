# CLI — reading the server logs

How to read tok-scan's server logs from the terminal: production (Vercel) and local (`yarn dev`). Most useful for
following an **ABA PayWay** payment from QR to paid.

## Which one do I need?

| I want to…                                       | Run                                                                                       |
| ------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| see the last hour of production logs, full text  | `vercel logs --environment production --since 1h --expand`                                |
| watch production live (e.g. while scanning a QR) | `vercel logs https://tok-scan.store --follow`                                             |
| see every ABA PayWay call of the last hour       | `vercel logs --environment production --since 1h --query "ABA PayWay" --expand`           |
| see only ABA calls that failed or were refused   | `vercel logs --environment production --since 1h --query "ABA PayWay" --level warning -x` |
| follow one payment                               | `vercel logs --environment production --since 1d --query "TS7K2M9QXH4P" --expand`         |
| see only errors                                  | `vercel logs --environment production --since 1h --level error --expand`                  |
| see the logs of my own computer                  | the terminal where `yarn dev` runs                                                        |

> Always add `--expand` (`-x`). Without it you only see the request line (`POST /r/…/bill 200`) and `(no message)`.

---

## 1. Before the first time

```bash
vercel login     # once per computer
vercel link      # once per clone: pick the tok-scans project
```

`vercel logs` reads the linked project. Inside the repo it also filters by the **current git branch**; add
`--no-branch` to see every branch, or `--environment production` for the live site.

## 2. The options you need

| Option                | What it does                                         |
| --------------------- | ---------------------------------------------------- |
| `--environment`       | `production` (tok-scan.store) or `preview`           |
| `--since` / `--until` | time window: `30m`, `1h`, `1d` or an ISO time        |
| `-q`, `--query`       | search text, e.g. `"ABA PayWay"` or a transaction id |
| `--level`             | `error`, `warning`, `info`, `fatal`                  |
| `-x`, `--expand`      | shows the full log message under each request        |
| `-f`, `--follow`      | streams live logs of one deployment (give its URL)   |
| `-n`, `--limit`       | how many results (default 100)                       |
| `-j`, `--json`        | JSON Lines, to pipe into `jq` or a file              |
| `--status-code`       | e.g. `500` or `5xx`                                  |

Full list: `vercel logs --help`.

---

## 3. ABA PayWay lines

tok-scan writes one line per call to ABA (code: `src/modules/payment-methods/server/aba-payway.ts`, callback:
`src/modules/billing/online/callback.ts`). They never contain the API key, the hash or the QR text.

| Line                   | When                                                          | Shows                                                                  |
| ---------------------- | ------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `ABA PayWay: purchase` | a QR is created (guest bill or POS)                           | `tranId`, `amount`, `http`, `qr` / `abaAppLink` — or ABA's `message`   |
| `ABA PayWay: check`    | every few seconds while a QR is open, and **Test connection** | `http`, `status` (pending / approved / declined…), `amount`, `message` |
| `ABA PayWay: close`    | the guest or staff cancel the QR                              | `http`; ABA's `message` when it refused                                |
| `ABA PayWay: callback` | ABA's pushback reached `/payway/callback`                     | `tranId`, `known` (a tok-scan payment or not)                          |

Every line also has `merchantId`, `sandbox` (true / false) and `ms` (how long ABA took). A failed or refused call is
logged as a **warning**.

The errors tok-scan already logged before stay too: `ABA payment: ABA gave no QR`, `ABA payment: starting failed`,
`Online payment: callback failed`, `Online payment: amount differs`.

### Follow one payment

1. Find its transaction id (`TS` + 12 letters / digits) in the `purchase` line, or in ABA's merchant portal.
2. Run `vercel logs --environment production --since 1d --query "<tranId>" --expand`.
3. A healthy payment reads: `purchase` (qr: true) → several `check` (pending) → `callback` → `check` (approved).

### What a problem looks like

| You see                                          | Meaning                                                                  |
| ------------------------------------------------ | ------------------------------------------------------------------------ |
| `purchase` warning with a `message`              | ABA refused to make the QR — wrong keys, domain not whitelisted, amount  |
| `check` with `http: 401` / `403` or "Wrong hash" | the saved keys are wrong: enter them again in Settings → Payments        |
| only `pending`, never `approved`                 | nobody paid yet — a **sandbox** payment needs ABA's test app / simulator |
| no `callback` line at all                        | ABA can't reach the site: give ABA the domain from "What to give ABA"    |
| `Online payment: amount differs`                 | the guest paid a different amount than the bill: check in ABA's portal   |

> **Sandbox** on (Settings → Payments): pay with ABA's test app / simulator, not the real ABA Mobile. The ABA PAY
> link (Open in ABA Mobile) opens only the app of the same environment; the KHQR can be scanned by the simulator.

---

## 4. Local

`yarn dev` prints the same lines in its terminal. To call the real ABA sandbox locally, `.env` needs `ABA_FAKE=0`
(or no `ABA_FAKE` line); with `ABA_FAKE=1` the fake bank answers and nothing is sent to ABA. ABA can't send its
callback to `localhost`, so locally you see `purchase` and `check` lines but no `callback`.

---

## 5. Slow pages

Each request's `x-vercel-id` header shows where it ran: `sin1::iad1::…` = the visitor reached Singapore, the page
ran in Washington DC. tok-scan's functions run in **sin1** (Singapore, `vercel.json` → `regions`), next to the
visitors in Cambodia and the Neon database. Keep the database in the same region (Neon → project → Region:
AWS Asia Pacific (Singapore)): every query crosses the distance between the two, and a page makes 10–20.

```bash
curl -s -o /dev/null -D - -w "ttfb=%{time_starttransfer}\n" https://tok-scan.store/ | grep -i "x-vercel-id\|ttfb"
```
