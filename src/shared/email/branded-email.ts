/**
 * tok-scan's branded email (logo, white card, green button), shared by every email the app sends:
 * password reset, auto-renew reminders, staff alerts. Email apps ignore <style> and CSS variables,
 * so everything is inline; colours come from the one shared colour list. Every text is escaped here:
 * pass plain text, never HTML.
 */
import { COLORS } from '@/shared/config/colors'
import type { Locale } from '@/shared/i18n/locales'

export const escapeHtml = (text: string) =>
     text.replace(
          /[&<>"']/g,
          (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!,
     )

export type BrandedEmail = {
     locale: Locale
     /** The site the logo and links come from ("https://tok-scan.store") */
     origin: string
     /** The browser tab / inbox title */
     subject: string
     /** The grey line inbox lists show after the subject */
     preheader: string
     title: string
     /** The body, one paragraph each */
     paragraphs: string[]
     /** Lines shown as a list under the paragraphs (e.g. a staff alert's problems) */
     list?: string[]
     button?: { label: string; url: string }
     /** Small grey lines under the button */
     notes?: string[]
     /** "If the button doesn't work…" + the link written out */
     fallback?: { text: string; url: string }
     footer: string
}

/** The whole HTML document of one branded email */
export function brandedEmailHtml(email: BrandedEmail): string {
     const site = email.origin.replace(/\/$/, '')
     const logo = `${site}/icon-192.png`
     const p = (text: string) =>
          `<p style="margin:0 0 12px;font-size:15px;line-height:1.6">${escapeHtml(text)}</p>`
     const note = (text: string) =>
          `<p style="margin:8px 0 0;font-size:13px;line-height:1.6;color:${COLORS['ink-2']}">${escapeHtml(text)}</p>`
     const list = email.list?.length
          ? `<ul style="margin:0 0 16px;padding-left:20px;font-size:14px;line-height:1.6">${email.list
                 .map((item) => `<li style="margin:0 0 6px">${escapeHtml(item)}</li>`)
                 .join('')}</ul>`
          : ''
     const button = email.button
          ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:12px"><tr><td style="border-radius:12px;background:${COLORS['brand-700']}">
            <a href="${escapeHtml(email.button.url)}" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;border-radius:12px">${escapeHtml(email.button.label)}</a>
          </td></tr></table>`
          : ''
     const notes = email.notes?.length
          ? `<div style="margin-top:16px">${email.notes.map(note).join('')}</div>`
          : ''
     const fallback = email.fallback
          ? `<p style="margin:24px 0 0;padding-top:16px;border-top:1px solid ${COLORS.line};font-size:12px;line-height:1.6;color:${COLORS['ink-3']}">${escapeHtml(email.fallback.text)}<br><a href="${escapeHtml(email.fallback.url)}" style="color:${COLORS['brand-700']};word-break:break-all">${escapeHtml(email.fallback.url)}</a></p>`
          : ''

     return `<!doctype html>
<html lang="${email.locale}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(email.subject)}</title></head>
<body style="margin:0;padding:0;background:${COLORS.paper};font-family:Inter,'Kantumruy Pro',-apple-system,'Segoe UI',Roboto,Arial,sans-serif;color:${COLORS.ink};">
  <span style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(email.preheader)}</span>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLORS.paper};padding:32px 16px">
    <tr><td align="center">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px">
        <tr><td style="padding:0 4px 20px">
          <table role="presentation" cellpadding="0" cellspacing="0"><tr>
            <td><img src="${logo}" width="36" height="36" alt="" style="display:block;border-radius:8px"></td>
            <td style="padding-left:10px;font-size:18px;font-weight:700;color:${COLORS['brand-700']}">tok<span style="color:${COLORS['saffron-500']}">·</span>scan</td>
          </tr></table>
        </td></tr>
        <tr><td style="background:#ffffff;border:1px solid ${COLORS.line};border-radius:20px;padding:32px 28px">
          <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;font-weight:700;color:${COLORS.ink}">${escapeHtml(email.title)}</h1>
          ${email.paragraphs.map(p).join('\n          ')}
          ${list}
          ${button}
          ${notes}
          ${fallback}
        </td></tr>
        <tr><td style="padding:20px 4px 0;font-size:12px;line-height:1.6;color:${COLORS['ink-3']};text-align:center">${escapeHtml(email.footer)}</td></tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`
}
