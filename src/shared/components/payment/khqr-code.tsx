import { cn } from '@/shared/lib/utils'

/**
 * The KHQR code itself, in KHQR's frame: the red KHQR header, who is paid, the amount, the code
 * (an SVG drawn on the server). Presentational; `size` lg for a customer-facing screen.
 */
export function KhqrCode({
     payee,
     amount,
     qrSvg,
     label,
     size = 'md',
}: {
     /** Who is paid ("MAHOB KITCHEN") */
     payee: string
     amount: string
     qrSvg: string
     /** What a screen reader says for the code */
     label: string
     size?: 'md' | 'lg'
}) {
     const lg = size === 'lg'
     return (
          <div
               className={cn(
                    'mx-auto w-full overflow-hidden rounded-2xl border border-line bg-white shadow-card',
                    lg ? 'max-w-[26rem]' : 'max-w-64',
               )}
          >
               <p
                    className={cn(
                         'bg-khqr text-center font-bold tracking-widest text-white',
                         lg ? 'py-3 text-xl' : 'py-2 text-sm',
                    )}
               >
                    KHQR
               </p>
               <div className={lg ? 'px-8 pt-5 pb-8' : 'px-5 pt-3 pb-5'}>
                    <p
                         className={cn(
                              'truncate font-semibold text-ink-2 uppercase',
                              lg ? 'text-base' : 'text-xs',
                         )}
                    >
                         {payee}
                    </p>
                    <p className={cn('tabular font-bold text-ink', lg ? 'text-4xl' : 'text-xl')}>
                         {amount}
                    </p>
                    <div
                         role="img"
                         aria-label={label}
                         className={cn(
                              'border-t border-dashed border-line [&_svg]:h-auto [&_svg]:w-full',
                              lg ? 'mt-5 pt-5' : 'mt-3 pt-3',
                         )}
                         dangerouslySetInnerHTML={{ __html: qrSvg }}
                    />
               </div>
          </div>
     )
}
