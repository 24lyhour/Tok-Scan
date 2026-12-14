/**
 * Telegram alerts (decided 2026-12-14, like Thalias): ONE tok-scan bot (`TELEGRAM_BOT_TOKEN`,
 * its @name in `TELEGRAM_BOT_USERNAME`); each restaurant adds it to its own group and saves the
 * group's chat ID (and a topic, for a group with topics) in Settings → Notifications. Messages are
 * sent with Telegram's sendMessage, HTML formatted. Server only: the token never leaves it.
 */

/** A group / channel chat ID ("-1001234567890", negative for groups) or a public "@channel" */
const CHAT_ID = /^(-?\d{5,20}|@[A-Za-z][A-Za-z0-9_]{4,31})$/

export const TELEGRAM_LIMITS = { chatId: 40, topicId: 2_147_483_647 } as const

export const isTelegramChatId = (value: string) => CHAT_ID.test(value.trim())

/** The bot, when this server has one (else alerts are off and Settings says so) */
export function telegramBot(): { token: string; username: string | null } | null {
     const token = process.env.TELEGRAM_BOT_TOKEN?.trim()
     if (!token) return null
     const username = process.env.TELEGRAM_BOT_USERNAME?.trim().replace(/^@/, '') || null
     return { token, username }
}

/** Text inside a Telegram HTML message: only &, < and > are special */
export const telegramText = (value: string) =>
     value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

export type TelegramResult =
     | { ok: true }
     | { ok: false; error: 'noBot' | 'telegram'; status: number | null; message: string }

/** Telegram answers in well under a second; longer would only hold the sender */
const TIMEOUT_MS = 10_000

/**
 * Sends one message to a chat (and topic). Never throws: Telegram's own error comes back (a wrong
 * chat ID, the bot not in the group, a topic that doesn't exist), for the Test button to show.
 */
export async function sendTelegram(input: {
     chatId: string
     topicId?: number | null
     html: string
}): Promise<TelegramResult> {
     const bot = telegramBot()
     if (!bot) return { ok: false, error: 'noBot', status: null, message: 'No Telegram bot' }
     try {
          const response = await fetch(`https://api.telegram.org/bot${bot.token}/sendMessage`, {
               method: 'POST',
               headers: { 'content-type': 'application/json' },
               body: JSON.stringify({
                    chat_id: input.chatId.trim(),
                    ...(input.topicId ? { message_thread_id: input.topicId } : {}),
                    text: input.html,
                    parse_mode: 'HTML',
                    link_preview_options: { is_disabled: true },
               }),
               signal: AbortSignal.timeout(TIMEOUT_MS),
          })
          const body = (await response.json().catch(() => null)) as {
               ok?: boolean
               description?: string
          } | null
          if (response.ok && body?.ok) return { ok: true }
          return {
               ok: false,
               error: 'telegram',
               status: response.status,
               message: (body?.description ?? response.statusText).slice(0, 200),
          }
     } catch (error) {
          return {
               ok: false,
               error: 'telegram',
               status: null,
               message:
                    error instanceof Error ? error.message.slice(0, 200) : 'Telegram unreachable',
          }
     }
}
