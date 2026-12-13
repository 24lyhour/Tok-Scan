import { SegmentedLinks } from './segmented-links'

/**
 * "This outlet · All outlets" (Available in, decided 2026-12-13): a list shows the outlet the owner
 * works in, or every outlet's items. Only with 2 or more outlets.
 */
export function OutletScope({
     outlets,
     everywhere,
     hereHref,
     allHref,
     labels,
}: {
     /** How many outlets the restaurant has */
     outlets: number
     everywhere: boolean
     hereHref: string
     allHref: string
     labels: { label: string; here: string; all: string }
}) {
     if (outlets < 2) return null
     return (
          <SegmentedLinks
               label={labels.label}
               testId="outlet-scope"
               items={[
                    { href: hereHref, label: labels.here, active: !everywhere },
                    { href: allHref, label: labels.all, active: everywhere },
               ]}
          />
     )
}
