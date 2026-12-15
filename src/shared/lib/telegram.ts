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

/** The alerts a restaurant can get, each switched on or off and sent to its group */
export const TELEGRAM_ALERTS = ['payments', 'refunds', 'daily', 'shifts'] as const
export type TelegramAlert = (typeof TELEGRAM_ALERTS)[number]

/** Where alerts go, as saved on the organization (`organizations.telegram`) */
export type TelegramRoutes = { chatId?: string | null; topicId?: number | null } & {
     [A in TelegramAlert as `${A}ChatId`]?: string | null
} & { [A in TelegramAlert as `${A}TopicId`]?: number | null }

/**
 * Where one alert goes (decided 2026-12-15): its own group when it has one (with its own topic),
 * else the main group — in its own topic when one is set for it, else the main group's topic.
 * null: no group at all.
 */
export function alertTarget(
     t: TelegramRoutes | null | undefined,
     alert: TelegramAlert,
): { chatId: string; topicId: number | null } | null {
     const own = t?.[`${alert}ChatId`]?.trim()
     const ownTopic = t?.[`${alert}TopicId`] ?? null
     if (own) return { chatId: own, topicId: ownTopic }
     const main = t?.chatId?.trim()
     return main ? { chatId: main, topicId: ownTopic ?? t?.topicId ?? null } : null
}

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

/** A file's caption: at most this many characters, once the HTML tags are taken out */
export const TELEGRAM_CAPTION_MAX = 1024

/** Does this HTML fit as a file's caption? (Telegram counts the text, not the tags) */
export const fitsCaption = (html: string) =>
     html.replace(/<[^>]+>/g, '').replace(/&(amp|lt|gt);/g, '_').length <= TELEGRAM_CAPTION_MAX

/** One Bot API call. Never throws: Telegram's own error comes back */
async function callTelegram(
     method: 'sendMessage' | 'sendDocument',
     body: Record<string, unknown> | FormData,
): Promise<TelegramResult> {
     const bot = telegramBot()
     if (!bot) return { ok: false, error: 'noBot', status: null, message: 'No Telegram bot' }
     try {
          const json = !(body instanceof FormData)
          const response = await fetch(`https://api.telegram.org/bot${bot.token}/${method}`, {
               method: 'POST',
               ...(json ? { headers: { 'content-type': 'application/json' } } : {}),
               body: json ? JSON.stringify(body) : body,
               signal: AbortSignal.timeout(TIMEOUT_MS),
          })
          const answer = (await response.json().catch(() => null)) as {
               ok?: boolean
               description?: string
          } | null
          if (response.ok && answer?.ok) return { ok: true }
          return {
               ok: false,
               error: 'telegram',
               status: response.status,
               message: (answer?.description ?? response.statusText).slice(0, 200),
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

/**
 * Sends one message to a chat (and topic). Never throws: Telegram's own error comes back (a wrong
 * chat ID, the bot not in the group, a topic that doesn't exist), for the Test button to show.
 */
export function sendTelegram(input: {
     chatId: string
     topicId?: number | null
     html: string
}): Promise<TelegramResult> {
     return callTelegram('sendMessage', {
          chat_id: input.chatId.trim(),
          ...(input.topicId ? { message_thread_id: input.topicId } : {}),
          text: input.html,
          parse_mode: 'HTML',
          link_preview_options: { is_disabled: true },
     })
}

/**
 * Sends one file (e.g. the Sales summary .xlsx) with an HTML caption (fitsCaption). Never throws.
 */
export function sendTelegramFile(input: {
     chatId: string
     topicId?: number | null
     file: Uint8Array
     fileName: string
     mimeType: string
     captionHtml: string
}): Promise<TelegramResult> {
     const form = new FormData()
     form.set('chat_id', input.chatId.trim())
     if (input.topicId) form.set('message_thread_id', String(input.topicId))
     form.set(
          'document',
          new Blob([new Uint8Array(input.file)], { type: input.mimeType }),
          input.fileName,
     )
     form.set('caption', input.captionHtml)
     form.set('parse_mode', 'HTML')
     return callTelegram('sendDocument', form)
}
