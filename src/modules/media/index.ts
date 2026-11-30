/**
 * Media library (Gravity Forms / WordPress style) — the restaurant's uploaded photos, reusable by
 * every image field. Data: the `media` collection (core). UI: `src/shared/components/media-library`.
 *
 *   library/      server actions (list, upload) + <MediaLibrary> (turns on "Library" in ImageInput)
 *   validation/   error codes + Zod schemas (search, upload)
 */
export { MediaLibrary } from './library/media-library'
export { MEDIA_ERROR_CODES, type MediaErrorCode } from './validation/errors'
