import { redirect } from 'next/navigation'

import { APP_ROUTES } from '@/shared/config/app-routes'

/** The old "POS & printer" address (2026-12-17): now Printer and Offline, two tabs */
export default function PosSettingsRedirect() {
     redirect(APP_ROUTES.settingsPrinter)
}
