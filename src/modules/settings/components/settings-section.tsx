import type { ReactNode } from 'react'

/** One white card of a Settings page: title, optional note, fields. */
export function SettingsSection({
     title,
     note,
     children,
}: {
     title: string
     note?: string
     children: ReactNode
}) {
     return (
          <section className="space-y-4 rounded-2xl border border-line bg-white p-5 shadow-card sm:p-6">
               <div>
                    <h2 className="text-base font-bold text-ink">{title}</h2>
                    {note && <p className="mt-0.5 text-sm text-ink-3">{note}</p>}
               </div>
               {children}
          </section>
     )
}
