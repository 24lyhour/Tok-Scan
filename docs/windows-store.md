# tok-scan on the Microsoft Store (Windows)

The Windows app is the website itself, packaged by Microsoft's **PWABuilder** from our web app
manifest ([`src/app/manifest.ts`](../src/app/manifest.ts)). It opens on the POS (`/pos`) in its own
window, with no browser bar. Every deploy updates it. Decided 2026-12-16; the Android app is in
[`android/`](../android/README.md).

What the manifest already has for PWABuilder:

- `name` and `short_name` "tok·scan"
- `start_url` `/pos` and `id` `/`
- icons: 512×512 (any) plus a separate maskable 512×512
- hex `theme_color`, which is the window's title bar colour on Windows

PWABuilder makes the Windows icons from these. No `.well-known` file is needed for Windows.

PWABuilder works **only on its website** (no command line), and the Store needs your own
Microsoft account. So the steps below are done by hand.

## 1. Partner Center: reserve the app

1. Sign in at [partner.microsoft.com/dashboard](https://partner.microsoft.com/dashboard) and
   register as an app developer (Partner Center shows the fee, if any, when you sign up).
2. **Apps and Games → + New product → MSIX or PWA app**. Reserve the name **tok·scan** (or
   **tok-scan** if the dot is refused).
3. Open **Product management → Product Identity** and copy the 3 values:
   - **Package ID** (`Package/Identity/Name`)
   - **Publisher ID** (`Package/Identity/Publisher`, starts with `CN=`)
   - **Publisher display name**

## 2. PWABuilder: make the package

1. Go to [pwabuilder.com](https://www.pwabuilder.com), enter `https://tok-scan.store` and start.
   Deploy first: it reads the live manifest.
2. **Package for stores → Windows → Generate package** (open **Options** first).
3. Enter the 3 values from step 1. Version `1.0.0` for the first upload (each upload needs a
   higher version).
4. **Download package**. The zip has a `.msixbundle` (new Windows) and a `.classic.appxbundle`
   (older Windows).

To try it on a PC before the Store: if PWABuilder offers a **test package**, it comes with an
install script and needs none of the 3 values.

## 3. Partner Center: submit

1. In the app, **Start submission**.
2. **Packages**: drag in **both** files (`.msixbundle` and `.classic.appxbundle`), then **Save**.
   Warnings about `runFullTrust` or `packageManagement` can be ignored (PWABuilder's docs say so).
3. **Store listings**:
   - description;
   - screenshots of the POS, orders and kitchen display;
   - privacy policy `https://tok-scan.store/privacy`;
   - category **Business**.
4. **Pricing and availability**: free, Cambodia (and other countries if you want).
5. Submit for certification. Review usually takes a few days.

## A new version

Only needed when the name, icon or start page changes; screens update with every deploy. Repeat
step 2 with a higher version, then submit the new packages.
