import { type NextRequest, NextResponse } from 'next/server'

import { LOCALE_COOKIE, LOCALE_HEADER, localeOfPath } from '@/shared/i18n/locales'

/**
 * The Khmer and Chinese URLs of the public pages (/km, /km/digital-menu-cambodia, /zh/…): the page
 * is rendered in the URL's language (the server reads LOCALE_HEADER before the cookie), and the
 * visitor's choice is remembered for the rest of the site (sign-up, login…). Search engines get
 * real Khmer and Chinese pages.
 */
export function proxy(request: NextRequest) {
     const locale = localeOfPath(request.nextUrl.pathname)
     if (!locale) return NextResponse.next()
     const requestHeaders = new Headers(request.headers)
     requestHeaders.set(LOCALE_HEADER, locale)
     const response = NextResponse.next({ request: { headers: requestHeaders } })
     response.cookies.set(LOCALE_COOKIE, locale, {
          path: '/',
          maxAge: 60 * 60 * 24 * 365,
          sameSite: 'lax',
     })
     return response
}

export const config = { matcher: ['/km/:path*', '/zh/:path*'] }
