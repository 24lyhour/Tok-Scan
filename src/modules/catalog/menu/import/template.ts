import 'server-only'

import { getTranslations } from '@/i18n/server'

import { getMenuContext } from '../../server/context'
import { templateWorkbook } from './file'

/**
 * GET /menu/import-template — the Import from Excel template (.xlsx), its headings in the reader's
 * language, with one example dish. Owner / managers (Edit menu & prices).
 */
export async function downloadMenuTemplate(): Promise<Response> {
     const { canEdit } = await getMenuContext()
     if (!canEdit) return new Response('Forbidden', { status: 403 })
     const { locale } = await getTranslations('catalog')
     const file = await templateWorkbook(locale)
     return new Response(new Uint8Array(file), {
          headers: {
               'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
               'Content-Disposition': 'attachment; filename="tok-scan-menu-template.xlsx"',
               'Cache-Control': 'no-store',
          },
     })
}
