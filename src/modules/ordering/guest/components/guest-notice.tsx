import { QrCode } from 'lucide-react'

import { Logo } from '@/shared/components/brand/logo'

/**
 * A friendly full-page message for guests (guide ST3 error style): an old QR code, or a restaurant
 * that isn't open — never a bare 404 for someone standing at a table.
 */
export function GuestNotice({
     title,
     body,
     restaurant,
     poweredBy,
}: {
     title: string
     body: string
     /** The restaurant's name, when known */
     restaurant?: string
     poweredBy: string
}) {
     return (
          <main className="flex min-h-dvh flex-col items-center justify-center bg-paper px-6 py-16 text-center">
               <div className="w-full max-w-sm rounded-3xl border border-line bg-white p-8 shadow-card">
                    <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-saffron-50 text-saffron-600">
                         <QrCode aria-hidden className="size-6" />
                    </span>
                    {restaurant && (
                         <p className="mt-5 text-sm font-semibold text-ink-2">{restaurant}</p>
                    )}
                    <h1 className="mt-2 text-xl font-bold text-balance text-ink">{title}</h1>
                    <p className="mt-3 text-sm leading-relaxed text-pretty text-ink-2">{body}</p>
               </div>
               <p className="mt-8 flex items-center gap-2 text-xs text-ink-2">
                    {poweredBy}
                    <Logo size="sm" tagline={false} />
               </p>
          </main>
     )
}
