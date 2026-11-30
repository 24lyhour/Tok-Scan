'use client'

import type { ReactElement, ReactNode } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { FormAlert, SubmitButton, useActionForm } from '@/shared/components/form'
import type { FormState, Validation } from '@/shared/lib/validation'

import { ModalBody, ModalFooter, TokScanModal } from './modal'

type ActionForm<F extends string, C extends string> = ReturnType<typeof useActionForm<F, C>>

/** What the form's fields get: the form helpers + the translated error of a field */
export type ModalForm<F extends string, C extends string> = ActionForm<F, C> & {
     /** Translated error message for a field, or undefined */
     error: (field: F) => string | undefined
}

type FormModalProps<F extends string, C extends string> = {
     title: string
     description?: string
     /** drawer (default) for edit forms · modal for short forms */
     layout?: 'modal' | 'drawer'
     size?: 'sm' | 'md' | 'lg'
     /** A react-aria `Button` that opens it… */
     trigger?: ReactElement
     /** …or open it from code (e.g. a table row) */
     isOpen?: boolean
     onOpenChange?: (open: boolean) => void
     /** Server action: returns `{ status: 'error', … }` to show errors, anything else = saved */
     action: (prev: FormState<F, C>, formData: FormData) => Promise<FormState<F, C>>
     /** The same Zod check the server runs (instant errors, no round trip) */
     validate: (formData: FormData) => Validation<F, C, unknown>
     /** Field names in screen order: the first invalid one gets focus */
     fields: readonly F[]
     submitLabel: string
     pendingLabel: string
     /** Translate an error code, e.g. `(code) => m.errors[code]` */
     errorText: (code: C) => string
     /** After a successful save (the modal closes itself) */
     onSuccess?: () => void
     children: (form: ModalForm<F, C>) => ReactNode
}

/**
 * A form in a modal or drawer — the ONE way tok-scan edits data in a pop-up. Built in: Zod
 * validation (browser + server, via useActionForm), translated field errors, a form-level alert,
 * Cancel / Save with "disabled until required fields are filled", and closing after a save.
 *
 *   <TokScanFormModal title="Edit dish" isOpen={open} onOpenChange={setOpen}
 *        action={saveDish} validate={(fd) => validate(dishSchema, formValues(fd))} fields={DISH_FIELDS}
 *        submitLabel="Save changes" pendingLabel="Saving…" errorText={(c) => m.errors[c]}>
 *        {(form) => <Field id={form.id('nameEn')} error={form.error('nameEn')} …>…</Field>}
 *   </TokScanFormModal>
 */
export function TokScanFormModal<F extends string, C extends string>({
     title,
     description,
     layout = 'drawer',
     size = 'md',
     trigger,
     isOpen,
     onOpenChange,
     ...form
}: FormModalProps<F, C>) {
     return (
          <TokScanModal
               title={title}
               description={description}
               layout={layout}
               size={size}
               trigger={trigger}
               isOpen={isOpen}
               onOpenChange={onOpenChange}
          >
               {(close) => <FormModalContent {...form} close={close} />}
          </TokScanModal>
     )
}

/** Inside the open modal, so every opening starts with a fresh form (no old errors) */
function FormModalContent<F extends string, C extends string>({
     action,
     validate,
     fields,
     submitLabel,
     pendingLabel,
     errorText,
     onSuccess,
     children,
     close,
}: Omit<
     FormModalProps<F, C>,
     'title' | 'description' | 'layout' | 'size' | 'trigger' | 'isOpen' | 'onOpenChange'
> & { close: () => void }) {
     const { m } = useTranslations('common')
     const form = useActionForm<F, C>({
          action,
          validate,
          fields,
          onSuccess: () => {
               onSuccess?.()
               close()
          },
     })
     const error = (field: F) => {
          const code = form.errors[field]
          return code ? errorText(code) : undefined
     }
     const formError = !form.hasErrors && form.state.formError

     return (
          <form {...form.formProps} className="flex min-h-0 flex-1 flex-col">
               <ModalBody>
                    <FormAlert message={formError ? errorText(formError) : undefined} />
                    {children({ ...form, error })}
               </ModalBody>
               <ModalFooter>
                    <Button
                         onPress={close}
                         className="flex h-12 cursor-pointer items-center justify-center rounded-xl border border-line bg-white px-6 text-[0.9375rem] font-semibold text-ink outline-none hover:bg-paper data-focus-visible:ring-3 data-focus-visible:ring-brand-300"
                    >
                         {m.actions.cancel}
                    </Button>
                    <div className="sm:min-w-44">
                         <SubmitButton
                              pending={form.pending}
                              disabled={!form.ready}
                              label={submitLabel}
                              pendingLabel={pendingLabel}
                         />
                    </div>
               </ModalFooter>
          </form>
     )
}
