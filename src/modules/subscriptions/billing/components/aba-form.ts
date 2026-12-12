'use client'

import type { AbaWebCheckout } from '@/modules/payment-methods/rules'

/** Sends the signed fields to ABA's checkout in this tab (no `target`: never inside a frame) */
export function submitTopLevel(web: AbaWebCheckout) {
     const form = document.createElement('form')
     form.method = 'POST'
     form.action = web.formUrl
     form.enctype = 'multipart/form-data'
     for (const [name, value] of Object.entries(web.fields)) {
          const input = document.createElement('input')
          input.type = 'hidden'
          input.name = name
          input.value = value
          form.appendChild(input)
     }
     document.body.appendChild(form)
     form.submit()
}
