'use server'

import { getWritableMenuContext } from '../../server/context'
import { type ExportPhoto, loadMenuExport } from './data'

/**
 * Export to Excel → the dishes' photos (path in the .zip + address), for the browser to fetch and
 * pack with the Excel file — never through one big server response (Vercel: 4.5 MB). Owner /
 * managers (Edit menu & prices).
 */
export async function menuExportPhotos(): Promise<ExportPhoto[]> {
     const ctx = await getWritableMenuContext()
     if (!ctx.canEdit) return []
     return (await loadMenuExport(ctx)).photos
}
