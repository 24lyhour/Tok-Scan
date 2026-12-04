'use client'

/**
 * Development only: hides one known console error that comes from the **React DevTools browser
 * extension**, not from tok-scan — "React instrumentation encountered an error: The children
 * should not have changed if we pass in the same set." (a DevTools bug when parts of a page swap
 * quickly, e.g. the POS refreshing every 10 s). React reports it with console.error, so Next.js
 * shows it in its error overlay. Every other error still shows. Never in production.
 */
const EXTENSION_NOISE = [
     'React instrumentation encountered an error',
     'The children should not have changed if we pass in the same set',
]

const isNoise = (args: unknown[]) =>
     args.some((arg) => {
          const text = arg instanceof Error ? `${arg.message}\n${arg.stack ?? ''}` : String(arg)
          return EXTENSION_NOISE.some((noise) => text.includes(noise))
     })

// At load, before React hydrates: the patch is in place for the first refresh
if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development') {
     const flag = '__tokScanConsoleFiltered'
     const w = window as unknown as Record<string, boolean>
     if (!w[flag]) {
          w[flag] = true
          const original = console.error.bind(console)
          console.error = (...args: unknown[]) => {
               if (!isNoise(args)) original(...args)
          }
     }
}

export function DevConsoleFilter() {
     return null
}
