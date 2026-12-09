import Image from 'next/image'

import type { Locale } from '@/shared/i18n/locales'

import type { GuideId } from './data'

/**
 * Each guide's picture: a REAL screenshot of tok-scan (in a demo restaurant), in the page's
 * language — public/guides/<guide>.<lang>.webp, taken by `yarn screens:guides`
 * (tests/screens/guides.screens.ts). Run it again when those screens change.
 */
const SHOTS: Record<GuideId, { device: 'laptop' | 'phone'; width: number; height: number }> = {
     digitalMenu: { device: 'phone', width: 780, height: 1688 },
     restaurantPos: { device: 'laptop', width: 1600, height: 1224 },
     cashDrawer: { device: 'laptop', width: 1600, height: 1224 },
     kitchenDisplay: { device: 'laptop', width: 1800, height: 1125 },
     staffShifts: { device: 'laptop', width: 1600, height: 1224 },
     khqrPayments: { device: 'phone', width: 780, height: 1688 },
     salesReports: { device: 'laptop', width: 1600, height: 1224 },
     multiOutlet: { device: 'laptop', width: 1600, height: 1500 },
     splitPayments: { device: 'laptop', width: 1600, height: 1224 },
}

/** The picture beside a guide's title: what that part of tok-scan really looks like */
export function GuideScreenshot({ id, locale, alt }: { id: GuideId; locale: Locale; alt: string }) {
     const shot = SHOTS[id]
     const image = (
          <Image
               src={`/guides/${id}.${locale}.webp`}
               alt={alt}
               width={shot.width}
               height={shot.height}
               // Above the fold: load it at once (it is the page's largest picture)
               priority
               sizes={shot.device === 'phone' ? '280px' : '(min-width: 1024px) 560px, 100vw'}
               className="block h-auto w-full"
          />
     )
     if (shot.device === 'phone')
          return (
               <div className="mx-auto w-full max-w-[280px] rounded-[2.4rem] bg-ink p-2 shadow-device ring-1 ring-white/10">
                    <div className="overflow-hidden rounded-[1.9rem] bg-white">{image}</div>
               </div>
          )
     return (
          <div className="mx-auto w-full max-w-[560px] overflow-hidden rounded-2xl bg-white shadow-device ring-1 ring-white/10">
               <div
                    aria-hidden
                    className="flex items-center gap-1.5 border-b border-line bg-paper px-3 py-2"
               >
                    <span className="size-2.5 rounded-full bg-line" />
                    <span className="size-2.5 rounded-full bg-line" />
                    <span className="size-2.5 rounded-full bg-line" />
               </div>
               {image}
          </div>
     )
}
