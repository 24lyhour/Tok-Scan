'use client'

import type { ReactNode } from 'react'

import { MediaLibraryProvider } from '@/shared/components/media-library'

import { listMediaLibrary, uploadToMediaLibrary } from './actions'

/**
 * Turns on the media library for every image field inside (the "Library" button): the
 * restaurant's own photos, plus uploads. Wrap a page that has image forms.
 */
export function MediaLibrary({ children }: { children: ReactNode }) {
     return (
          <MediaLibraryProvider source={{ list: listMediaLibrary, upload: uploadToMediaLibrary }}>
               {children}
          </MediaLibraryProvider>
     )
}
