'use client'

import { usePathname } from 'next/navigation'
import { type ReactElement, type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { FormAlert, SubmitButton, useActionForm } from '@/shared/components/form'
import type { FormState, Validation } from '@/shared/lib/validation'
import { toast } from '@/shared/components/toast'
import {
     applyDraft,
     type FormDraft,
     formBase,
     keptFormDraft,
     readForm,
} from '@/shared/lib/form-draft'
import { usePersistedState } from '@/shared/lib/use-persisted-state'

import { type ModalLayoutProps, ModalBody, ModalFooter, TokScanModal } from './modal'

type ActionForm<F extends string, C extends string> = ReturnType<typeof useActionForm<F, C>>

/** What the form's fields get: the form helpers + the translated error of a field */
export type ModalForm<F extends string, C extends string> = ActionForm<F, C> & {
     /** Translated error message for a field, or undefined */
     error: (field: F) => string | undefined
}

type FormModalProps<F extends string, C extends string> = ModalLayoutProps & {
     title: string
     description?: string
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
     /** Toast after a save — default "Changes saved"; false = none */
     successMessage?: string | false
     /**
      * Default true: a tap outside or Escape doesn't close it, and what's typed is kept on this
      * device (a reload, a crash or closing the tab) until it's saved or Cancel is pressed.
      * false = a plain form that closes on a tap outside and forgets.
      */
     persistent?: boolean
     /** Where the typed values are kept; default: this page + the title */
     draftKey?: string
     children: (form: ModalForm<F, C>) => ReactNode
}

/**
 * A form in a modal or drawer — the ONE way tok-scan edits data in a pop-up. Same position and
 * size options as TokScanModal (`placement`, `size`, `width`, `height`); default: right drawer. Built in: Zod
 * validation (browser + server, via useActionForm), translated field errors, a form-level alert,
 * Cancel / Save with "disabled until required fields are filled", closing + a "Changes saved" toast
 * after a save. Persistent by default: only Cancel or a save closes it, and what's typed comes back
 * after a reload (passwords / PINs and `[data-no-persist]` fields are never kept).
 *
 *   <TokScanFormModal placement="right" width="1000px" title="Edit dish" isOpen={open} onOpenChange={setOpen}
 *        action={saveDish} validate={(fd) => validate(dishSchema, formValues(fd))} fields={DISH_FIELDS}
 *        submitLabel="Save changes" pendingLabel="Saving…" errorText={(c) => m.errors[c]}>
 *        {(form) => <Field id={form.id('nameEn')} error={form.error('nameEn')} …>…</Field>}
 *   </TokScanFormModal>
 */
export function TokScanFormModal<F extends string, C extends string>({
     title,
     description,
     placement = 'right',
     size = 'md',
     width,
     height,
     className,
     persistent = true,
     draftKey,
     trigger,
     isOpen,
     onOpenChange,
     ...form
}: FormModalProps<F, C>) {
     return (
          <TokScanModal
               title={title}
               description={description}
               placement={placement}
               size={size}
               width={width}
               height={height}
               className={className}
               persistent={persistent}
               trigger={trigger}
               isOpen={isOpen}
               onOpenChange={onOpenChange}
          >
               {(close) => (
                    <FormModalContent
                         {...form}
                         close={close}
                         draftKey={persistent ? `tok-scan:form:${draftKey ?? title}` : null}
                    />
               )}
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
     successMessage,
     children,
     close,
     draftKey,
}: Omit<
     FormModalProps<F, C>,
     | 'title'
     | 'description'
     | 'placement'
     | 'size'
     | 'width'
     | 'height'
     | 'className'
     | 'persistent'
     | 'trigger'
     | 'isOpen'
     | 'onOpenChange'
     | 'draftKey'
> & { close: () => void; draftKey: string | null }) {
     const { m } = useTranslations('common')
     const draft = useFormDraft(draftKey)
     const draftRef = draft.ref
     const form = useActionForm<F, C>({
          action,
          validate,
          fields,
          onSuccess: () => {
               draft.clear()
               onSuccess?.()
               if (successMessage !== false) toast.success(successMessage ?? m.toast.saved)
               close()
          },
     })
     const formRef = form.formProps.ref
     const ref = useCallback(
          (el: HTMLFormElement | null) => {
               formRef(el)
               draftRef(el)
          },
          [formRef, draftRef],
     )
     const error = (field: F) => {
          const code = form.errors[field]
          return code ? errorText(code) : undefined
     }
     const formError = !form.hasErrors && form.state.formError

     return (
          <form {...form.formProps} ref={ref} className="flex min-h-0 flex-1 flex-col">
               <ModalBody>
                    <FormAlert message={formError ? errorText(formError) : undefined} />
                    {children({ ...form, error })}
               </ModalBody>
               <ModalFooter>
                    <Button
                         onPress={() => {
                              // Cancel = throw away what was typed
                              draft.clear()
                              close()
                         }}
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

/**
 * Keeps what's typed in the form (usePersistedState under `key`, null = off): saved on every
 * change, put back when the same form opens again for the same record (after a reload too).
 */
function useFormDraft(key: string | null) {
     const pathname = usePathname()
     const [saved, setSaved, clearSaved] = usePersistedState<FormDraft | null>(
          key ? `${key}@${pathname}` : 'tok-scan:form:off',
          null,
     )
     const [formEl, setFormEl] = useState<HTMLFormElement | null>(null)
     /** The form as it opened (taken once, before anything is put back) */
     const base = useRef<string | null>(null)
     /** Put back already, or typed in: never put back again */
     const done = useRef(false)

     useEffect(() => {
          if (!key || !formEl) return
          base.current ??= formBase(formEl)
          if (done.current) return
          const kept = keptFormDraft(saved, base.current, Date.now())
          if (!kept) return
          done.current = true
          applyDraft(formEl, kept.values)
     }, [key, formEl, saved])

     useEffect(() => {
          if (!key || !formEl) return
          let timer: ReturnType<typeof setTimeout> | undefined
          // After React has handled the event, so controlled fields show the new value
          const save = () => {
               done.current = true
               clearTimeout(timer)
               timer = setTimeout(() => {
                    base.current ??= formBase(formEl)
                    setSaved({ base: base.current, values: readForm(formEl), at: Date.now() })
               }, 0)
          }
          formEl.addEventListener('input', save)
          formEl.addEventListener('change', save)
          return () => {
               clearTimeout(timer)
               formEl.removeEventListener('input', save)
               formEl.removeEventListener('change', save)
          }
     }, [key, formEl, setSaved])

     const clear = useCallback(() => {
          if (key) clearSaved()
     }, [key, clearSaved])
     return { ref: setFormEl, clear }
}
