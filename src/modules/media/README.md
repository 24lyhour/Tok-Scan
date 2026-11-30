# media — Media library

The restaurant's uploaded photos (dish photos, logos, covers), reusable by every image field —
like the WordPress / Gravity Forms media library: search, drag & drop upload, pick, "Use this photo".

| Folder / file               | What                                                                                            |
| --------------------------- | ----------------------------------------------------------------------------------------------- |
| `library/actions.ts`        | `listMediaLibrary` (this restaurant's images, newest first, 24 a page) · `uploadToMediaLibrary` |
| `library/media-library.tsx` | `<MediaLibrary>`: plugs the actions into the shared picker — wrap pages with image forms        |
| `validation/`               | Error codes (`common.mediaLibrary.errors`) · Zod: search + page, one JPG/PNG/WebP ≤ 2 MB        |

How it fits together:

- The picker UI is shared and data-free: `src/shared/components/media-library` (`MediaLibraryModal`,
  `MediaLibraryProvider`). `ImageInput` shows **Library** inside a provider when given
  `libraryName` (e.g. `photoId`); a picked photo posts `<libraryName>=<id>` instead of a file.
- Server actions that save an image accept that id only through `ownMediaId()`
  (`@/modules/core/payload`): the photo must be this organization's own image (media files are
  public to read, so a bare id is never trusted).
- Files live in the `media` collection (core module): tenant-scoped, uploads via `uploadMedia()`.

Used by: Menu Management + Products (dish photo), Settings → Restaurant profile (logo, cover).
