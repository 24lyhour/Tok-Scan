'use client'

import { createContext, type ReactNode, useContext } from 'react'

/** One photo in the library */
export type MediaItem = { id: number; url: string; alt: string; filename: string }
/** One page of the library (newest first) */
export type MediaPage = { items: MediaItem[]; hasMore: boolean }
/** Why an upload was refused — translated in `common.mediaLibrary.errors` */
export type MediaUploadError = 'photoType' | 'photoSize' | 'generic'
export type MediaUploadResult =
     { ok: true; item: MediaItem } | { ok: false; error: MediaUploadError }

/**
 * Where the library's photos come from. Data-free here (src/shared never imports modules): the
 * media module plugs in its server actions with <MediaLibraryProvider source={…}>.
 */
export type MediaLibrarySource = {
     list: (query: { q: string; page: number }) => Promise<MediaPage>
     upload: (data: FormData) => Promise<MediaUploadResult>
}

const MediaLibraryContext = createContext<MediaLibrarySource | null>(null)

export function MediaLibraryProvider({
     source,
     children,
}: {
     source: MediaLibrarySource
     children: ReactNode
}) {
     return <MediaLibraryContext value={source}>{children}</MediaLibraryContext>
}

/** The library, or null when the page doesn't offer one (the image field then hides "Library") */
export function useMediaLibrary(): MediaLibrarySource | null {
     return useContext(MediaLibraryContext)
}
