/** English — Module 3: the guest's bill and receipt, and the staff Billing page (cash). */
import type { BillingErrorCode } from '@/modules/billing/rules'
import type { PluralForms } from '@/shared/i18n/format'

export type BillingContent = {
     /** Guest: /r/{org}/t/{label}/bill (guide S07, S10, S11) */
     guest: {
          title: string
          /** `{label}` */
          table: string
          tableColumn: string
          items: string
          subtotal: string
          serviceCharge: string
          vat: string
          total: string
          /** `{amount}` (KHR …) `{rate}` */
          riel: string
          requested: string
          requestedBody: string
          inProgress: string
          empty: string
          myOrders: string
          orderMore: string
          paidTitle: string
          paidBody: string
          /** Paid before the kitchen (pay-first branch) */
          paidFirstBody: string
          receipt: string
          invoice: string
          date: string
          method: string
          received: string
          change: string
          discount: string
          refunded: string
          paid: string
          /** Online payment (Module 4): `{amount}` */
          /** The payment method chooser (guide S08) */
          chooseTitle: string
          amountToPay: string
          fastest: string
          /** The methods' names as guests see them (ABA PayWay's guideline wording) */
          choiceNames: { khqr: string; card: string; cash: string }
          choiceHints: { khqr: string; card: string; cash: string }
          payNow: string
          callStaff: { card: string; cash: string }
          onlineNotReady: string
          orPayOnline: string
          /** "Bill requested": what the guest chose */
          requestedWith: { card: string; cash: string }
          scanTitle: string
          /** `{time}` m:ss */
          expiresIn: string
          waiting: string
          dontPayTwice: string
          openAba: string
          /** ABA's QR payment page: the fallback when ABA Mobile doesn't open */
          openAbaPage: string
          /** The guest pays in ABA's own window (ABA's checkout plugin) */
          webTitle: string
          webWaiting: string
          abaWindowFailed: string
          abaDidntOpen: string
          /** The page is open inside an app's own browser (WebView): ABA Mobile isn't opened from there */
          inAppBrowser: string
          changeMethod: string
          secured: string
          lateCheck: string
          failed: string
          /** Local testing only (fake ABA) */
          fakeTitle: string
          fakePay: string
          fakeDecline: string
     }
     /** Staff: /billing (guide p.11 + p.14) */
     desk: {
          metaTitle: string
          intro: string
          tables: string
          requested: string
          /** The guest chose card / cash on their phone (guide S08) */
          requestedWith: { card: string; cash: string }
          dining: string
          /** `{label}` */
          table: string
          item: string
          subtotal: string
          serviceCharge: string
          vat: string
          total: string
          /** `{amount}` */
          riel: string
          notReady: string
          nothing: string
          cash: string
          due: string
          received: string
          receivedKhr: string
          /** The round-amount chips */
          quick: string
          exact: string
          exactKhr: string
          changeWorth: string
          changeIn: string
          changeModes: { mixed: string; usd: string; khr: string }
          change: string
          notEnough: string
          /** By method, `{amount}` */
          confirm: { cash: string; khqr: string; card: string; other: string }
          saving: string
          /** `{invoice}` */
          paid: string
          /** `{amount}` */
          giveBack: string
          /** Paid today, cash: `{received}` `{change}` */
          cashLine: string
          cashExact: string
          /** `{amount}` `{time}` `{name}` */
          drawerOpen: string
          drawerClosed: string
          openDrawerLink: string
          /** Paying in cash with the drawer closed: open it right there */
          drawerClosedPay: string
          pay: string
          /** The method tiles' group */
          method: string
          methodHint: { khqr: string; card: string; other: string }
          reference: { khqr: string; card: string; other: string }
          pin: string
          pinHint: string
          addDiscount: string
          discountTitle: string
          percent: string
          percentHint: string
          discountReason: string
          discountReasonPlaceholder: string
          saveDiscount: string
          discountSaved: string
          /** `{reason}` `{percent}` */
          discountLine: string
          /** `{name}` */
          authorised: string
          ordersTitle: string
          /** Orders of the visit already paid (shown on the POS ticket) */
          paidOrders: string
          /** `{invoice}` */
          paidOrder: string
          void: string
          /** `{number}` */
          voidLabel: string
          /** `{number}` */
          voidTitle: string
          voidBody: string
          voidReason: string
          voidReasonPlaceholder: string
          voided: string
          /** POS Edit / Cancel before the charge (dine-in) */
          undo: string
          /** `{dish}` */
          fewer: string
          /** `{dish}` */
          more: string
          editChange: string
          startedNote: string
          reasonOptional: string
          editSave: string
          edited: string
          cancelBill: string
          /** `{name}` */
          cancelTitle: string
          cancelBody: string
          cancelStartedNote: string
          cancelConfirm: string
          billCancelled: string
          refund: string
          /** `{invoice}` */
          refundLabel: string
          /** `{invoice}` */
          refundTitle: string
          /** `{amount}` */
          refundMax: string
          refundAmount: string
          refundReason: string
          refundReasons: { wrongOrder: string; quality: string; overcharged: string; other: string }
          refundNote: string
          confirmRefund: string
          refundSaved: string
          refundNotice: string
          refundedAll: string
          /** `{amount}` */
          refundedPart: string
          /** Split payment (decided 2026-12-04): parts by KHQR / card / other, cash pays the rest */
          split: {
               label: string
               button: string
               cancel: string
               hint: string
               amount: string
               /** `{method}` · `{amount}` */
               add: string
               parts: string
               left: string
               /** `{method}` `{amount}` */
               remove: string
               tooMuch: string
               equal: string
               /** `{count}` guests · `{amount}` each */
               ways: string
               pickMethod: string
               progress: string
               /** `{paid}` of `{total}` */
               paidOf: string
          }
          paidToday: string
          /** Paid today: the totals switch, and its invoice count */
          autoTotal: string
          invoices: string
          columns: {
               invoice: string
               table: string
               total: string
               method: string
               time: string
               actions: string
          }
          nonePaid: string
          soon: string
     }
     /** Billing's two pages (tabs) */
     /** Cashier POS (Module 7, guide p.14): tables · bill · take payment, staff orders */
     pos: {
          tables: string
          /** `{count}` */
          toPay: string
          /** No table, not paid yet (the kitchen waits for the payment) */
          guestPaying: string
          holdNote: string
          unpaid: string
          hideTables: string
          showTables: string
          /** Tables off (Settings → Kitchen & service): the summary and the fold button */
          openSales: string
          hideSales: string
          showSales: string
          fullScreen: string
          exitFullScreen: string
          /** Opens /display for the counter's external monitor */
          customerDisplay: string
          newSale: string
          newSaleHint: string
          /** New sale, Dining tab: no table, eats here */
          newSaleDiningHint: string
          /** New sale tabs (decided 2026-12-04): how the guest eats; no table either way */
          saleType: { label: string; takeaway: string; dining: string }
          /** A free table's chip */
          free: string
          /** Dining panel: free tables that also have an earlier day's unpaid bill (`{count}`) */
          held: PluralForms
          heldOpen: string
          /** Move table (decided 2026-12-04): `{name}` · `{label}` */
          move: {
               button: string
               title: string
               free: string
               seated: string
               seatedHint: string
               none: string
               moveTo: string
               joinTo: string
               joinNote: string
               moved: string
               joined: string
          }
          /** After the payment: print the receipt, then the next sale (`{invoice}`) */
          paid: { title: string; print: string; next: string }
          freeHint: string
          /** A sale with no table can't take more dishes */
          locked: string
          /** `{amount}` */
          charge: string
          /** `{name}` */
          payTitle: string
          /** No menu (can't work orders) and no bill chosen */
          pickTable: string
          metaTitle: string
          /** `{count}` */
          open: { one: string; other: string }
          takeaway: string
          /** `{number}` — the order's last 4 digits */
          takeawayName: string
          /** On the table tile */
          takeawayTag: string
          /** `{number}` — no table, eats here */
          diningName: string
          diningTag: string
          /** The POS Orders panel (decided 2026-12-04): today's orders, Open bill / Receipt */
          orders: {
               button: string
               title: string
               tabs: { all: string; active: string; done: string; cancelled: string }
               search: string
               empty: string
               noMatch: string
               openBill: string
               receipt: string
               paid: string
          }
          /** Visits left open from an earlier business day: the chip / panel, and its hint */
          earlier: string
          earlierHint: string
          /** `{time}` */
          since: string
          keypad: string
          backspace: string
          closeHint: string
          /** A paid order with no table, still cooking */
          prepaid: string
          prepaidNote: string
          /** A table's order paid first (pay-first branch) */
          prepaidTableNote: string
          payFirst: string
          /** `{name}` — nothing left to pay */
          close: string
          /** `{name}` */
          closed: string
     }
     tabs: {
          label: string
          pos: string
          orders: string
          pay: string
          drawer: string
          /** Today's orders at this branch (decided 2026-12-04) */
          transactions: string
          transactionsIntro: string
     }
     /** /billing/drawer — open, pay in / out, count and close (Module 3 spec §4) */
     drawer: {
          metaTitle: string
          intro: string
          /** Owner / managers: each cashier's open drawer */
          others: string
          othersHint: string
          /** Handover: go on with another person's open drawer (decided 2026-12-04) */
          handover: string
          handoverHint: string
          continue: string
          continueTitle: string
          continueBody: string
          continueSubmit: string
          continuing: string
          continuedToast: string
          handedTo: string
          continuedFrom: string
          /** `{amount}`: the cash added on top at a handover */
          addedAtHandover: string
          addOn: string
          addTitle: string
          addRemove: string
          addHint: string
          addUsd: string
          addKhr: string
          addedReason: string
          /** Shift to shift (decided 2026-12-15): cash left for the next shift, taken out, today's drawers */
          leftTitle: string
          leftHint: string
          leftUsd: string
          leftKhr: string
          takenOut: string
          carryTitle: string
          carryHint: string
          carryDiff: string
          startNew: string
          fromLastShift: string
          stale: string
          todayTitle: string
          todayHint: string
          todayCashSales: string
          todayOverShort: string
          todayTakenOut: string
          todayInDrawers: string
          todayOpen: string
          colLeft: string
          colTaken: string
          todayNone: string
          prefilled: string
          closedTitle: string
          /** POS drawer panel: link to the full Cash drawer page */
          seeAll: string
          closedBody: string
          /** The popup when the POS opens with the drawer closed */
          promptBody: string
          promptLater: string
          open: string
          openTitle: string
          float: string
          floatKhr: string
          floatHint: string
          /** Open drawer: a dollar float over the warning amount */
          floatBig: string
          /** A drawer form sent with an amount left empty */
          requiredAlert: string
          opening: string
          opened: string
          /** `{time}` `{name}` */
          openSince: string
          floatLabel: string
          cashSales: string
          /** Drawer: the change handed back (neutral card), and the note under it */
          changeGiven: string
          changeGivenNote: string
          salesCount: PluralForms
          payIns: string
          payOuts: string
          refunds: string
          expected: string
          move: string
          moveTitle: string
          kind: string
          kinds: { in: string; out: string }
          amount: string
          amountKhr: string
          currency: string
          currencies: { USD: string; KHR: string }
          dollars: string
          riel: string
          reason: string
          reasonPlaceholder: string
          saveMove: string
          savingMove: string
          moved: string
          close: string
          closeTitle: string
          closeBody: string
          countedUsd: string
          countedKhr: string
          /** Close drawer: the note counter */
          countMode: string
          countNotes: string
          typeTotals: string
          notesHint: string
          notesOther: string
          /** `{note}` */
          noteQuantity: string
          counted: string
          difference: string
          diff: { even: string; over: string; short: string }
          note: string
          notePlaceholder: string
          closing: string
          closedToast: string
          movements: string
          noMovements: string
          payments: string
          noPayments: string
          noChange: string
          paymentColumns: { invoice: string; total: string; received: string; change: string }
          columns: { time: string; kind: string; amount: string; reason: string; by: string }
          history: string
          noHistory: string
          historyColumns: {
               cashier: string
               opened: string
               closed: string
               by: string
               float: string
               expected: string
               counted: string
               difference: string
          }
     }
     /** The counter's Transactions tab: today's payments and refunds (decided 2026-12-04) */
     ledger: {
          tabs: { all: string; payments: string; refunds: string }
          search: string
          allMethods: string
          columns: {
               transaction: string
               invoice: string
               table: string
               method: string
               amount: string
               status: string
               by: string
               time: string
          }
          status: { paid: string; refunded: string; partlyRefunded: string; refund: string }
          /** `{name}` who approved a refund */
          approved: string
          empty: string
          noMatch: string
          collected: string
          refunded: string
          net: string
     }
     /** The printed receipt (80 mm): these, and the guest receipt's labels (`guest`) */
     receipt: {
          /** `{invoice}` */
          metaTitle: string
          cashier: string
          dining: string
          takeaway: string
          orders: string
          reference: string
          /** `{tin}` */
          vatTin: string
          /** `{phone}` */
          phone: string
          thanks: string
          print: string
          back: string
          /** Paid today: open / print an invoice's receipt */
          reprint: string
          notFound: string
     }
     /** "Print on this device" and the printer test page (decided 2026-12-17) */
     printer: {
          /** The POS's tool button */
          button: string
          title: string
          note: string
          label: string
          on: string
          off: string
          test: string
          testHelp: string
          /** The test page couldn't print (no internet) */
          testFailed: string
          /** The receipt didn't print by itself: Print receipt is right there */
          receiptFailed: string
          /** This device prints the kitchen's tickets (or the kitchen's own computer does) */
          kitchen: string
          kitchenOn: string
          kitchenOff: string
          /** This device's paper width (80 or 58 mm) */
          paper: string
          paperHelp: string
          /** `{width}` */
          paperMm: string
          close: string
          testPage: {
               heading: string
               printedAt: string
               sample: string
               total: string
               ok: string
               /** `{width}` */
               paper: string
          }
     }
     /** KHQR through ABA PayWay on the POS (ABA's POS flow) */
     counterQr: {
          hint: string
          /** `{amount}` */
          show: string
          starting: string
          waiting: string
          dontPayTwice: string
          /** `{amount}` the QR's, `{now}` the bill's */
          billChanged: string
          cancel: string
          fullScreen: string
          closeFullScreen: string
          customerDisplay: string
          /** The QR ended without being paid */
          ended: { failed: string; expired: string; cancelled: string; duplicate: string }
     }
     /** The customer display (/display) */
     display: {
          metaTitle: string
          fullScreen: string
          welcome: string
          idle: string
          thanks: string
          /** `{amount}` */
          paid: string
          /** The ticket's heading while the cashier rings items up */
          yourOrder: string
          /** `{count}` items: one / other */
          items: PluralForms
          seeYou: string
          /** While the cashier takes payment: `{method}` Cash, Card… */
          payingBy: string
          toPay: string
          leftToPay: string
          received: string
          change: string
          stillToPay: string
          /** How the change goes back */
          changeIn: { mixed: string; usd: string; khr: string }
     }
     /** The POS's Customer display dialog: this computer's second screen, or a tablet */
     displayPair: {
          here: string
          hereHint: string
          tablet: string
          tabletHint: string
          /** `{code}` */
          till: string
          copy: string
          copied: string
     }
     /** POS with no internet: new sales paid in cash, saved on the device, sent later */
     offline: {
          /** Written in the order's activity (the restaurant's records) */
          activity: string
          metaTitle: string
          title: string
          subtitle: string
          sellOffline: string
          offlineNow: string
          backOnline: string
          backOnlineManual: string
          openPos: string
          notReady: {
               none: string
               old: string
               drawerClosed: string
               cashOff: string
               /** Staff on this device: the drawer opens with Clock in on My shift */
               drawerClosedShift: string
          }
          savedAt: string
          payTitle: string
          paidTitle: string
          paidBody: string
          printAgain: string
          nextSale: string
          waiting: PluralForms
          sendNow: string
          sent: PluralForms
          problems: {
               drawerClosed: string
               wrongBranch: string
               signedOut: string
               failed: string
               billChanged: string
          }
          full: string
          receiptNote: string
          kitchenTicket: string
          /** The tables strip of the offline register */
          tables: string
          /** A table with no bill */
          free: string
          /** A table's bill that was open online when the internet went */
          openBefore: string
          /** A table served on this device with no internet */
          servedOffline: string
          onBill: string
          /** `{table}`: "Send to kitchen" at a table, its kitchen ticket printing */
          roundPrinted: string
          /** `{table}`: the same with no Kitchen Display (nothing printed) */
          roundSaved: string
          /** `{table}`, `{amount}`: paid offline, but its bill online is different now */
          billChanged: string
          done: string
          /** The offline register's tabs */
          views: { sell: string; orders: string; kitchen: string; drawer: string; shift: string }
          /** Orders tab: what was done offline on this device, not sent yet */
          orders: {
               empty: string
               notPaid: string
               receipt: string
               /** `{ref}`: a table's round, #1, #2 … */
               ticket: string
               /** Take a dish sent offline off a table (a manager or the owner) */
               remove: string
               removeTitle: string
               /** `{dish}`, `{table}` */
               removeBody: string
               reason: string
               removed: string
               rounds: PluralForms
          }
          /** Kitchen tab (the Kitchen Display can't get orders with no internet) */
          kitchenEmpty: string
          kitchenStatus: { pending: string; preparing: string; ready: string; served: string }
          /** The button that moves an order on from that column */
          kitchenNext: { pending: string; preparing: string; ready: string }
          /** My shift tab with no internet */
          shift: {
               savedNote: string
               clockedIn: string
               clockedOut: string
               breakStarted: string
               breakEnded: string
               noBreaksLeft: string
               countTitle: string
               countBody: string
               /** `{amount}` */
               expected: string
               countedUsd: string
               countedKhr: string
               /** `{amount}` */
               difference: string
               closeAndOut: string
          }
          /** `{count}`: the popup while what was done offline is being sent */
          syncing: string
          /** The dialog when it can't all be sent and the cashier must do something */
          syncAlertTitle: string
          syncAlertOk: string
          askTitle: string
          askBody: string
          later: string
          /** The kitchen ticket of dishes taken off */
          removedTicket: string
          /** "% Discount" while charging offline */
          discount: {
               add: string
               /** `{percent}`, `{reason}` */
               applied: string
               remove: string
               percent: string
               reason: string
               apply: string
               cancel: string
               upTo: string
               needsManager: string
          }
          /** Cash drawer tab: pay in / pay out offline */
          drawer: {
               title: string
               closed: string
               expected: string
               payIn: string
               payOut: string
               currency: string
               usd: string
               khr: string
               amount: string
               /** `{amount}` */
               held: string
               reason: string
               saveIn: string
               saveOut: string
               savedIn: string
               savedOut: string
          }
     }
     methods: { cash: string; khqr: string; aba: string; card: string; other: string }
     errors: Record<BillingErrorCode, string>
}

export const billing: BillingContent = {
     guest: {
          title: 'Your bill',
          table: 'Table {label}',
          tableColumn: 'Table',
          items: 'Items',
          subtotal: 'Subtotal',
          serviceCharge: 'Service charge',
          vat: 'VAT',
          total: 'Total',
          riel: '≈ {amount} @ {rate}',
          requested: 'Bill requested',
          requestedBody: 'A staff member is on the way. You can pay in cash.',
          inProgress:
               'Some dishes are still on their way. Your bill is ready once everything is served.',
          empty: 'Nothing to pay yet.',
          myOrders: 'My orders',
          orderMore: 'Order more',
          paidTitle: 'Payment successful',
          paidBody: 'Thank you for dining with us!',
          paidFirstBody: 'The kitchen is preparing your order now. Track it in My orders.',
          receipt: 'Receipt',
          invoice: 'Invoice',
          date: 'Date',
          method: 'Method',
          received: 'Received',
          change: 'Change',
          discount: 'Discount',
          refunded: 'Refunded',
          paid: 'Paid',
          chooseTitle: 'Payment method',
          amountToPay: 'Amount to pay',
          fastest: 'Fastest',
          choiceNames: {
               khqr: 'ABA KHQR',
               card: 'Credit/Debit Card',
               cash: 'Cash',
          },
          choiceHints: {
               khqr: 'Scan to pay with any banking app',
               card: 'A staff member brings the card machine',
               cash: 'A staff member comes to your table',
          },
          payNow: 'Pay {amount}',
          callStaff: { card: 'Call staff · pay by card', cash: 'Call staff · pay in cash' },
          onlineNotReady: 'ABA KHQR opens once everything is served.',
          orPayOnline: 'Or pay now in your banking app',
          requestedWith: {
               card: 'A staff member is on the way with the card machine.',
               cash: 'A staff member is on the way. Please have cash ready.',
          },
          scanTitle: 'Scan to pay',
          expiresIn: 'Expires in {time}',
          waiting: 'Waiting for payment…',
          dontPayTwice:
               'Screenshot this code, or open your banking app and scan it. We confirm automatically, so please don’t pay twice.',
          openAba: 'Open in ABA Mobile',
          openAbaPage: 'Pay with ABA KHQR',
          webTitle: 'Paying with ABA KHQR',
          webWaiting:
               'Finish paying in ABA’s window. Closed it, or ABA Mobile didn’t open? Tap Pay with ABA KHQR to open it again.',
          abaWindowFailed:
               'ABA’s payment window didn’t open. Check your connection and try again, or choose another method.',
          abaDidntOpen:
               'ABA Mobile didn’t open, said “Invalid QR”, or you came back without paying? Try again below, or pay on ABA’s page with any banking app.',
          inAppBrowser:
               'To pay with ABA Mobile, open this page in your phone’s browser (Safari or Chrome): tap ⋯ → Open in browser. Or scan the code below.',
          changeMethod: 'Change method',
          secured: 'Secured · confirmed by your bank only',
          lateCheck: 'This code has run out. Still checking with your bank…',
          failed: 'The bank didn’t accept this payment. Try again, or ask a staff member.',
          fakeTitle: 'Local test · fake ABA (no money)',
          fakePay: 'Simulate payment',
          fakeDecline: 'Simulate decline',
     },
     desk: {
          metaTitle: 'Billing',
          intro: 'Today’s paid invoices with their payment method. Refund here when a guest returns a dish or was charged too much.',
          tables: 'Tables to pay',
          requested: 'Bill requested',
          requestedWith: { card: 'Bill requested · Card', cash: 'Bill requested · Cash' },
          dining: 'Dining',
          table: 'Table {label}',
          item: 'Item',
          subtotal: 'Subtotal',
          serviceCharge: 'Service charge',
          vat: 'VAT',
          total: 'Total',
          riel: '≈ {amount} @ {rate}',
          notReady: 'Serve or cancel the remaining orders first.',
          nothing: 'Nothing to pay at this table yet.',
          cash: 'Cash',
          due: 'Amount to pay',
          received: 'Received (USD)',
          receivedKhr: 'Received (KHR)',
          quick: 'Quick amounts',
          exact: 'Exact',
          exactKhr: 'Exact ៛',
          changeWorth: '= {amount}',
          changeIn: 'Change in',
          changeModes: { mixed: '$ + ៛', usd: 'Dollars', khr: 'Riel' },
          change: 'Change to return',
          notEnough: 'Not enough received yet',
          confirm: {
               cash: 'Confirm cash · {amount}',
               khqr: 'Confirm KHQR · {amount}',
               card: 'Confirm card · {amount}',
               other: 'Confirm payment · {amount}',
          },
          saving: 'Saving…',
          paid: 'Paid · {invoice}',
          giveBack: 'Give back {amount}',
          cashLine: 'Received {received} · change {change}',
          cashExact: 'Received {received} · no change',
          drawerOpen: 'Drawer: {amount} · open since {time} by {name}',
          drawerClosed: 'Your cash drawer is closed: open it to take cash.',
          openDrawerLink: 'Open the cash drawer',
          drawerClosedPay:
               'Open it here to take cash: count the cash already inside, then this payment carries on. KHQR and card work without it.',
          pay: 'Take payment',
          method: 'Payment method',
          methodHint: {
               khqr: 'Ask the guest to scan your KHQR, then check the money arrived in your bank app.',
               card: 'Charge the card on your terminal, then confirm here.',
               other: 'Wing, Alipay, WeChat Pay…: check the money arrived, then confirm.',
          },
          reference: {
               khqr: 'Bank reference (optional)',
               card: 'Card’s last 4 digits (optional)',
               other: 'Wallet and reference',
          },
          pin: 'Manager PIN',
          pinHint: 'A manager (or you, if your role may) enters their 4-digit PIN.',
          addDiscount: 'Discount',
          discountTitle: 'Discount',
          percent: 'Discount (%)',
          percentHint:
               'Up to 10% anyone taking payments may give; more needs a manager. 0 removes it.',
          discountReason: 'Reason',
          discountReasonPlaceholder: 'e.g. Member, staff meal',
          saveDiscount: 'Apply discount',
          discountSaved: 'Discount applied',
          discountLine: 'Discount · {reason} {percent}%',
          authorised: 'Authorised · {name}',
          ordersTitle: 'Orders on this bill',
          paidOrders: 'Already paid',
          paidOrder: 'Paid · {invoice}',
          void: 'Void',
          voidLabel: 'Void order {number}',
          voidTitle: 'Void order {number}?',
          voidBody:
               'It comes off the bill and the kitchen board. A manager approves it; the reason is kept in its activity.',
          voidReason: 'Reason',
          voidReasonPlaceholder: 'e.g. Guest changed their mind',
          voided: 'Order voided',
          undo: 'Undo',
          fewer: 'Fewer {dish}',
          more: 'More {dish}',
          editChange: 'Change',
          startedNote:
               'The kitchen has already started some of what you’re taking off: give a reason. A manager approves it.',
          reasonOptional: 'Reason (optional)',
          editSave: 'Save changes',
          edited: 'Bill updated',
          cancelBill: 'Cancel',
          cancelTitle: 'Cancel {name}?',
          cancelBody:
               'Every order on this bill is cancelled and the bill closes (a table is free again).',
          cancelStartedNote:
               'The kitchen has already started on it: give a reason. A manager approves it.',
          cancelConfirm: 'Cancel bill',
          billCancelled: 'Bill cancelled',
          refund: 'Refund',
          refundLabel: 'Refund {invoice}',
          refundTitle: 'Refund {invoice}',
          refundMax: 'max {amount}',
          refundAmount: 'Refund amount (USD)',
          refundReason: 'Reason',
          refundReasons: {
               wrongOrder: 'Dish returned — wrong order',
               quality: 'Quality complaint',
               overcharged: 'Charged too much',
               other: 'Other',
          },
          refundNote: 'Note',
          confirmRefund: 'Confirm refund',
          refundSaved: 'Refund recorded',
          refundNotice:
               'Refunds need a Manager or the owner and are kept in the ledger. Cash comes out of the drawer.',
          refundedAll: 'Refunded',
          refundedPart: 'Refunded {amount}',
          split: {
               label: 'Split',
               button: 'Split payment',
               cancel: 'Pay in one go',
               hint: 'Add each KHQR, card or other part with its amount. The last payment (cash or any method) pays what is left.',
               amount: 'Amount',
               add: 'Add {method} · {amount}',
               parts: 'Parts',
               left: 'Left to pay',
               remove: 'Remove {method} {amount}',
               tooMuch: 'A part must be less than what is left. To pay all of it, confirm it as the last payment.',
               equal: 'Split evenly',
               ways: 'Split between {count} guests: {amount} each',
               pickMethod: 'Pick KHQR, card or other to add a part. Cash pays what is left.',
               progress: 'Paid so far',
               paidOf: '{paid} of {total} paid',
          },
          paidToday: 'Paid today',
          autoTotal: 'Auto total',
          invoices: 'Invoices',
          columns: {
               invoice: 'Invoice',
               table: 'Table',
               total: 'Total',
               method: 'Method',
               time: 'Time',
               actions: 'Actions',
          },
          nonePaid: 'No payment yet today.',
          soon: 'Splitting a bill by dish comes next.',
     },
     pos: {
          tables: 'Tables',
          toPay: '{count} to pay',
          guestPaying:
               'The guest is paying {amount} with ABA on their phone (until {time}). Wait for it before you charge, or the bill is paid twice.',
          holdNote: 'Not in the kitchen yet: it goes there once paid.',
          unpaid: 'To pay',
          hideTables: 'Hide tables',
          showTables: 'Show tables',
          openSales: 'Open sales',
          hideSales: 'Hide open sales',
          showSales: 'Show open sales',
          fullScreen: 'Full screen',
          exitFullScreen: 'Exit full screen',
          customerDisplay: 'Customer display',
          newSale: 'New sale',
          newSaleHint: 'No table · its own bill, no service charge, paid first',
          newSaleDiningHint: 'No table · eats here, its own bill, paid first',
          saleType: { label: 'How the guest eats', takeaway: 'Takeaway', dining: 'Dine-in' },
          free: 'Free',
          held: {
               one: '1 table also has an unpaid bill from an earlier day. New guests get their own bill; settle the old one under Earlier days.',
               other: '{count} tables also have unpaid bills from earlier days. New guests get their own bill; settle the old ones under Earlier days.',
          },
          heldOpen: 'Open Earlier days',
          move: {
               button: 'Move table',
               title: 'Move {name}',
               free: 'Free tables',
               seated: 'Tables with guests',
               seatedHint: 'Joins their bill: one bill for both tables.',
               none: 'No other table to move to.',
               moveTo: 'Move to {label}',
               joinTo: 'Join {label}’s bill',
               joinNote:
                    'Every dish on this bill joins {label}’s bill, and this table becomes free. A bill with a discount can’t join.',
               moved: 'Moved to {label}.',
               joined: 'Joined {label}’s bill.',
          },
          paid: {
               title: 'Paid · {invoice}',
               print: 'Print receipt',
               next: 'Next sale',
          },
          freeHint: 'Free table · tap dishes to start its order',
          locked: 'A sale with no table is one order. For more dishes, start a New sale.',
          charge: 'Charge {amount}',
          payTitle: 'Take payment · {name}',
          pickTable: 'Pick a table with a bill to take payment.',
          metaTitle: 'POS',
          open: { one: '{count} open', other: '{count} open' },
          takeaway: 'Takeaway',
          takeawayName: 'Takeaway #{number}',
          takeawayTag: 'TA',
          diningName: 'Dine-in #{number}',
          diningTag: 'DI',
          orders: {
               button: 'Orders',
               title: 'Today’s orders',
               tabs: { all: 'All', active: 'In progress', done: 'Served', cancelled: 'Cancelled' },
               search: 'Order number, table or dish',
               empty: 'No orders yet today.',
               noMatch: 'No order matches.',
               openBill: 'Open bill',
               receipt: 'Receipt',
               paid: 'Paid',
          },
          earlier: 'Earlier days',
          earlierHint:
               'Left open from an earlier day. Open each one to charge it or cancel its orders, so today starts clean.',
          since: 'Since {time}',
          keypad: 'Keypad',
          backspace: 'Delete one digit',
          close: 'Close {name}',
          closed: '{name} closed',
          prepaid: 'Paid · in the kitchen',
          prepaidNote: 'Paid. It closes by itself once the kitchen marks it served.',
          prepaidTableNote:
               'Paid. The kitchen has it. Once it’s served, close the table when the guests leave.',
          payFirst: 'Pay first: no table, so the customer pays now, while it cooks.',
          closeHint: 'The table closes by itself once paid (balance $0.00).',
     },
     tabs: {
          transactions: 'Transactions',
          transactionsIntro:
               'Every payment and refund of today at this branch. A payment is never changed: a refund is its own entry. Tap an invoice to open its receipt.',
          label: 'Billing',
          pos: 'POS',
          orders: 'Orders',
          pay: 'Paid today',
          drawer: 'Cash drawer',
     },
     drawer: {
          metaTitle: 'Cash drawer',
          intro: 'Your own cash drawer: open it with the cash in it when you start, note any cash put in or taken out, and count it when you finish. Only the cash you take goes into it.',
          others: 'Other open drawers',
          othersHint:
               'Each cashier’s own drawer. If someone left without closing theirs, count its cash and close it here.',
          handover: 'Or go on with a drawer that is open',
          handoverHint:
               'Someone else’s drawer is still open here. Count its cash, together if you can: their drawer closes with your count, and yours opens with that cash.',
          continue: 'Continue {name}’s drawer',
          continueTitle: 'Continue {name}’s drawer',
          continueBody:
               'Count the cash in it. Their drawer closes with your count (over or short shows on it), and your drawer opens with this cash as its float.',
          continueSubmit: 'Count and continue',
          continuing: 'Continuing…',
          continuedToast: 'Your drawer is open with the counted cash',
          handedTo: 'Handed to {name}',
          continuedFrom: 'Continued from {name}’s drawer',
          addedAtHandover: 'Added at handover {amount}',
          addOn: 'Add on',
          addTitle: 'Add on (optional)',
          addRemove: 'Remove the add on',
          addHint: 'Cash you put in on top, e.g. more change. It goes into your drawer as a pay in.',
          addUsd: 'Add dollars (USD)',
          addKhr: 'Add Riel (KHR)',
          addedReason: 'Added at handover',
          leftTitle: 'Leave for the next shift',
          leftHint:
               'Cash that stays in the drawer for the next cashier. The rest is taken out (to the owner or the safe).',
          leftUsd: 'Dollars left',
          leftKhr: 'Riel left',
          takenOut: 'Taken out {amount}',
          carryTitle: '{name} left {amount} in the drawer',
          carryHint: 'Count it. Change the amount if it is different.',
          carryDiff: 'Different from what was left: {amount}',
          startNew: 'Start a new drawer instead',
          fromLastShift: 'Continue from the last shift',
          stale: 'Open since {date}',
          todayTitle: 'Today — all drawers',
          todayHint:
               'Every cashier’s drawer today: cash sales, counted, taken out and still in the drawers.',
          todayCashSales: 'Cash sales',
          todayOverShort: 'Over / short',
          todayTakenOut: 'Taken out',
          todayInDrawers: 'Still in drawers',
          todayOpen: 'Open',
          colLeft: 'Left for next',
          colTaken: 'Taken out',
          todayNone: 'No drawer opened today yet.',
          prefilled:
               'Filled in with what the drawer should hold. Change it if the cash you count is different.',
          closedTitle: 'Your cash drawer is closed',
          seeAll: 'Payments and past drawers',
          closedBody:
               'Open your drawer with the cash inside (the float) before taking cash payments.',
          promptBody:
               'Open it before you take orders at the counter: count the cash already inside. Every cash payment then goes into it, so the count at the end of the shift is right.',
          promptLater: 'Not now (card and QR only)',
          open: 'Open drawer',
          openTitle: 'Open the cash drawer',
          float: 'Starting cash (float, USD)',
          floatKhr: 'Starting Riel (float, KHR)',
          floatHint: 'The cash in the drawer now, for change. 0 if it is empty.',
          floatBig: 'That’s a lot of dollars. If it is Riel, put it in the Riel field below.',
          requiredAlert: 'Fill in every amount before you go on. Type 0 if there is none.',
          opening: 'Opening…',
          opened: 'Cash drawer opened',
          openSince: 'Open since {time} · {name}',
          floatLabel: 'Float',
          cashSales: 'Cash sales',
          changeGiven: 'Change given',
          changeGivenNote: 'Already in cash sales',
          salesCount: {
               one: '{count} payment',
               other: '{count} payments',
          },
          payIns: 'Pay in',
          payOuts: 'Pay out',
          refunds: 'Cash refunds',
          expected: 'Expected in drawer',
          move: 'Pay in / out',
          moveTitle: 'Pay in / pay out',
          kind: 'Type',
          kinds: {
               in: 'Pay in',
               out: 'Pay out',
          },
          amount: 'Amount (USD)',
          amountKhr: 'Amount (KHR)',
          currency: 'Currency',
          currencies: { USD: 'Dollars ($)', KHR: 'Riel (៛)' },
          dollars: 'Dollars',
          riel: 'Riel',
          reason: 'Reason',
          reasonPlaceholder: 'e.g. Ice from the market',
          saveMove: 'Save',
          savingMove: 'Saving…',
          moved: 'Saved',
          close: 'Close drawer',
          closeTitle: 'Close the cash drawer',
          closeBody:
               'Count the cash in the drawer. The count and any difference are saved with your name.',
          countedUsd: 'Counted dollars (USD)',
          countedKhr: 'Counted Riel (KHR)',
          countMode: 'How to count',
          countNotes: 'Count notes',
          typeTotals: 'Type totals',
          notesHint: 'Type how many of each note is in the drawer: the total adds itself up.',
          notesOther: 'Other',
          noteQuantity: 'Number of {note} notes',
          counted: 'Counted',
          difference: 'Difference',
          diff: {
               even: 'Even',
               over: 'Over',
               short: 'Short',
          },
          note: 'Note',
          notePlaceholder: 'Why is it over or short?',
          closing: 'Closing…',
          closedToast: 'Cash drawer closed',
          movements: 'Pay ins and outs',
          noMovements: 'No cash put in or taken out yet.',
          payments: 'Cash payments',
          noPayments: 'No cash payment yet.',
          noChange: 'No change',
          paymentColumns: {
               invoice: 'Invoice',
               total: 'Bill',
               received: 'Received',
               change: 'Change given',
          },
          columns: {
               time: 'Time',
               kind: 'Type',
               amount: 'Amount',
               reason: 'Reason',
               by: 'By',
          },
          history: 'Closed drawers',
          noHistory: 'No closed drawer yet.',
          historyColumns: {
               cashier: 'Cashier',
               opened: 'Opened',
               closed: 'Closed',
               by: 'Closed by',
               float: 'Float',
               expected: 'Expected',
               counted: 'Counted',
               difference: 'Difference',
          },
     },
     ledger: {
          tabs: {
               all: 'All',
               payments: 'Payments',
               refunds: 'Refunds',
          },
          search: 'Search transaction, invoice, table or staff',
          allMethods: 'Every method',
          columns: {
               transaction: 'Transaction',
               invoice: 'Invoice',
               table: 'Table',
               method: 'Method',
               amount: 'Amount',
               status: 'Status',
               by: 'By',
               time: 'Time',
          },
          status: {
               paid: 'Paid',
               refunded: 'Refunded',
               partlyRefunded: 'Partly refunded',
               refund: 'Refund',
          },
          approved: '✓ {name}',
          empty: 'No payments yet today.',
          noMatch: 'No transactions match.',
          collected: 'Collected',
          refunded: 'Refunded',
          net: 'Net',
     },
     receipt: {
          metaTitle: 'Receipt {invoice}',
          cashier: 'Cashier',
          dining: 'Dine-in',
          takeaway: 'Takeaway',
          orders: 'Orders',
          reference: 'Reference',
          vatTin: 'VAT TIN {tin}',
          phone: 'Tel. {phone}',
          thanks: 'Thank you! Please come again.',
          print: 'Print',
          back: 'Back',
          reprint: 'Receipt',
          notFound: 'This invoice was not found.',
     },
     printer: {
          button: 'Printer',
          title: 'This device’s printer',
          note: 'Saved on this device only. Set it on each computer, tablet or phone.',
          label: 'Print on this device',
          on: 'On: receipts and kitchen tickets print here by themselves, as your printer settings say.',
          off: 'Off: nothing prints here by itself. Use this on phones and devices with no printer. You can still tap Print receipt.',
          test: 'Print a test page',
          testHelp: 'Prints a short test receipt, to check the printer and the paper.',
          testFailed: 'The test page didn’t print. Check the internet and try again.',
          receiptFailed: 'The receipt didn’t print by itself. Tap Print receipt.',
          kitchen: 'Kitchen tickets here',
          kitchenOn:
               'On: new orders print their kitchen ticket here (when Kitchen tickets is on in Settings → Printer).',
          kitchenOff:
               'Off: only receipts print here. Use this at the counter when the kitchen has its own computer and printer.',
          paper: 'Paper width',
          paperHelp: 'The roll in this device’s printer. Most are 80 mm; small printers use 58 mm.',
          paperMm: '{width} mm',
          close: 'Close',
          testPage: {
               heading: 'Printer test',
               printedAt: 'Printed',
               sample: 'Sample dish',
               total: 'Total',
               ok: 'If you can read this clearly, your printer works.',
               paper: 'Paper: {width} mm roll',
          },
     },
     counterQr: {
          hint: 'ABA makes a QR for this bill. The customer scans it with any bank app; the sale turns paid by itself once ABA confirms.',
          show: 'Show ABA QR · {amount}',
          starting: 'Asking ABA for the QR…',
          waiting: 'Waiting for the customer to pay…',
          dontPayTwice: 'Never take a second payment while this QR is waiting.',
          billChanged:
               'The bill changed: this QR still asks {amount}, the bill is now {now}. Cancel it, then show a new QR.',
          cancel: 'Cancel QR',
          fullScreen: 'Full screen',
          closeFullScreen: 'Close',
          customerDisplay: 'Customer display',
          ended: {
               failed: 'ABA declined the payment. Show a new QR or take another method.',
               expired: 'The QR ran out unpaid. Show a new QR to try again.',
               cancelled: 'QR cancelled. Take another method, or show a new QR.',
               duplicate:
                    'This bill was already paid another way. Refund the ABA payment in your ABA portal.',
          },
     },
     display: {
          metaTitle: 'Customer display',
          fullScreen: 'Full screen',
          welcome: 'Welcome',
          idle: 'Your total and the payment QR appear here.',
          thanks: 'Thank you!',
          paid: 'Payment received · {amount}',
          yourOrder: 'Your order',
          seeYou: 'See you again soon',
          items: { one: '{count} item', other: '{count} items' },
          payingBy: 'Paying by {method}',
          toPay: 'To pay',
          leftToPay: 'Left to pay',
          received: 'Received',
          change: 'Your change',
          stillToPay: 'Still to pay',
          changeIn: { mixed: 'In dollars + Riel', usd: 'In dollars', khr: 'In Riel' },
     },
     displayPair: {
          here: 'Second screen on this computer',
          hereHint: 'Opens on the external monitor next to this POS.',
          tablet: 'A tablet facing the customer',
          tabletHint:
               'On the tablet, sign in as the owner or a cashier, then scan this code or open the link.',
          till: 'This till: {code}',
          copy: 'Copy link',
          copied: 'Link copied',
     },
     offline: {
          activity: 'Offline sale',
          metaTitle: 'Offline sales',
          title: 'Offline sales',
          subtitle: 'No internet · new sales and tables, paid in cash',
          sellOffline: 'Sell offline',
          offlineNow: 'No internet. You can keep selling: new sales and tables, paid in cash.',
          backOnline: 'The internet is back. Your offline sales are being sent.',
          backOnlineManual: 'The internet is back. Tap Send now to send your offline sales.',
          openPos: 'Open the POS',
          notReady: {
               none: 'Offline sales aren’t ready on this device. Open the POS once with the internet on.',
               old: 'The menu saved on this device is more than 7 days old. Open the POS with the internet on to update it.',
               drawerClosed:
                    'Your cash drawer was closed. Open it on the POS while the internet works, then you can sell offline.',
               cashOff: 'Cash is switched off for the POS, so offline sales are off too.',
               drawerClosedShift:
                    'Your cash drawer is closed. Clock in on My shift to open it, then you can sell.',
          },
          savedAt: 'Menu saved {time}',
          payTitle: 'Take cash · {name}',
          paidTitle: 'Paid · offline',
          paidBody: 'Saved on this device as {receipt}. It is sent when the internet is back.',
          printAgain: 'Print again',
          nextSale: 'Next sale',
          waiting: {
               one: '{count} offline sale waiting to send',
               other: '{count} offline sales waiting to send',
          },
          sendNow: 'Send now',
          sent: { one: '{count} offline sale sent', other: '{count} offline sales sent' },
          problems: {
               drawerClosed: 'Open your cash drawer to send the offline sales.',
               wrongBranch:
                    'These offline sales are from another branch: sign in there to send them.',
               signedOut: 'Sign in with your PIN to send the offline sales.',
               failed: 'Some offline sales couldn’t be sent. Trying again soon.',
               billChanged: 'A table’s bill changed while offline. Take its payment on the POS.',
          },
          full: 'Too many sales are waiting on this device. Connect to the internet to send them first.',
          receiptNote: 'Offline receipt. The invoice number comes when the internet is back.',
          kitchenTicket: 'Kitchen ticket',
          tables: 'Tables',
          free: 'Free',
          openBefore: 'Ordered before the internet went. Add dishes, or charge.',
          servedOffline: 'Served offline. Add dishes, or charge.',
          onBill: 'On the bill',
          roundPrinted: 'Sent · {table}. The kitchen ticket is printing.',
          roundSaved: 'Sent · {table}.',
          billChanged:
               '{table}: the bill changed while offline. Take its payment on the POS ({amount} was paid in cash).',
          done: 'Done',
          views: {
               sell: 'Sell',
               orders: 'Orders',
               kitchen: 'Kitchen',
               drawer: 'Cash drawer',
               shift: 'My shift',
          },
          orders: {
               empty: 'Nothing done offline on this device yet.',
               notPaid: 'Not paid yet',
               receipt: 'Receipt',
               ticket: 'Kitchen ticket {ref}',
               remove: 'Remove',
               removeTitle: 'Remove a dish?',
               removeBody: '{dish} at {table}. The kitchen gets a “Removed” ticket.',
               reason: 'Why',
               removed: 'Dish removed.',
               rounds: { one: '{count} round', other: '{count} rounds' },
          },
          kitchenEmpty: 'No orders in the kitchen.',
          kitchenStatus: {
               pending: 'New',
               preparing: 'Preparing',
               ready: 'Ready',
               served: 'Served',
          },
          kitchenNext: { pending: 'Start', preparing: 'Ready', ready: 'Served' },
          shift: {
               savedNote:
                    'With no internet: saved on this device, and sent when the internet is back.',
               clockedIn: 'Clocked in. Saved on this device.',
               clockedOut: 'Clocked out. Saved on this device.',
               breakStarted: 'Break started. Saved on this device.',
               breakEnded: 'Break ended. Saved on this device.',
               noBreaksLeft: 'No breaks left in this shift.',
               countTitle: 'Count your cash drawer',
               countBody: 'Count the cash in the drawer. It all stays for the next shift.',
               expected: 'Expected: {amount}',
               countedUsd: 'Cash counted (USD)',
               countedKhr: 'Cash counted (Riel)',
               difference: 'Difference: {amount}',
               closeAndOut: 'Close drawer and clock out',
          },
          syncing: 'Sending {count} offline items…',
          syncAlertTitle: 'Offline sales not sent yet',
          syncAlertOk: 'OK',
          /** Settings → POS → auto send off: the cashier is asked when the internet is back */
          askTitle: 'The internet is back',
          askBody: 'Send them to tok-scan now?',
          later: 'Later',
          removedTicket: 'Removed',
          discount: {
               add: 'Add discount',
               applied: 'Discount {percent}% · {reason}',
               remove: 'Remove',
               percent: 'Discount (%)',
               reason: 'Reason',
               apply: 'Apply',
               cancel: 'Cancel',
               upTo: 'Up to 10%. More needs a manager or the owner.',
               needsManager: 'More than 10% needs a manager or the owner.',
          },
          drawer: {
               title: 'Pay in / pay out',
               closed: 'Your cash drawer is closed. Open it first, then you can pay in or out.',
               expected: 'The drawer should hold',
               payIn: 'Pay in',
               payOut: 'Pay out',
               currency: 'Currency',
               usd: 'Dollars',
               khr: 'Riel',
               amount: 'Amount',
               held: 'In the drawer: {amount}',
               reason: 'Reason',
               saveIn: 'Save pay in',
               saveOut: 'Save pay out',
               savedIn: 'Pay in saved on this device.',
               savedOut: 'Pay out saved on this device.',
          },
     },
     methods: { cash: 'Cash', khqr: 'KHQR', aba: 'ABA KHQR', card: 'Card', other: 'Other' },
     errors: {
          generic: 'Something went wrong. Please try again.',
          notReady:
               'Some orders are still waiting, cooking or ready to serve. Serve or cancel them first.',
          nothingToPay: 'There is nothing to pay at this table yet.',
          notEnough: 'The cash received is less than the total.',
          alreadyPaid: 'This bill has just been paid.',
          invalidTable:
               'This QR code doesn’t work any more. Please scan the code on your table again.',
          drawerClosed: 'Your cash drawer is closed. Open it first (Orders → Cash drawer).',
          drawerOpen: 'The cash drawer is already open.',
          notEnoughCash: 'There isn’t that much cash in the drawer.',
          notEnoughRiel: 'Not enough Riel in the drawer for this change: give it in dollars.',
          leftTooMuch: 'You can’t leave more than you counted.',
          carryTaken: 'Someone already took on that cash. Look again.',
          required: 'Required.',
          tooLong: 'Too long.',
          amountInvalid: 'Enter a valid amount, e.g. 12.50.',
          amountRequired: 'Type the amount, even 0.',
          noteRequired: 'The count doesn’t match: say why in a note.',
          pinRequired: 'Enter the manager’s PIN.',
          pinWrong: 'Wrong PIN.',
          pinLocked: 'Too many wrong PINs. Wait a minute and try again.',
          notAllowed: 'This person may not approve this.',
          discountInvalid: 'Enter a percentage from 0 to 100.',
          notVoidable: 'This order is already finished or cancelled.',
          tooMuch: 'More than what is left to refund.',
          referenceRequired: 'Say which wallet, and its reference.',
          billChanged: 'This bill changed meanwhile. Check it and try again.',
          tableInvalid: 'Choose another table of this branch.',
          mergeDiscount:
               'One of these bills has a discount. Remove it first, join the bills, then give the discount again.',
          qrCancelFailed:
               'The ABA QR for this bill is still waiting and ABA can’t be reached to cancel it. Try again in a moment.',
          onlinePending:
               'The guest is paying online. Wait a moment, or ask them to tap Change method.',
          onlineOff: 'Online payment isn’t available here. Please ask a staff member.',
          methodOff: 'This payment method isn’t available here. Please choose another.',
          onlineFailed: 'We couldn’t start the payment. Please try again, or ask a staff member.',
     },
}
