import { Plus } from 'lucide-react'
import Link from 'next/link'

/**
 * "+ New order" on the POS, at the right of the intro: opens the order pad with the table optional
 * — a table (free or with guests), or none (its own bill, no service charge). A table's own bill
 * also has "Add items".
 */
export function NewOrderButton({ href, label }: { href: string; label: string }) {
     return (
          <Link
               href={href}
               className="ml-auto inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
          >
               <Plus aria-hidden className="size-4" />
               {label}
          </Link>
     )
}
