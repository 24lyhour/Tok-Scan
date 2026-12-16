import { describe, expect, it } from 'vitest'

import { ANDROID_APP, assetLinks, signingFingerprints } from './android-app'

const UPLOAD = Array.from({ length: 32 }, (_, i) => i.toString(16).padStart(2, '0')).join(':')
const PLAY = Array.from({ length: 32 }, () => 'AB').join(':')

describe('signingFingerprints', () => {
     it('reads comma or space separated fingerprints, upper case, each once', () => {
          expect(signingFingerprints(` ${UPLOAD}, ${PLAY}\n${UPLOAD.toUpperCase()} `)).toEqual([
               UPLOAD.toUpperCase(),
               PLAY,
          ])
     })

     it('leaves out anything that is not a SHA-256 fingerprint', () => {
          expect(signingFingerprints('AB:CD, sha256, ')).toEqual([])
          expect(signingFingerprints(undefined)).toEqual([])
     })
})

describe('assetLinks', () => {
     it('lets the app handle every tok-scan link', () => {
          expect(assetLinks([PLAY])).toEqual([
               {
                    relation: ['delegate_permission/common.handle_all_urls'],
                    target: {
                         namespace: 'android_app',
                         package_name: ANDROID_APP.packageName,
                         sha256_cert_fingerprints: [PLAY],
                    },
               },
          ])
     })

     it('no fingerprint yet: an empty list', () => {
          expect(assetLinks([])).toEqual([])
     })
})
