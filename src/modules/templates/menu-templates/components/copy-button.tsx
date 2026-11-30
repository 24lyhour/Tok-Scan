'use client'

import { Check, Copy } from 'lucide-react'
import { useState } from 'react'

/** Copy a text (the Wi-Fi password) with one tap; says "Copied" for 2 seconds. */
export function CopyButton({
     text,
     labels,
}: {
     text: string
     labels: { copy: string; copied: string }
}) {
     const [copied, setCopied] = useState(false)
     return (
          <button
               type="button"
               onClick={async () => {
                    try {
                         await navigator.clipboard.writeText(text)
                         setCopied(true)
                         setTimeout(() => setCopied(false), 2000)
                    } catch {
                         // Clipboard blocked (old browser / no permission): the password is visible anyway
                    }
               }}
               className="inline-flex items-center gap-1 rounded-full bg-(--tpl-accent) px-3 py-1 text-xs font-semibold text-(--tpl-on-accent)"
          >
               {copied ? (
                    <Check aria-hidden className="size-3.5" />
               ) : (
                    <Copy aria-hidden className="size-3.5" />
               )}
               {copied ? labels.copied : labels.copy}
          </button>
     )
}
