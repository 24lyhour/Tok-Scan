import { redirect } from 'next/navigation'

import { APP_ROUTES } from '@/shared/config/app-routes'

/** Settings opens on its first section */
export default function SettingsPage() {
     redirect(APP_ROUTES.settingsProfile)
}
