import { assetLinks, signingFingerprints } from '@/shared/config/android-app'

/** Digital Asset Links for the Play Store app (src/shared/config/android-app.ts) */
export function GET() {
     return Response.json(assetLinks(signingFingerprints(process.env.ANDROID_CERT_SHA256)))
}
