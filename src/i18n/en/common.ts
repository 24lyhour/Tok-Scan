/**
 * English — the source of truth: `CommonMessages` is derived from this object, so every
 * other language must have exactly the same keys.
 */
export const common = {
     meta: {
          title: 'tok-scan: QR Menu, POS, Live Stock & ABA Pay for Restaurants & Cafés in Cambodia',
          /** `%s` = page title */
          titleTemplate: '%s · tok-scan',
          description:
               'QR menu, POS, live stock and ABA PAY for restaurants & cafés in Cambodia. Guests pay with ABA Mobile or KHQR; kitchen & bar display, stock per branch, split bills, USD & riel cash drawer, Excel reports. 14-day free trial.',
     },
     language: 'Language',
     home: 'tok-scan home',
     skipToContent: 'Skip to content',
     poweredBy: 'Powered by',
     actions: {
          continue: 'Continue',
          back: 'Back',
          cancel: 'Cancel',
          save: 'Save',
          saveChanges: 'Save changes',
          close: 'Close',
          edit: 'Edit',
          delete: 'Delete',
          tryAgain: 'Try again',
          logIn: 'Log in',
          logOut: 'Log out',
     },
     /** "Log out?" confirmation (sidebar log-out button) */
     logout: {
          title: 'Log out?',
          body: 'You’ll need to log in again to get back to tok-scan.',
          confirm: 'Log out',
          pending: 'Logging out…',
     },
     /** Bot check status under the form (Cloudflare Turnstile) */
     security: {
          checking: 'Checking your connection…',
          verified: 'Verified · protected by Cloudflare',
          failed: 'Security check couldn’t load. Refresh the page and try again.',
     },
     /** The media library (pick an uploaded photo, or upload one) */
     mediaLibrary: {
          tile: 'Click or drop a photo here.',
          tileLibrary: 'Click to pick one of your photos or upload a new one.',
          title: 'Media library',
          subtitle: 'Photos you have uploaded. Pick one, or upload a new one.',
          search: 'Search photos',
          upload: 'Upload photo',
          uploading: 'Uploading…',
          drop: 'Drag a photo here to upload it.',
          empty: 'No photos yet. Upload your first one.',
          noResults: 'No photos match.',
          loadMore: 'Load more',
          use: 'Use this photo',
          hint: 'JPG, PNG or WebP · max 10 MB · double-click a photo to use it',
          errors: {
               photoType: 'Use a JPG, PNG or WebP image.',
               photoSize: 'The image must be 10 MB or smaller.',
               generic: 'Something went wrong. Please try again.',
          },
     },
     /** Toasts (short messages in the corner) */
     /** Seat layer (floor plan): src/shared/components/seat-layers */
     seatLayer: {
          seats: { one: '{count} seat', other: '{count} seats' },
          empty: 'No tables yet.',
          zoomIn: 'Zoom in',
          zoomOut: 'Zoom out',
          fit: 'Show the whole room',
          turn: 'Turn',
          /** Keyboard help (screen readers): edit mode / pick and view modes */
          keys: 'Arrow keys choose and move a table (Shift: 5 steps). R turns it. Enter edits it. Esc lets go.',
          keysPick: 'Arrow keys choose a table. Enter opens it. Esc lets go.',
     },
     toast: {
          region: 'Notifications',
          saved: 'Changes saved',
          deleted: 'Deleted',
     },
     /** App sidebar (restaurant app + console) */
     shell: {
          collapse: 'Collapse menu',
          expand: 'Expand menu',
     },
     /** The 404 page (any address that doesn't exist) */
     notFound: {
          title: 'Page not found',
          body: 'This address doesn’t exist. Check it for a typo, such as a full stop at the end.',
          home: 'Go to tok-scan home',
          dashboard: 'Open my dashboard',
     },
     /** No internet: the offline page (public/sw.js shows it) and the "You're offline" bar */
     offline: {
          title: 'You’re offline',
          body: 'tok-scan needs the internet. Check the Wi-Fi or mobile data. This page opens again by itself when the internet is back.',
          retry: 'Try again',
          bar: 'You’re offline. Changes can’t be saved until the internet is back.',
          back: 'Back online',
     },
     states: {
          loading: 'Loading…',
          saving: 'Saving…',
          saved: 'Saved',
          empty: 'Nothing here yet',
          error: 'Something went wrong. Please try again.',
          required: 'Required',
          optional: 'Optional',
          soon: 'Soon',
          /** Under a disabled button — followed by a red * */
          fillRequired: 'Fill in all fields marked',
     },
     /** Every table's page footer */
     pager: {
          pages: 'Pages',
          showing: 'Showing {from}–{to} of {total}',
          previous: 'Previous page',
          next: 'Next page',
          perPage: 'Rows per page',
     },
}

export type CommonMessages = typeof common
