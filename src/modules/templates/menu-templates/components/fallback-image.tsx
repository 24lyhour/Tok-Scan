'use client'

import { type ReactNode, useState } from 'react'

/**
 * A photo that shows `fallback` instead when there is none or it fails to load (deleted file,
 * blob storage down). Also catches a photo that failed before the page became interactive.
 */
export function FallbackImage({
     src,
     className,
     fallback,
}: {
     src: string | null | undefined
     className?: string
     fallback: ReactNode
}) {
     const [failed, setFailed] = useState(false)
     if (!src || failed) return fallback
     return (
          // eslint-disable-next-line @next/next/no-img-element -- restaurant photos (local or blob storage)
          <img
               src={src}
               alt=""
               className={className}
               onError={() => setFailed(true)}
               ref={(img) => {
                    if (img?.complete && img.naturalWidth === 0) setFailed(true)
               }}
          />
     )
}
