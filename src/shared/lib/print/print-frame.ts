'use client'

/**
 * Print a page from the page itself (decided 2026-12-17): `url` (ending with `?print=1`, so the
 * page prints once loaded — see `AutoPrint`) loads in a hidden frame and prints there. No new tab
 * opens, and no popup blocker stops it, as it runs with no tap (auto print of receipts and kitchen
 * tickets). One frame per print, taken away once printed, so a second print never cuts off the
 * first.
 */
export function printInFrame(url: string) {
     const frame = document.createElement('iframe')
     frame.className = 'tok-scan-print-frame'
     frame.title = 'print'
     frame.tabIndex = -1
     frame.setAttribute('aria-hidden', 'true')
     // Off screen but laid out (a frame with display: none may print blank)
     frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0'
     frame.dataset.src = url
     let gone = false
     const remove = () => {
          if (gone) return
          gone = true
          frame.remove()
     }
     frame.addEventListener('load', () => {
          // Same site: the frame's own "printed" event (a moment later, the print has its copy)
          frame.contentWindow?.addEventListener('afterprint', () => setTimeout(remove, 1000))
     })
     // Never printed (no printer, the dialog left open): gone anyway
     setTimeout(remove, 10 * 60_000)
     frame.src = url
     document.body.appendChild(frame)
}
