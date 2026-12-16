import { offlinePageResponse } from '@/shared/pwa/offline-page'

// Built once: the same page for everyone (the page picks its language itself).
// The address must match OFFLINE_PATH (src/shared/pwa/service-worker.ts).
export const dynamic = 'force-static'

export const GET = offlinePageResponse
