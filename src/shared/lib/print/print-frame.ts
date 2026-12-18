'use client'

/**
 * Print a page from the page itself (decided 2026-12-17): `url` (ending with `?print=1`, so the
 * page prints once loaded — see `AutoPrint`) loads in a hidden frame and prints there. No new tab
 * opens, and no popup blocker stops it, as it runs with no tap (auto print of receipts and kitchen
 * tickets). One frame per print, taken away once printed.
 *
 * Prints wait in line, one at a time: a takeaway paid at the counter prints its receipt and its
 * kitchen ticket at the same moment, and a browser shows one print window at a time — a second
 * one asked for meanwhile could be lost.
 *
 * Fallback: `onFail` runs when the page couldn't be printed — no internet (the browser's error
 * page), signed out (sent to the sign-in page), or it never loaded — so the caller says so and
 * the cashier can print it again. `onDone` once it was handed to the printer (or there was nothing
 * to print: `data-print-none`).
 */
type PrintCallbacks = { onFail?: () => void; onDone?: () => void }
type PrintJob = PrintCallbacks & { url: string }

const waiting: PrintJob[] = []
let busy = false

/** Longest wait for the page to load */
const LOAD_WAIT = 30_000
/**
 * After the page called print() with no "printed" yet: a browser whose print() doesn't wait for
 * the print window (Android) or that never says it printed — the next print goes after this
 */
const CALLED_WAIT = 20_000
/** Longest wait for one print, whatever happens */
const MAX_WAIT = 2 * 60_000

export function printInFrame(url: string, callbacks: PrintCallbacks = {}) {
     waiting.push({ url, ...callbacks })
     if (!busy) next()
}

/** What the page in the frame says: printed, print() called, or not readable (not our page) */
function frameState(frame: HTMLIFrameElement): 'printed' | 'called' | 'open' | 'foreign' {
     try {
          const html = frame.contentDocument?.documentElement
          if (!html) return 'foreign'
          if (html.dataset.printed === '1') return 'printed'
          return html.dataset.printCalled ? 'called' : 'open'
     } catch {
          return 'foreign'
     }
}

function next() {
     const job = waiting.shift()
     if (job === undefined) {
          busy = false
          return
     }
     busy = true
     const frame = document.createElement('iframe')
     frame.className = 'tok-scan-print-frame'
     frame.title = 'print'
     frame.tabIndex = -1
     frame.setAttribute('aria-hidden', 'true')
     // Off screen but laid out (a frame with display: none may print blank)
     frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;opacity:0'
     frame.dataset.src = job.url
     let done = false
     let loaded = false
     let watch: ReturnType<typeof setInterval> | undefined
     const finish = (result: 'done' | 'failed') => {
          if (done) return
          done = true
          clearTimeout(timer)
          clearInterval(watch)
          frame.remove()
          if (result === 'failed') job.onFail?.()
          else job.onDone?.()
          next()
     }
     // Never loaded — unless it printed anyway (its load heard late, after the print window)
     const timer = setTimeout(
          () => finish(loaded || frameState(frame) === 'printed' ? 'done' : 'failed'),
          LOAD_WAIT,
     )
     frame.addEventListener('load', () => {
          // Once: the page asked for (a later load is the frame going somewhere else)
          if (loaded) return
          loaded = true
          clearTimeout(timer)
          let doc: Document | null = null
          try {
               doc = frame.contentDocument
          } catch {
               doc = null
          }
          // Not our page (no internet: the browser's error page): failed
          if (!doc) return finish('failed')
          // Nothing to print there (no ticket left): the next one goes
          if (doc.querySelector('[data-print-none]')) return finish('done')
          // Not the page asked for (signed out: the sign-in page): failed
          if (!doc.querySelector('[data-auto-print]')) return finish('failed')
          // `AutoPrint` marks the page: print() called, then printed (afterprint). Looked at every
          // half second — the print may be over before this page heard it load
          const started = Date.now()
          let calledAt = 0
          watch = setInterval(() => {
               const state = frameState(frame)
               if (state === 'printed' || state === 'foreign') {
                    clearInterval(watch)
                    // A moment later, the print has its copy
                    setTimeout(() => finish('done'), 1000)
                    return
               }
               if (state === 'called' && !calledAt) calledAt = Date.now()
               const now = Date.now()
               if ((calledAt && now - calledAt > CALLED_WAIT) || now - started > MAX_WAIT)
                    finish('done')
          }, 500)
     })
     frame.addEventListener('error', () => finish('failed'))
     frame.src = job.url
     document.body.appendChild(frame)
}
