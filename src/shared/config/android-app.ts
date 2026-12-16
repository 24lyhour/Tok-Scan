/**
 * The Android app on Google Play (decided 2026-12-16): a Trusted Web Activity — Chrome showing
 * tok-scan full screen, opening on the POS. Built from `android/` with Bubblewrap (see its
 * README). The package name can never change once uploaded to Play.
 */
export const ANDROID_APP = {
     packageName: 'store.tokscan.app',
} as const

const FINGERPRINT = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/

/**
 * The SHA-256 fingerprints ("AB:CD:…", 32 pairs) of the keys that sign the app, from
 * `ANDROID_CERT_SHA256`: the upload key and Play's app signing key, comma or space separated.
 * Anything else is left out.
 */
export function signingFingerprints(value: string | undefined): string[] {
     return [
          ...new Set(
               (value ?? '')
                    .split(/[\s,]+/)
                    .map((f) => f.trim().toUpperCase())
                    .filter((f) => FINGERPRINT.test(f)),
          ),
     ]
}

/**
 * Digital Asset Links (`/.well-known/assetlinks.json`): the site vouches for the app, so Android
 * opens tok-scan in it without Chrome's address bar. No fingerprint yet: an empty list.
 */
export function assetLinks(fingerprints: string[]) {
     if (fingerprints.length === 0) return []
     return [
          {
               relation: ['delegate_permission/common.handle_all_urls'],
               target: {
                    namespace: 'android_app',
                    package_name: ANDROID_APP.packageName,
                    sha256_cert_fingerprints: fingerprints,
               },
          },
     ]
}
