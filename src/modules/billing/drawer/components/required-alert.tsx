'use client'

import { useTranslations } from '@/i18n/client'
import { FormAlert } from '@/shared/components/form'
import { Note } from '@/shared/components/ui/note'

import type { BillingErrorCode } from '../../validation/errors'

/**
 * On top of a drawer form (decided 2026-12-16): every amount is typed, even 0. While one is empty
 * (the button stays off) a note says why; an amount refused as empty shows as an alert.
 */
export function RequiredAlert({
     form,
}: {
     form: { ready: boolean; errors: Partial<Record<string, BillingErrorCode>> }
}) {
     const copy = useTranslations('billing').m.drawer
     if (Object.values(form.errors).includes('amountRequired'))
          return <FormAlert message={copy.requiredAlert} />
     return form.ready ? null : <Note>{copy.requiredAlert}</Note>
}
