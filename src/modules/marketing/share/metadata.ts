import type { Metadata } from 'next'

/**
 * The link-preview tags (Open Graph + X card) for a page: title, description, URL. The picture
 * comes from `opengraph-image.tsx` / `twitter-image.tsx` (file convention), so it isn't set here.
 */
export function shareMetadata({
     title,
     description,
     path = '/',
}: {
     title: string
     description: string
     path?: string
}): Pick<Metadata, 'openGraph' | 'twitter'> {
     return {
          openGraph: { type: 'website', siteName: 'tok-scan', title, description, url: path },
          twitter: { card: 'summary_large_image', title, description },
     }
}
