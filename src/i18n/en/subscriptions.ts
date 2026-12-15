/** English — the source of truth for Plan & billing (subscriptions module): km and zh must match it. */
import type { PlanPeriod } from '@/modules/core'
import type {
     PlanInvoiceKind,
     PlanInvoiceStatus,
     PlanPaidVia,
     PlanState,
     StaffProblemKind,
     SubscriptionsErrorCode,
} from '@/modules/subscriptions'
import type { PluralForms } from '@/shared/i18n/format'

export const subscriptions = {
     meta: { title: 'Plan & billing' },
     intro: 'Your tok-scan plan: what it includes, what you use, and your invoices.',
     /** The green bar on top (guide p.26), by how the plan stands */
     banner: {
          trial: 'You’re on the free trial: {days} left. Choose a plan to keep going.',
          trialNoEnd: 'You’re on the free trial. Choose a plan when you’re ready.',
          trialEnded: 'Your free trial has ended. Choose a plan to keep using tok-scan.',
          active: 'You’re on {plan}, paid until {date}.',
          activeAuto: 'You’re on {plan}. It renews by itself on {date}.',
          bookedNext: 'You’re on {plan} until {date}. Then {next} ({period}) starts, already paid.',
          bookedChange: 'You’re on {plan} until {date}. Then {next} ({period}) starts.',
          renewSoon: 'Your {plan} plan ends on {date}. Renew now so nothing stops.',
          overdue: 'Your {plan} plan ended on {date}. Pay to continue.',
          contract: 'You’re on {plan}, set up with the tok-scan team.',
          choose: 'Choose a plan',
          renew: 'Renew {plan}',
     } satisfies Record<
          | PlanState
          | 'trialNoEnd'
          | 'activeAuto'
          | 'bookedNext'
          | 'bookedChange'
          | 'choose'
          | 'renew',
          string
     >,
     days: { one: '{count} day', other: '{count} days' } as PluralForms,
     /** Monthly / Yearly, plan limits and features: the landing page's pricing texts (one copy) */
     periods: {
          /** "per month" in a price: $49 / month */
          per: { month: 'month', year: 'year' } satisfies Record<PlanPeriod, string>,
     },
     current: {
          label: 'Current plan',
          trial: 'Free trial',
          price: '{price} / {per}',
          free: 'Free',
          trialEnds: 'Trial ends {date}',
          paidUntil: 'Paid until {date}',
          contract: 'Arranged with the tok-scan team',
          state: {
               trial: 'Trial',
               trialEnded: 'Trial ended',
               active: 'Active',
               renewSoon: 'Renews soon',
               overdue: 'Overdue',
               contract: 'Active',
          } satisfies Record<PlanState, string>,
          booked: 'Next plan: {plan} · {period} from {date}. Already paid.',
          bookedDue:
               'Next plan: {plan} · {period} from {date} · {amount}, paid when it starts. You can change or cancel it until then.',
          cancelChange: 'Cancel change',
          /** A smaller plan booked: its limits apply already */
          bookedLimits: 'Until then, you can’t go over {plan}’s limits: {limits}.',
          bookedLimitsCancel: 'Cancel the change to add more.',
          bookedOver: 'You use more than {plan} allows. Remove the extra ones before {date}:',
          cancelled: 'Change cancelled. You stay on {plan}.',
     },
     usage: {
          title: 'Usage',
          outlets: 'Outlets',
          tables: 'Tables',
          staff: 'Staff seats',
          noLimit: 'no limit',
          over: 'You use more than your plan allows, so nothing new can be added. Remove the extra ones, or upgrade.',
     },
     plans: {
          title: 'Plans',
          perYear: '/ year',
          monthlyEquivalent: '{amount} a month',
          current: 'Current plan',
          choose: 'Choose',
          upgrade: 'Upgrade',
          switch: 'Switch',
          renew: 'Renew',
          keep: 'Keep {plan}',
          next: 'Next plan',
          booked: 'Booked',
          prepaidMore: 'You’ve already paid more for your next period',
          tooBig: 'Too small for what you use now',
          note: 'Guests’ payments (KHQR, ABA, cash) go straight to your own accounts — tok-scan only bills the plan.',
     },
     /** Choosing a plan: what it costs and when it starts */
     confirm: {
          title: '{plan} · {period}',
          new: 'Starts as soon as it’s paid, for one {per}: until {end}.',
          renewal: 'Continues from {start} for one more {per}: until {end}.',
          upgrade: '{plan} starts as soon as it’s paid. You pay only the difference for the {days} left; it still renews on {end}.',
          scheduled:
               'Starts on {start}, when your current period ends, until {end}. Nothing to pay today: it’s paid when it starts, and you can change or cancel it until then.',
          scheduledCredit:
               'Replaces the plan you already paid for {start} – {end}. You pay only the difference.',
          /** What the plan gives: its limits (and what the restaurant uses now), menus, features */
          included: 'What you get with {plan}',
          youUse: 'you use {used}',
          menus: 'Menus',
          designs: 'Menu designs',
          upTo: 'Up to {count}',
          unlimited: 'Unlimited',
          designsFree: '1 free design',
          designsAll: 'All menu designs',
          price: 'Price',
          upgradePrice: '{plan} for the days left',
          credit: 'Unused days of your current plan',
          total: 'To pay',
          create: 'Continue to payment',
          creating: 'One moment…',
          cancel: 'Cancel',
          prepaid: 'Already paid for your next period',
          dueOn: 'To pay on {date}',
          book: 'Book this plan',
          bookedToast: 'Booked: {plan} starts on {date}. Nothing to pay today.',
          overTitle: 'This plan is too small for what you use',
          over: {
               outlets: 'You have {used} outlets; this plan allows {limit}.',
               tables: 'You have {used} tables; this plan allows {limit}.',
               staff: 'You have {used} active staff; this plan allows {limit}.',
          },
          overHint: 'Remove or switch off the extra ones first, then choose it again.',
     },
     /** The invoice waiting for payment */
     open: {
          title: 'Waiting for payment',
          what: '{plan} · {period} · invoice {number}',
          covers: 'Covers {start} – {end}',
          methods: 'How would you like to pay?',
          khqr: 'ABA KHQR',
          khqrHint: 'Scan with ABA Mobile or any Bakong bank app',
          fastest: 'Fastest',
          card: 'Credit / debit card',
          cardHint: 'Visa, Mastercard, UnionPay, JCB',
          cardSaved: 'Saved for auto-renew',
          abaPay: 'ABA PAY',
          abaPayHint: 'Pay with ABA Mobile',
          accountSaved: 'Links your ABA account for auto-renew',
          transferName: 'Bank transfer',
          transferHint: 'The tok-scan team marks it paid within one working day',
          secured: 'Secured by ABA PayWay · tok-scan never sees your card',
          autoRenew: 'Renew automatically each month',
          autoRenewHint:
               'Pay by card or ABA PAY and ABA saves it: we charge {amount} a few days before each month ends. Turn it off any time.',
          transferTitle: 'Or pay by bank transfer',
          transfer:
               '{details} — write {number} in the transfer note. The tok-scan team marks it paid, usually within one working day.',
          transferContact:
               'To pay by bank transfer, contact the tok-scan team and quote {number}. We mark it paid, usually within one working day.',
          abaOff: 'Paying online isn’t available yet: pay by bank transfer.',
          cancel: 'Cancel this invoice',
          cancelTitle: 'Cancel invoice {number}?',
          cancelBody: 'Nothing is charged. You can choose a plan again at any time.',
          keep: 'Keep it',
          cancelled: 'Invoice cancelled.',
     },
     /** ABA KHQR (tok-scan's own ABA account) */
     pay: {
          title: 'Pay with ABA KHQR',
          payee: 'TOK-SCAN',
          expiresIn: 'Expires in {time}',
          waiting: 'Waiting for payment…',
          late: 'The code ran out — still checking with ABA…',
          dontPayTwice: 'Paid already? Wait a moment — don’t pay twice.',
          openApp: 'Open ABA Mobile',
          close: 'Close',
          secured: 'Secured by ABA PayWay',
          paid: 'Paid — thank you! Your plan is updated.',
          simulate: 'Simulate payment (test)',
          decline: 'Simulate decline (test)',
          declined: 'The payment was declined. Try again.',
     },
     card: {
          title: 'Pay by card',
          cancel: 'Cancel',
          windowFailed: 'ABA’s window didn’t open — taking you to ABA’s card page.',
          waiting: 'Enter your card in ABA’s window. This page updates by itself once ABA answers.',
          reopen: 'Open ABA’s window again',
          success: 'Payment successful',
          successNote: 'Your plan is paid. Thank you!',
          successAutoRenewAccount:
               'Your plan is paid, and your ABA account is linked to renew it each month.',
          abaPayTitle: 'Pay with ABA PAY',
          successAutoRenew: 'Your plan is paid, and your card is saved to renew it each month.',
          done: 'Continue',
          fake: {
               abaPayBanner: 'Test mode — ABA Mobile’s approval is simulated. Nothing is charged.',
               banner: 'Test mode — a pretend ABA card page. Nothing is charged.',
               fields: {
                    number: 'Card number',
                    expiry: 'Expiry date',
                    cvv: 'CVV',
                    name: 'Name on card',
               },
               title: 'Credit/Debit Card',
               saveCard: 'Save card for future payments',
               saveCardInfo: 'Kept at ABA to renew your plan each month',
               subtotal: 'Subtotal:',
               total: 'TOTAL:',
               errors: {
                    number: 'Enter a valid card number.',
                    expiry: 'Enter a future date as MM/YY.',
                    cvv: 'Enter the 3 or 4 digits on the back.',
                    name: 'Enter the name on the card.',
               },
               hint: 'Test cards: 4242 4242 4242 4242 is paid · 4000 0000 0000 0002 is declined. Any future date, any CVV.',
               pay: 'Pay {amount}',
               otp: 'Verification code',
               otpNote: 'Your bank sent a code to the phone for the card ending {last4}.',
               otpHint: 'Test code: 123456',
               otpWrong: 'That code is wrong. Try again.',
               back: 'Back',
               confirm: 'Verify',
          },
     },
     link: {
          title: 'Set up auto-renew',
          body: 'Save a card or ABA account and {plan} renews by itself: {amount} a few days before each month ends. Nothing is charged now.',
          card: 'Link a card',
          account: 'Link ABA account',
          cardTitle: 'Link a card for auto-renew',
          accountTitle: 'Link your ABA account for auto-renew',
          qrExpired: 'ABA’s QR ran out after 10 minutes.',
          newQr: 'Show a new QR',
          scan: 'Scan with ABA Mobile and approve. This window updates by itself.',
          qrLabel: 'ABA’s QR to link your ABA account',
          openApp: 'Open ABA Mobile',
          saveCard: 'Save card',
          fakeAccount:
               'Test mode (ABA_FAKE=1) — a pretend QR: the ABA app can’t scan it and ABA is never called. Simulate ABA Mobile’s answer below.',
          simulateApprove: 'Simulate approve (test)',
          simulateDecline: 'Simulate decline (test)',
          declined: 'ABA didn’t save it. Try again, or another card.',
          success: 'Auto-renew is on',
          successNote: '{plan} now renews by itself: {amount} a few days before each month ends.',
     },
     autoRenew: {
          title: 'Auto-renew',
          states: {
               pending: 'saving your card',
               active: 'on',
               failed: 'stopped',
               notSaved: 'not saved',
          },
          on: '{card} is charged {amount} for {plan} a few days before each month ends — next before {date}.',
          pending: 'Waiting for ABA to confirm your saved card. This takes a moment after paying.',
          pendingLink:
               'Waiting for ABA to save your card or ABA account. This page updates by itself.',
          failed: 'Stopped: {card} was declined ({error}). Pay the open invoice to keep your plan, then turn auto-renew on again.',
          /** Stopped because the card had expired when the renewal was due */
          failedExpired:
               'Stopped: {card} had expired, so it wasn’t charged. Pay the open invoice to keep your plan, then link your new card.',
          /** ABA never answered the link in time (refused on its page, or the page was left) */
          notSaved:
               'ABA didn’t save your card or ABA account, so auto-renew isn’t on. Try again below, or pay each month by KHQR. If it keeps happening, contact tok-scan.',
          savedCard: 'Your saved card',
          noReason: 'no reason given',
          retrying:
               'Declined on {date} ({error}). We’ll try {card} again on {next} — or pay the invoice now.',
          turnOff: 'Turn off',
          offTitle: 'Turn off auto-renew?',
          offBody: 'Your card is removed from ABA. Your plan stays until its end; then you pay each month yourself.',
          dismiss: 'OK, put away',
          dismissTitle: 'Put this notice away?',
          dismissBody:
               'Auto-renew is already stopped. You can turn it on again when you pay by card.',
          notSavedDismissBody:
               'Auto-renew isn’t on. You can try saving your card again, or pay each month by KHQR.',
          stopLink: 'Stop linking',
          stopLinkTitle: 'Stop linking?',
          stopLinkBody:
               'Nothing has been saved, so auto-renew stays off. You can link a card or ABA account again at any time.',
          linkStopped: 'Linking stopped. Auto-renew is off.',
          keep: 'Keep it',
          stopped: 'Auto-renew is off.',
          expiring:
               '{card} expires on {date}. To keep auto-renew, turn it off and link your new card before then.',
          /** The saved card's date has passed (auto-renew still on) */
          expired: '{card} expired on {date}, so auto-renew can’t charge it. Turn auto-renew off and link your new card, or pay yourself.',
          cantFollow:
               '{card} is saved for {plan} at {amount} a month, so it can’t pay {next}. Turn auto-renew off and link the card again, or pay {next} yourself when it starts.',
          yearlyNext:
               'Auto-renew pays monthly plans only. Pay {next} (yearly) yourself when it starts.',
     },
     history: {
          title: 'Billing history',
          caption: 'Your tok-scan invoices, newest first',
          empty: 'No invoices yet.',
          columns: { number: 'Invoice', period: 'Period', amount: 'Amount', status: 'Status' },
          status: { unpaid: 'Unpaid', paid: 'Paid', void: 'Cancelled' } satisfies Record<
               PlanInvoiceStatus,
               string
          >,
          via: { aba: 'ABA', manual: 'Transfer' } satisfies Record<PlanPaidVia, string>,
          covers: '{plan} · {start} – {end}',
          receipt: 'Receipt',
          receiptOf: 'Receipt for {number}',
     },
     kinds: {
          new: 'New plan',
          renewal: 'Renewal',
          upgrade: 'Upgrade',
          scheduled: 'From next period',
     } satisfies Record<PlanInvoiceKind, string>,
     /** tok-scan's console: a restaurant's plan, marking a bank transfer paid */
     /** A paid invoice's receipt (/plan-receipt/{number}): print, or save as PDF */
     receipt: {
          metaTitle: 'Receipt {number}',
          title: 'Receipt',
          back: 'Plan & billing',
          print: 'Print',
          download: 'Download PDF',
          preparing: 'Preparing PDF…',
          pdfFailed: 'Couldn’t make the PDF. Use Print, then “Save as PDF”, instead.',
          share: 'Share',
          shareText: 'tok-scan receipt {number} · {restaurant}',
          copied: 'Link copied. Anyone with this link can see this receipt.',
          copyFailed: 'Couldn’t copy the link. Copy it from the address bar instead.',
          shareHint:
               'Share gives a private link: anyone who has it can see this receipt, without logging in.',
          sharedView: 'Shared receipt',
          notFound: 'This receipt doesn’t exist, or its invoice isn’t paid yet.',
          number: 'Receipt no.',
          paidOn: 'Paid on',
          billedTo: 'Billed to',
          from: 'From',
          subscription: 'Subscription',
          planName: '{plan} plan',
          type: 'Type',
          billing: 'Billing',
          cycle: {
               month: 'Monthly · {price} a month',
               year: 'Yearly · {price} a year',
          } satisfies Record<PlanPeriod, string>,
          servicePeriod: 'Service period',
          includes: 'Includes',
          charges: 'Charges',
          line: '{plan} plan — {period} subscription',
          periodNoun: { month: 'monthly', year: 'yearly' } satisfies Record<PlanPeriod, string>,
          periods: { month: 'Monthly', year: 'Yearly' } satisfies Record<PlanPeriod, string>,
          listPrice: 'Plan price',
          credit: 'Credit for days already paid',
          total: 'Total paid',
          paidBy: 'Paid by',
          via: { aba: 'ABA PayWay', manual: 'Bank transfer' } satisfies Record<PlanPaidVia, string>,
          reference: 'Reference',
          thanks: 'Thank you for using tok-scan.',
          paid: 'Paid',
          paidLine: 'Paid · {via}',
          verify: 'Scan to verify this receipt',
          verifyNote: 'Opens this receipt on tok-scan, as issued.',
          seller: 'tok-scan · tok-scan.store',
     },
     /** Emails to the owner while auto-renew is on (the daily job, each once) */
     emails: {
          button: 'Open Plan & billing',
          payButton: 'Pay now',
          /** Auto-renew declined: tried again on {date} */
          declined: {
               subject: 'Auto-renew couldn’t charge your card for {restaurant}',
               preheader: 'We’ll try {card} again on {date}.',
               title: 'Your card was declined',
               body: 'We couldn’t charge {card} {amount} for your {plan} plan ({error}). We’ll try again on {date}. To keep {restaurant} running without a break, pay now in Plan & billing, or check the card with your bank.',
          },
          /** Auto-renew declined the last time: stopped */
          stopped: {
               subject: 'Auto-renew stopped for {restaurant}: pay {amount} to keep it open',
               preheader: '{card} was declined {count} times.',
               title: 'Auto-renew stopped',
               body: 'We tried {card} {count} times and it was declined each time ({error}), so auto-renew is now off. Pay {amount} for your {plan} plan in Plan & billing to keep {restaurant} open: a restaurant is locked 2 days after its plan ends.',
          },
          footer: 'You get this email because auto-renew is on for {restaurant}. You can turn it off any time in Plan & billing.',
          upcoming: {
               subject: 'Your tok-scan plan renews on {date}',
               preheader: '{amount} for {plan}, charged automatically.',
               title: 'Your plan renews soon',
               body: '{card} will be charged {amount} for {plan} a few days before {date}. You don’t need to do anything: this is only a reminder.',
          },
          expiring: {
               subject: 'Your card for tok-scan expires on {date}',
               preheader: 'Link your new card to keep auto-renew.',
               title: 'Your saved card expires soon',
               body: '{card}, saved for auto-renew, expires on {date}. To keep renewing automatically, turn auto-renew off in Plan & billing and link your new card.',
          },
          /** The last "card expires" email, 3 days before (the same card still saved) */
          expiringFinal: {
               subject: 'Last reminder: your card for tok-scan expires on {date}',
               preheader: 'Link your new card now, or the next renewal can’t be charged.',
               title: 'Your saved card expires in a few days',
               body: '{card}, saved for auto-renew, expires on {date} and is still the card on file. Turn auto-renew off in Plan & billing and link your new card before then, or the next renewal will be declined.',
          },
          /** "Card expired" (auto-renew still on): sent once, alone */
          expired: {
               subject: 'Your card for tok-scan has expired',
               preheader: 'Auto-renew can’t charge it. Link your new card or pay yourself.',
               title: 'Your saved card has expired',
               body: '{card}, saved for auto-renew, expired on {date}, so it can’t renew {plan}. Turn auto-renew off in Plan & billing and link your new card, or pay yourself before {until} so nothing stops.',
               bodyNow: '{card}, saved for auto-renew, expired on {date}, so it can’t renew {plan}. Turn auto-renew off in Plan & billing and link your new card, or pay yourself so nothing stops.',
          },
          /** The renewal was due but the card had expired: not charged, pay it yourself (once) */
          expiredStop: {
               subject: 'Your card expired: pay {amount} for tok-scan yourself',
               preheader: 'Auto-renew didn’t charge {card} and is now off.',
               title: 'Pay your plan yourself this time',
               body: '{card}, saved for auto-renew, expired on {date}, so we didn’t charge it and auto-renew is now off. Pay {amount} for your {plan} plan in Plan & billing before {until} to keep {restaurant} open: a restaurant is locked 2 days after its plan ends. You can link your new card there too.',
               bodyNow: '{card}, saved for auto-renew, expired on {date}, so we didn’t charge it and auto-renew is now off. Pay {amount} for your {plan} plan in Plan & billing to keep {restaurant} open: a restaurant is locked 2 days after its plan ends. You can link your new card there too.',
          },
          /** A booked change auto-renew can't pay (a card saved for another price, or yearly) */
          cantPay: {
               subject: 'Auto-renew can’t pay your next tok-scan plan',
               preheader: 'Pay {next} yourself before {date}.',
               title: 'Your next plan needs paying',
               body: '{next} ({period}) starts on {date}, but your saved card can’t pay it automatically. Pay it in Plan & billing before {date} so nothing stops — or, for a monthly plan, turn auto-renew off and link your card again.',
          },
     },
     /** The daily plan job's email to tok-scan staff when something needs a look */
     staffAlert: {
          subject: 'tok-scan: plan billing needs a look ({count})',
          preheader: 'From the daily plan job.',
          title: 'Plan billing needs a look',
          intro: 'The daily plan job on {date} found:',
          button: 'Open the console',
          footer: 'Sent to tok-scan staff by the daily plan job.',
          unknown: 'Restaurant #{id}',
          problems: {
               held: '{restaurant}: a renewal is held. The earlier ABA payment isn’t closed yet, so it wasn’t charged again. Check it in ABA’s portal.',
               stopped: '{restaurant}: auto-renew stopped after 4 declined charges. The owner pays the open invoice.',
               error: '{restaurant}: the auto-renew charge failed with an error ({message}).',
               abaOff: 'ABA is switched off in the console: {count} auto-renew charges waited.',
               emailFailed: '{restaurant}: the reminder email couldn’t be sent ({message}).',
               jobFailed: 'The daily plan job failed: {message}',
          } satisfies Record<StaffProblemKind, string>,
     },
     console: {
          title: 'Plan & billing',
          paidUntil: '{plan} · {period} · paid until {date}',
          manual: '{plan}, set by tok-scan',
          noInvoice: 'No invoice waiting for payment.',
          waiting: 'Waiting for payment',
          reference: 'Bank reference',
          referenceHint: 'From the transfer, so it can be found later (optional).',
          markPaid: 'Mark paid…',
          markTitle: 'Mark {number} paid?',
          markBody:
               'Only once the {amount} transfer is in tok-scan’s bank account. The plan changes at once.',
          confirmMark: 'Yes, mark paid',
          marked: 'Marked paid — the plan is updated.',
          paidByAba: 'It was already paid with ABA — recorded.',
          cancel: 'Cancel invoice…',
          cancelTitle: 'Cancel invoice {number}?',
          cancelBody: 'Nothing is charged. The restaurant can choose a plan again at any time.',
          confirmCancel: 'Yes, cancel',
          cancelled: 'Invoice cancelled.',
          keep: 'Keep it',
          lastPaid: 'Last paid: {number} · {amount} · {date} ({via})',
     },
     /** The dashboard's notice: shown only when the plan needs the owner (with the details) */
     notice: {
          declined:
               'Auto-renew couldn’t charge {card} ({error}). We’ll try again on {date} — or pay {amount} now.',
          invoice: 'Invoice {number} for {plan} · {period} is waiting for payment: {amount}.',
          trialSoon:
               'Your free trial ends on {date}: {days} left. Choose a plan to keep using tok-scan.',
          trialEnded: 'Your free trial ended on {date}. Choose a plan to keep using tok-scan.',
          renewSoon:
               'Your {plan} plan ({period}, {price}) ends on {date}: {days} left. Renew so nothing stops.',
          overdue: 'Your {plan} plan ({period}) ended on {date}. Pay to continue.',
          pay: 'Pay {amount}',
          overLimits:
               'You use more than your {plan} plan allows. {detail} Nothing new can be added until you remove the extra ones or upgrade.',
          upgrade: 'See plans',
     },
     /** Console → Payment gateways: tok-scan's OWN account, where restaurants pay their plan */
     gateway: {
          title: 'tok-scan’s ABA PayWay account',
          note: 'Restaurants pay their tok-scan plan into this account online — ABA KHQR, ABA PAY or a card (a card or ABA account can renew the plan automatically each month). It is tok-scan’s own account — not a restaurant’s (theirs take their guests’ bills).',
          fake: 'Fake bank on (ABA_FAKE=1): Test connection and payments are answered by a fake ABA — no real money. Never on in production.',
          merchantId: 'Merchant ID',
          merchantIdHint: 'From ABA PayWay (letters, digits, - and _).',
          apiKey: 'API key',
          apiKeyHint: 'From ABA PayWay. Saved encrypted; never shown again.',
          apiKeyKeep: 'A key is saved. Leave empty to keep it, or type a new one.',
          show: 'Show',
          hide: 'Hide',
          sandbox: 'Sandbox (test account)',
          sandboxHint: 'On: ABA’s test system, no real money. Off: live payments.',
          bankTransfer: 'Bank transfer details',
          bankTransferHint:
               'Shown to owners under “Or pay by bank transfer”: bank, account number, account name. Empty: they are told to contact the team.',
          save: 'Save',
          saving: 'Saving…',
          connection: 'Connection',
          connectionNote:
               'Test the saved keys with ABA, then switch online payment on. Changing the keys switches it off until a new test.',
          test: 'Test connection',
          testing: 'Testing…',
          testOk: 'ABA accepted the keys',
          testFailed: 'ABA refused the keys',
          active: 'Restaurants can pay their plan online',
          activeOnHint:
               'On: owners can pay on Plan & billing with the ways switched on in Payment methods (ABA KHQR, ABA PAY, card), and save a card or ABA account to renew monthly plans automatically. Bank transfer is always offered too.',
          activeOffHint:
               'Off: owners can only pay by bank transfer, and saved cards are not charged. Needs a successful test to switch on.',
          activeOn: 'Online payment is on.',
          activeOff: 'Online payment is off.',
          setupTitle: 'Give ABA',
          setupNote:
               'ABA only answers sites it knows: send them this domain and callback address for tok-scan’s merchant account.',
          domain: 'Domain',
          callback: 'Callback URL',
          copy: 'Copy',
          copied: 'Copied',
          lockNew: 'Lock',
          saveAndLock: 'Save and lock',
          stateNew: 'Not set up yet',
          stateLocked: 'Locked',
          stateUnlocked: 'Unlocked · changing keys',
          lockAfterSave: 'After you save, the keys are locked so nobody changes them by mistake.',
          keySaved: 'Saved · encrypted',
          keyMissing: 'Missing — type it again',
          lockedNote:
               'Locked so they can’t be changed by mistake. Every restaurant’s plan payment goes to this merchant account.',
          change: 'Unlock to change',
          changeWarning:
               'Check every character. A wrong merchant ID or key stops restaurants from paying online. Saving new keys turns online payment off until you test the connection again.',
          cancel: 'Cancel and lock',
          methodsTitle: 'Payment methods',
          methodsNote:
               'Choose how restaurants can pay their plan. Switch off any way ABA hasn’t enabled on tok-scan’s merchant account yet — owners then never see it.',
          methodsInactive:
               'Online payment is off, so owners only see bank transfer. These choices apply once it’s on.',
          methods: {
               khqr: {
                    label: 'ABA KHQR',
                    hint: 'Scan with ABA Mobile or any Bakong bank app.',
               },
               abaPay: {
                    label: 'ABA PAY',
                    hint: 'Pay in the ABA Mobile app (it opens on a phone).',
               },
               cards: {
                    label: 'Credit / debit card',
                    hint: 'Visa, Mastercard, UnionPay, JCB — on ABA’s own card page.',
               },
               autoRenew: {
                    label: 'Auto-renew (saved card / ABA account)',
                    hint: '“Renew automatically” when paying, and Link a card / Link ABA account. Needs Credentials on File enabled by ABA. Off: cards already saved keep renewing.',
               },
               transfer: {
                    label: 'Bank transfer',
                    hint: 'Always offered, with the bank transfer details above.',
               },
          },
          autoRenewNeeds: 'Needs Credit / debit card or ABA PAY switched on.',
          always: 'Always on',
          methodOn: '{method}: on for restaurants.',
          methodOff: '{method}: off for restaurants.',
     },
     errors: {
          required: 'This is required.',
          tooLong: 'This is too long.',
          generic: 'Something went wrong. Please try again.',
          forbidden: 'Only the owner can change the plan.',
          staffOnly:
               'Only tok-scan staff can change this. This browser is now signed in as a restaurant owner — sign in to the console again (or use another browser window for the console).',
          planInvalid: 'Choose Starter, Growth or Premium — for Chain, talk to sales.',
          overLimit: 'This plan is too small for what you use now.',
          booked: 'This plan is already paid for your next period.',
          prepaidMore:
               'You’ve already paid more than this plan costs for your next period. Choose a plan of at least that price, or contact tok-scan.',
          abaOff: 'Paying online isn’t available yet: pay by bank transfer.',
          methodOff:
               'This way to pay isn’t available right now. Choose another one, or pay by bank transfer.',
          abaFailed: 'ABA didn’t answer. Please try again in a moment.',
          notUnpaid: 'This invoice is no longer waiting for payment.',
          autoRenewMonthly: 'Auto-renew works with a monthly plan at its full price only.',
          autoRenewOn: 'Auto-renew is already on. Turn it off first to save another card.',
          merchantInvalid: 'Letters, digits, - and _ only.',
          apiKeyRequired: 'Enter the API key from ABA PayWay.',
          testFirst: 'Run Test connection successfully first.',
     } satisfies Record<SubscriptionsErrorCode, string>,
}

export type SubscriptionsContent = typeof subscriptions
