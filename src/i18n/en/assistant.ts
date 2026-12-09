/** English — the source of truth: every other language must have exactly the same keys. */
import type { TopicId } from '@/modules/agents'

export const assistant = {
     launcher: {
          open: 'Chat with TOKSCAN',
          close: 'Close chat',
     },
     greeting: {
          visitor: { hello: 'Hello valued customer', question: 'How can tok-scan help you?' },
          owner: { hello: 'Hi {name}', question: 'Need help getting set up?' },
          dismiss: 'Dismiss message',
     },
     panel: {
          title: 'TOKSCAN',
          subtitle: 'AI assistant · Preview',
          online: 'Online',
          expand: 'Full screen',
          collapse: 'Exit full screen',
          welcome: {
               visitor: 'Hi! I’m TOKSCAN, the tok-scan assistant. Ask me about QR ordering, KHQR payments, pricing or getting started.',
               owner: 'Hi! I’m TOKSCAN. I can help you finish setting up: your menu, payments, staff and table QR codes.',
          },
          suggestionsLabel: 'Suggested questions',
          placeholder: 'Ask TOKSCAN…',
          send: 'Send',
          typing: 'TOKSCAN is typing…',
          disclaimer:
               'Preview — TOKSCAN gives short, ready-made answers for now. Full AI is coming soon.',
     },
     /** Suggested questions (chips) */
     topics: {
          how: 'How does QR ordering work?',
          khqr: 'Can guests pay with KHQR?',
          pricing: 'How much does it cost?',
          trial: 'Start a free trial',
          menu: 'How do I add my menu?',
          payments: 'How do I connect KHQR?',
          staff: 'How do I invite staff?',
          qr: 'When can I print QR codes?',
     } satisfies Record<TopicId, string>,
     /** Ready-made answers — `{price}` is filled in from the plan data */
     answers: {
          how: 'Guests scan the QR code on their table, see your menu in English, Khmer or Chinese, and order from their phone. The kitchen sees the order instantly, and the bill is paid by KHQR or at the counter.',
          khqr: 'Yes. Connect your own ABA PayWay account and guests pay their bill from their phone with ABA Mobile or any KHQR bank app, straight into your account. At the counter, staff show the KHQR on the POS, or take card or cash (dollars or riel), with split payments too.',
          pricing: 'Plans start at {price} per month, with a 14-day free trial — no card needed.',
          trial: 'Great choice! Create your account, then add your restaurant, first outlet and tables. It only takes a few minutes.',
          fallback:
               'Thanks for your question! I’m still in preview, so I can only answer a few topics for now. Try a question below, or talk to our team on Telegram.',
          menu: 'Menu Management is coming next: you’ll add dishes with photos and prices, or import them all at once from a CSV file.',
          payments:
               'Connect your ABA PayWay account in Settings → Payments: guests then pay by KHQR from their phone, and the cashier shows the same QR at the counter. Card and cash are recorded at the counter, and you choose which methods guests and the POS can use.',
          staff: 'Inviting staff is coming soon: each person gets a role per outlet — manager, cashier, kitchen or waiter.',
          qr: 'Once your menu is added, print the table QR codes from “QR Codes” in the menu — so guests never scan to an empty page.',
     } satisfies Record<TopicId | 'fallback', string>,
     actions: {
          signup: 'Start free trial',
          pricing: 'See pricing',
          contact: 'Talk to our team',
     },
}

export type AssistantContent = typeof assistant
