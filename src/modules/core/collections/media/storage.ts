import { vercelBlobStorage } from '@payloadcms/storage-vercel-blob'
import type { Plugin } from 'payload'

/**
 * Where uploaded files (logos, menu photos) are stored.
 * Vercel's servers can't keep files on disk, so production uses Vercel Blob when
 * BLOB_READ_WRITE_TOKEN is set (Vercel → Storage → Blob → Connect adds it automatically).
 * Without the token (local dev) Payload saves to the local `media/` folder.
 *
 * `alwaysInsertFields`: the plugin adds two columns to `media` (`prefix`, `_objectKey`). Without
 * this they exist only when the token is set, so local dev never made a migration for them and
 * production queried columns its database didn't have (every media read failed).
 */
export function mediaStorage(): Plugin {
     return vercelBlobStorage({
          alwaysInsertFields: true,
          enabled: Boolean(process.env.BLOB_READ_WRITE_TOKEN),
          collections: { media: true },
          token: process.env.BLOB_READ_WRITE_TOKEN ?? '',
     })
}
