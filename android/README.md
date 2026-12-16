# tok-scan Android app (Google Play)

A **Trusted Web Activity (TWA)**: a small Android app that opens `https://tok-scan.store/pos` in
Chrome, full screen, with no address bar. All screens are the website, so every deploy updates the
app. Only the icon, name, colours or start page need a new app version.

Made with Google's [Bubblewrap](https://github.com/GoogleChromeLabs/bubblewrap) (decided
2026-12-16).

| | |
|---|---|
| Package name | `store.tokscan.app` (can never change after the first upload) |
| Opens | `/pos` (signed out: the website sends them to sign in) |
| Settings | `twa-manifest.json`; the Android project is generated from it |
| Link to the website | `/.well-known/assetlinks.json`, from `ANDROID_CERT_SHA256` |

## Secret files: never in git

- `upload-keystore.jks`: the **upload key**, which signs every app file you upload
- `keystore.properties`: its password

Both are in `.gitignore`. **Back them up now** (password manager or a private drive). If they are
lost, Play support can reset the upload key, but it takes days.

## One-time setup on a Mac

1. Android Studio (already installed): gives the Android SDK.
2. Java 17 for Bubblewrap: in `~/.bubblewrap/jdk/`.
3. Bubblewrap: `yarn global add @bubblewrap/cli`
4. `~/.bubblewrap/config.json` points at both:
   `{"jdkPath": "~/.bubblewrap/jdk/jdk-17…", "androidSdkPath": "~/.bubblewrap/android_sdk"}`
   (`android_sdk` holds links to Android Studio's SDK folders, plus `bin` →
   `cmdline-tools/latest/bin`, the layout Bubblewrap expects.)

## Build

```sh
cd android
P=$(grep ^storePassword= keystore.properties | cut -d= -f2-)
BUBBLEWRAP_KEYSTORE_PASSWORD="$P" BUBBLEWRAP_KEY_PASSWORD="$P" bubblewrap build --skipPwaValidation
```

It makes:

- `app-release-bundle.aab`: upload this to Google Play
- `app-release-signed.apk`: install it on a phone to test (`adb install app-release-signed.apk`)

## A new version

1. In `twa-manifest.json`, add 1 to `appVersionCode` (Play refuses the same number twice) and
   change `appVersionName` (e.g. `1.0.1`). Change the name, colours or start page there too.
2. `bubblewrap update --skipVersionUpgrade`: generates the Android project again.
3. Build (above), then upload the new `.aab`.

## First release on Google Play

1. [Play Console](https://play.google.com/console): create the app "tok·scan". Use the package
   name `store.tokscan.app`.
2. **Testing → Internal testing**: create a release and upload `app-release-bundle.aab`. Keep
   **Play App Signing** on (the default).
3. **Test and release → App integrity → App signing**: copy the **SHA-256** of the *App signing
   key certificate*. Google signs the app that phones get with this key.
4. On Vercel, set `ANDROID_CERT_SHA256` to **both** fingerprints, comma separated: the upload key
   (below) and Play's key from step 3. Then redeploy.
5. Check `https://tok-scan.store/.well-known/assetlinks.json`: it must show both.
6. Install from the internal testing link. The app must open **without an address bar**. If you
   see a bar at the top, the fingerprints in step 4 are wrong or missing.
7. Store listing: icon `store_icon.png` (512×512), screenshots, a privacy policy link
   (`https://tok-scan.store/privacy`) and the Data safety form. Then send it for review.

Upload key fingerprint (SHA-256), safe to share:

```
65:21:01:F4:18:12:54:80:E1:50:78:4D:EA:B4:C7:7B:2B:F4:0E:F2:ED:96:79:B4:91:D1:36:5A:7B:59:B6:0F
```
