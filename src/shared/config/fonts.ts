import { Inter, Kantumruy_Pro } from 'next/font/google'

// Inter (with optical sizing so large headings render like Inter Display) + Khmer fallback — guide p.03
export const inter = Inter({
     subsets: ['latin'],
     axes: ['opsz'],
     variable: '--font-inter',
     display: 'swap',
})

export const khmer = Kantumruy_Pro({
     subsets: ['khmer'],
     variable: '--font-kantumruy',
     display: 'swap',
     // Not preloaded: English and Chinese pages only need it for the "ខ្មែរ" button. It still
     // loads as soon as Khmer text is on screen (swap: text shows at once in a fallback font).
     preload: false,
})

/** On <html>: both font variables (the root layout and the global 404 page) */
export const fontClasses = `${inter.variable} ${khmer.variable}`
