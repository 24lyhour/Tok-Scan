'use client'

import { useDevicePaper } from '@/shared/lib/print/device-printer'

/**
 * The thermal roll's size for the printer (receipts, kitchen tickets, the test page, the shift
 * slip): this device's paper width (Printer → Paper width, 80 mm or 58 mm), any length. Also sets
 * `--paper`, so the paper's preview on screen is as wide as the roll (`max-w-[var(--paper,80mm)]`).
 */
export function PaperStyle() {
     const width = useDevicePaper()
     const margin = width === '58' ? 2 : 3
     return (
          <style>{`@page { size: ${width}mm auto; margin: ${margin}mm; } :root { --paper: ${width}mm; }`}</style>
     )
}
