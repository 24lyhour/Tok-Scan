/** Khmer — have a native speaker review before launch. */
import type { CommonMessages } from '../en/common'

export const common: CommonMessages = {
     meta: {
          title: 'tok-scan៖ ម៉ឺនុយ QR និងការកុម្ម៉ង់ សម្រាប់ភោជនីយដ្ឋានកម្ពុជា',
          titleTemplate: '%s · tok-scan',
          description:
               'ប្តូរម៉ឺនុយរបស់អ្នកទៅជាម៉ឺនុយ QR៖ ភ្ញៀវស្កេន កុម្ម៉ង់ពីទូរស័ព្ទ និងទូទាត់តាម KHQR។ គ្រប់គ្រងតុ ការកុម្ម៉ង់ និងផ្ទះបាយតាមពេលវេលាជាក់ស្តែង។ សាកល្បងឥតគិតថ្លៃ 14 ថ្ងៃ។',
     },
     language: 'ភាសា',
     home: 'ទំព័រដើម tok-scan',
     skipToContent: 'រំលងទៅមាតិកា',
     poweredBy: 'ដំណើរការដោយ',
     actions: {
          continue: 'បន្ត',
          back: 'ត្រឡប់ក្រោយ',
          cancel: 'បោះបង់',
          save: 'រក្សាទុក',
          saveChanges: 'រក្សាទុកការផ្លាស់ប្តូរ',
          close: 'បិទ',
          edit: 'កែសម្រួល',
          delete: 'លុប',
          tryAgain: 'ព្យាយាមម្តងទៀត',
          logIn: 'ចូលគណនី',
          logOut: 'ចាកចេញ',
     },
     logout: {
          title: 'ចាកចេញ?',
          body: 'អ្នកនឹងត្រូវចូលម្ដងទៀត ដើម្បីត្រឡប់មក tok-scan វិញ។',
          confirm: 'ចាកចេញ',
          pending: 'កំពុងចាកចេញ…',
     },
     security: {
          checking: 'កំពុងពិនិត្យការតភ្ជាប់របស់អ្នក…',
          verified: 'បានផ្ទៀងផ្ទាត់ · ការពារដោយ Cloudflare',
          failed: 'ការពិនិត្យសុវត្ថិភាពមិនអាចផ្ទុកបានទេ។ សូមផ្ទុកទំព័រឡើងវិញ ហើយព្យាយាមម្ដងទៀត។',
     },
     mediaLibrary: {
          tile: 'ចុច ឬទម្លាក់រូបភាពនៅទីនេះ។',
          tileLibrary: 'ចុចដើម្បីជ្រើសរូបភាពរបស់អ្នក ឬផ្ទុករូបថ្មី។',
          title: 'បណ្ណាល័យរូបភាព',
          subtitle: 'រូបភាពដែលអ្នកបានផ្ទុកឡើង។ ជ្រើសរើសមួយ ឬផ្ទុករូបថ្មី។',
          search: 'ស្វែងរករូបភាព',
          upload: 'ផ្ទុករូបភាព',
          uploading: 'កំពុងផ្ទុក…',
          drop: 'អូសរូបភាពមកទីនេះ ដើម្បីផ្ទុកឡើង។',
          empty: 'មិនទាន់មានរូបភាព។ ផ្ទុករូបដំបូងរបស់អ្នក។',
          noResults: 'គ្មានរូបភាពត្រូវគ្នា។',
          loadMore: 'បង្ហាញបន្ថែម',
          use: 'ប្រើរូបនេះ',
          hint: 'JPG, PNG ឬ WebP · អតិបរមា 2 MB · ចុចពីរដងលើរូប ដើម្បីប្រើ',
          errors: {
               photoType: 'សូមប្រើរូបភាព JPG, PNG ឬ WebP។',
               photoSize: 'រូបភាពត្រូវមានទំហំ 2 MB ឬតិចជាងនេះ។',
               generic: 'មានបញ្ហាអ្វីមួយ។ សូមព្យាយាមម្ដងទៀត។',
          },
     },
     toast: {
          region: 'ការជូនដំណឹង',
          saved: 'បានរក្សាទុកការផ្លាស់ប្ដូរ',
          deleted: 'បានលុប',
     },
     states: {
          loading: 'កំពុងផ្ទុក…',
          saving: 'កំពុងរក្សាទុក…',
          saved: 'បានរក្សាទុក',
          empty: 'មិនទាន់មានអ្វីនៅឡើយ',
          error: 'មានបញ្ហាអ្វីមួយ។ សូមព្យាយាមម្តងទៀត។',
          required: 'ត្រូវបំពេញ',
          optional: 'មិនបង្ខំ',
          soon: 'ឆាប់ៗ',
          /** Under a disabled button — followed by a red * */
          fillRequired: 'សូមបំពេញព័ត៌មានទាំងអស់ដែលមានសញ្ញា',
     },
}
