import type { CommonMessages } from '@/i18n/en/common'
import { getNamespace } from '@/i18n/messages'
import { COLORS } from '@/shared/config/colors'
import {
     defaultLocale,
     getLocaleConfig,
     LOCALE_COOKIE,
     localeCodes,
     type Locale,
} from '@/shared/i18n/locales'

import { OFFLINE_PATH } from './service-worker'

export type OfflineCopy = CommonMessages['offline']

/**
 * The offline page: what public/sw.js shows instead of a page when there is no internet.
 *
 * One self-contained HTML file (no Next.js, no CSS or JS files, no web fonts): it is saved once
 * by the service worker and must work with no network at all. All three languages are inside;
 * a small script picks the language the way the app does (src/shared/i18n/get-locale.ts): the
 * address's (/km, /zh), else the language cookie, else English. It opens the page again by
 * itself when the internet is back.
 */
export function offlinePageHtml(copy: Record<Locale, OfflineCopy>): string {
     const text = copy[defaultLocale]
     // JSON inside <script>: escape "<" so no text can close the tag
     const json = JSON.stringify({
          copy,
          htmlLang: htmlLangs(copy),
          cookie: LOCALE_COOKIE,
          fallback: defaultLocale,
          offlinePath: OFFLINE_PATH,
     }).replace(/</g, '\\u003c')
     return `<!doctype html>
<html lang="${getLocaleConfig(defaultLocale).htmlLang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="theme-color" content="${COLORS['brand-900']}">
<title>${escapeHtml(text.title)} · tok-scan</title>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<style>
*{box-sizing:border-box}
html,body{margin:0;height:100%}
body{display:flex;align-items:center;justify-content:center;padding:24px;background:${COLORS.paper};color:${COLORS.ink};
font-family:system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans Khmer","Khmer UI","Khmer Sangam MN","PingFang SC","Microsoft YaHei",sans-serif;line-height:1.6}
main{max-width:420px;text-align:center}
img{width:64px;height:64px}
h1{margin:20px 0 8px;font-size:24px;line-height:1.3}
p{margin:0 0 24px;color:${COLORS['ink-2']}}
button{font:inherit;font-weight:600;padding:12px 24px;border:0;border-radius:12px;background:${COLORS['brand-700']};color:${COLORS.paper};cursor:pointer}
button:hover{background:${COLORS['brand-900']}}
button:focus-visible{outline:3px solid ${COLORS['brand-300']};outline-offset:2px}
</style>
</head>
<body>
<main>
<img src="/favicon.svg" alt="tok-scan">
<h1 data-text="title">${escapeHtml(text.title)}</h1>
<p data-text="body">${escapeHtml(text.body)}</p>
<button type="button" data-text="retry">${escapeHtml(text.retry)}</button>
</main>
<script>
(function () {
var data = ${json};
var fromUrl = location.pathname.split('/')[1];
var saved = (document.cookie.match(new RegExp('(?:^|; )' + data.cookie + '=([^;]*)')) || [])[1];
var has = function (code) { return Object.prototype.hasOwnProperty.call(data.copy, code); };
var locale = has(fromUrl) ? fromUrl : has(saved) ? saved : data.fallback;
var text = data.copy[locale];
document.documentElement.lang = data.htmlLang[locale];
document.title = text.title + ' · tok-scan';
document.querySelectorAll('[data-text]').forEach(function (el) { el.textContent = text[el.getAttribute('data-text')]; });
// Opened at the offline page's own address: back to the home page. Anywhere else: the same address again.
var direct = location.pathname === data.offlinePath;
function reopen() { if (direct) location.href = '/'; else location.reload(); }
document.querySelector('button').addEventListener('click', reopen);
window.addEventListener('online', reopen);
// Some devices never fire "online": ask the server every 10 seconds
setInterval(function () {
fetch('/manifest.webmanifest', { cache: 'no-store' }).then(function (r) { if (r.ok) reopen(); }, function () {});
}, 10000);
})();
</script>
</body>
</html>
`
}

/** The offline page's response (src/app/offline/route.ts): every language's copy inside */
export function offlinePageResponse(): Response {
     const copy = Object.fromEntries(
          localeCodes.map((locale) => [locale, getNamespace(locale, 'common').offline]),
     ) as Record<Locale, OfflineCopy>
     return new Response(offlinePageHtml(copy), {
          headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex' },
     })
}

function htmlLangs(copy: Record<Locale, OfflineCopy>): Record<Locale, string> {
     return Object.fromEntries(
          (Object.keys(copy) as Locale[]).map((locale) => [
               locale,
               getLocaleConfig(locale).htmlLang,
          ]),
     ) as Record<Locale, string>
}

function escapeHtml(value: string): string {
     return value
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;')
}
