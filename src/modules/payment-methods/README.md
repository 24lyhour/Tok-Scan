# payment-methods (Module 4)

A restaurant's own online payment gateway — **ABA PayWay** first (decided 2026-12-07). Guests pay their
bill with **ABA Mobile** (deep link) or **any KHQR bank app**; the money goes straight to the restaurant's
ABA merchant account. Spec: [`docs/modules/04-payments.md`](../../../docs/modules/04-payments.md).

| Folder / file                    | What                                                                             |
| -------------------------------- | -------------------------------------------------------------------------------- |
| `collections/payment-methods/`   | the restaurant's gateway: merchant ID, API key (encrypted), sandbox, on/off      |
| `collections/checkout-payments/` | one per guest's Pay: tran_id, visit, orders, amount, QR, status (server-written) |
| `logic/aba.ts`                   | ABA PayWay plain rules: request time, tran_id, signing text, reading answers     |
| `server/aba-payway.ts`           | the ABA PayWay client: create a payment, check / close a transaction             |
| `server/secret.ts`               | AES-256-GCM for the API key (key derived from `PAYLOAD_SECRET`)                  |
| `payments/`                      | `/payments`: keys, Test connection, "Guests can pay with ABA", guests' choices   |

The guest's payment itself (the Pay button, waiting, the receipt) is in **billing**
(`src/modules/billing/online`), which imports this module's public API.
