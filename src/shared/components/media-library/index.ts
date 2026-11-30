/**
 * Media library — pick a photo the restaurant already uploaded, or upload a new one (drag & drop).
 *
 *   <MediaLibraryProvider source={{ list, upload }}>   ← the media module's <MediaLibrary> does this
 *        <ImageInput libraryName="photoId" … />       ← shows a "Library" button inside a provider
 *   </MediaLibraryProvider>
 *
 * Or on its own: <MediaLibraryModal isOpen onOpenChange onSelect={(photo) => …} />
 */
export {
     type MediaItem,
     type MediaLibrarySource,
     MediaLibraryProvider,
     type MediaPage,
     type MediaUploadError,
     type MediaUploadResult,
     useMediaLibrary,
} from './context'
export { MediaLibraryModal } from './media-library-modal'
