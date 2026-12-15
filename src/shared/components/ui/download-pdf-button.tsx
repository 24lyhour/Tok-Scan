'use client'

import { Download, LoaderCircle } from 'lucide-react'
import { useState } from 'react'

import { toast } from '@/shared/components/toast'
import { cn } from '@/shared/lib/utils'

/** A4 portrait, in mm, and the margin round the page (as the print view's `@page`) */
const PAGE = { width: 210, height: 297, margin: 12 } as const

/** Sharp enough to print: 2 image pixels per screen pixel */
const SCALE = 2

/** A4's width on screen (210 mm at 96 dpi) */
const A4_PX = 794

/** Parts of the page left out of the PDF (`data-pdf-hide`): its own buttons, hints */
const keep = (node: Node) => !(node instanceof HTMLElement && 'pdfHide' in node.dataset)

/**
 * A phone's page is narrower than A4: laid out A4-wide while it is drawn (a moment, during
 * "Preparing PDF…"), else the PDF would be a narrow strip, or its text blown up
 */
async function atA4Width<T>(node: HTMLElement, draw: () => Promise<T>): Promise<T> {
     if (node.offsetWidth >= A4_PX) return draw()
     const style = node.getAttribute('style')
     node.style.width = `${A4_PX}px`
     node.style.maxWidth = 'none'
     await new Promise(requestAnimationFrame)
     try {
          return await draw()
     } finally {
          if (style === null) node.removeAttribute('style')
          else node.setAttribute('style', style)
     }
}

/** Cuts the drawn page into A4-tall slices: a long page continues on the next sheet */
function slices(canvas: HTMLCanvasElement, sliceHeight: number) {
     const parts: HTMLCanvasElement[] = []
     for (let top = 0; top < canvas.height; top += sliceHeight) {
          const part = document.createElement('canvas')
          part.width = canvas.width
          part.height = Math.min(sliceHeight, canvas.height - top)
          part.getContext('2d')?.drawImage(canvas, 0, -top)
          parts.push(part)
     }
     return parts
}

/**
 * "Download PDF": the element `targetId` saved as an A4 PDF file, drawn by the browser exactly as on
 * screen — Khmer and Chinese text stay right (PDF libraries' own text breaks Khmer). The PDF is a
 * picture of the page; "Print" still gives a text PDF. Its libraries load on the first click only.
 */
export function DownloadPdfButton({
     targetId,
     fileName,
     labels,
     className,
}: {
     targetId: string
     /** "TS-2612-0019.pdf" */
     fileName: string
     labels: { download: string; preparing: string; failed: string }
     className?: string
}) {
     const [busy, setBusy] = useState(false)

     const download = async () => {
          const node = document.getElementById(targetId)
          if (!node || busy) return
          setBusy(true)
          try {
               const [{ domToCanvas }, { jsPDF }] = await Promise.all([
                    import('modern-screenshot'),
                    import('jspdf'),
               ])
               // The page's fonts first, so the PDF isn't in a fallback font
               await document.fonts.ready
               const canvas = await atA4Width(node, () =>
                    domToCanvas(node, { scale: SCALE, backgroundColor: 'white', filter: keep }),
               )
               const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' })
               const width = PAGE.width - PAGE.margin * 2
               const mmPerPx = width / canvas.width
               const sliceHeight = Math.floor((PAGE.height - PAGE.margin * 2) / mmPerPx)
               slices(canvas, sliceHeight).forEach((part, i) => {
                    if (i > 0) pdf.addPage('a4', 'portrait')
                    pdf.addImage(
                         part,
                         'JPEG',
                         PAGE.margin,
                         PAGE.margin,
                         width,
                         part.height * mmPerPx,
                         undefined,
                         'FAST',
                    )
               })
               pdf.save(fileName)
          } catch {
               toast.error(labels.failed)
          } finally {
               setBusy(false)
          }
     }

     return (
          <button
               type="button"
               onClick={download}
               disabled={busy}
               aria-busy={busy}
               className={cn(
                    'inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800 focus-visible:ring-3 focus-visible:ring-brand-300 focus-visible:outline-none disabled:opacity-70 print:hidden',
                    className,
               )}
          >
               {busy ? (
                    <LoaderCircle aria-hidden className="size-4 animate-spin" />
               ) : (
                    <Download aria-hidden className="size-4" />
               )}
               {busy ? labels.preparing : labels.download}
          </button>
     )
}
