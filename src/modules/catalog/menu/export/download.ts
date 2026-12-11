import 'server-only'

import { getTranslations } from '@/i18n/server'

import { getMenuContext } from '../../server/context'
import { exportWorkbook } from '../import/file'
import { loadMenuExport } from './data'

/**
 * GET /menu/export — every dish of the restaurant as an .xlsx in the Import template's columns
 * (category by English name, the three names and descriptions, price, prep minutes, photo path),
 * in menu order. With photos the browser packs this file and the photos into a .zip. Edit it and
 * import it again, or import it into another restaurant (the import skips dishes it already has).
 * Owner / managers (Edit menu & prices).
 */
export async function downloadMenuExport(): Promise<Response> {
     const { payload, user, organization, canEdit } = await getMenuContext()
     if (!canEdit) return new Response('Forbidden', { status: 403 })
     const { locale } = await getTranslations('catalog')
     const { rows } = await loadMenuExport({ payload, user, organization })
     const file = await exportWorkbook(locale, rows)
     const day = new Date().toISOString().slice(0, 10)
     return new Response(new Uint8Array(file), {
          headers: {
               'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
               'Content-Disposition': `attachment; filename="tok-scan-menu-${day}.xlsx"`,
               'Cache-Control': 'no-store',
          },
     })
}
