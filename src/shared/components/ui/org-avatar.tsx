import { initials } from '@/shared/lib/initials'
import { cn } from '@/shared/lib/utils'

/**
 * A restaurant's avatar (guide p.24 switcher, p.27 console list): its uploaded logo, or its
 * initials on its brand colour when there is no logo.
 */
export function OrgAvatar({
     name,
     color,
     logoUrl,
     className,
}: {
     name: string
     /** Brand colour (hex); falls back to brand green */
     color?: string | null
     /** The logo from Settings → Restaurant profile */
     logoUrl?: string | null
     className?: string
}) {
     if (logoUrl) {
          return (
               <span
                    aria-hidden
                    className={cn(
                         'flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-white',
                         className,
                    )}
               >
                    {/* eslint-disable-next-line @next/next/no-img-element -- stored logo (local or blob storage) */}
                    <img src={logoUrl} alt="" className="size-full object-cover" />
               </span>
          )
     }
     return (
          <span
               aria-hidden
               className={cn(
                    'flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-700 text-xs font-bold text-white',
                    className,
               )}
               style={color ? { backgroundColor: color } : undefined}
          >
               {initials(name)}
          </span>
     )
}
