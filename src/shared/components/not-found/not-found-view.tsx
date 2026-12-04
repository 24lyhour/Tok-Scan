import { Compass } from 'lucide-react'
import Link from 'next/link'

import { getTranslations } from '@/i18n/server'
import { Logo } from '@/shared/components/brand/logo'
import { APP_ROUTES } from '@/shared/config/app-routes'

/**
 * tok-scan's "Page not found" (any address that doesn't exist, or a page that calls notFound()):
 * the logo, a short explanation in the visitor's language, then Home and the dashboard (which sends
 * anyone signed out to the login page). Used by app/global-not-found.tsx and (frontend)/not-found.tsx.
 */
export async function NotFoundView() {
     const { m } = await getTranslations('common')
     const copy = m.notFound
     return (
          <main className="flex min-h-dvh flex-col bg-paper">
               <header className="px-6 py-5">
                    <Link href="/" aria-label={m.home} className="inline-block">
                         <Logo size="sm" tagline={false} />
                    </Link>
               </header>
               <section
                    aria-labelledby="not-found-title"
                    className="flex flex-1 flex-col items-center justify-center gap-5 px-6 pb-20 text-center"
               >
                    <span className="flex size-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
                         <Compass aria-hidden className="size-8" />
                    </span>
                    <p className="tabular text-sm font-semibold tracking-widest text-saffron-600">
                         404
                    </p>
                    <h1 id="not-found-title" className="text-3xl font-bold text-ink">
                         {copy.title}
                    </h1>
                    <p className="max-w-md text-ink-2">{copy.body}</p>
                    <div className="flex flex-wrap justify-center gap-3 pt-2">
                         <Link
                              href={APP_ROUTES.dashboard}
                              className="inline-flex h-12 items-center rounded-xl bg-brand-700 px-6 font-semibold text-white hover:bg-brand-800"
                         >
                              {copy.dashboard}
                         </Link>
                         <Link
                              href="/"
                              className="inline-flex h-12 items-center rounded-xl border border-line bg-white px-6 font-semibold text-ink hover:bg-paper"
                         >
                              {copy.home}
                         </Link>
                    </div>
               </section>
          </main>
     )
}
