import { ReceiptText } from 'lucide-react'

/** "My orders (2)" in the guest's top bar, once the table has ordered */
export function GuestOrdersLink({
     href,
     label,
     count,
}: {
     href: string
     label: string
     count: number
}) {
     return (
          <a
               href={href}
               className="mr-auto inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-white px-3 text-xs font-semibold text-ink hover:bg-paper"
          >
               <ReceiptText aria-hidden className="size-3.5" />
               {label}
               <span className="tabular rounded-full bg-saffron-500 px-1.5 text-[0.625rem] font-bold text-ink">
                    {count}
               </span>
          </a>
     )
}
