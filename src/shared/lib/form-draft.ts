'use client'

/**
 * What a cashier typed in a form, read from and put back into the DOM (TokScanFormModal keeps it
 * with usePersistedState). Works with plain and React-controlled fields: values are put back
 * through the native setters + the events React listens to.
 *
 * Never kept: passwords / PINs, files, buttons, and anything inside `[data-no-persist]`. Hidden
 * inputs only tell which record the form is for (the draft's base), they are not put back.
 */

/** [field name, its index among fields of that name, value or checked] */
export type DraftEntry = [string, number, string | boolean]

export type FormDraft = {
     /** The form as it opened: a draft only comes back into the same form for the same record */
     base: string
     values: DraftEntry[]
     /** When it was last typed (ms): older drafts are dropped */
     at: number
}

/** A draft older than this is not brought back */
export const FORM_DRAFT_MAX_AGE_MS = 24 * 60 * 60 * 1000

type Control = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement

const SKIPPED = new Set(['password', 'file', 'submit', 'button', 'reset', 'image'])

function controls(form: HTMLFormElement): Control[] {
     return Array.from(form.elements).filter(
          (el): el is Control =>
               (el instanceof HTMLInputElement ||
                    el instanceof HTMLSelectElement ||
                    el instanceof HTMLTextAreaElement) &&
               Boolean(el.name) &&
               !SKIPPED.has(el.type) &&
               !el.closest('[data-no-persist]'),
     )
}

const isToggle = (el: Control): el is HTMLInputElement =>
     el instanceof HTMLInputElement && (el.type === 'checkbox' || el.type === 'radio')

/** Every kept field, in order; with hidden inputs or without */
export function readForm(form: HTMLFormElement, { hidden = false } = {}): DraftEntry[] {
     const seen = new Map<string, number>()
     const out: DraftEntry[] = []
     for (const el of controls(form)) {
          const index = seen.get(el.name) ?? 0
          seen.set(el.name, index + 1)
          if (!hidden && el.type === 'hidden') continue
          out.push([el.name, index, isToggle(el) ? el.checked : el.value])
     }
     return out
}

/** The form as it opened, hidden record ids included */
export const formBase = (form: HTMLFormElement) => JSON.stringify(readForm(form, { hidden: true }))

function setNative(el: Control, value: string) {
     const proto = Object.getPrototypeOf(el) as object
     const setter = Object.getOwnPropertyDescriptor(proto, 'value')?.set
     if (setter) setter.call(el, value)
     else el.value = value
}

/** Put a draft's values back; fields that are gone or read-only are left alone */
export function applyDraft(form: HTMLFormElement, values: DraftEntry[]) {
     const seen = new Map<string, number>()
     const byKey = new Map(values.map(([name, index, value]) => [`${index}:${name}`, value]))
     for (const el of controls(form)) {
          const index = seen.get(el.name) ?? 0
          seen.set(el.name, index + 1)
          if (el.type === 'hidden' || el.disabled) continue
          const value = byKey.get(`${index}:${el.name}`)
          if (value === undefined) continue
          if (isToggle(el)) {
               // A click flips it and fires the change React listens to
               if (typeof value === 'boolean' && el.checked !== value) el.click()
               continue
          }
          if (typeof value !== 'string' || el.value === value) continue
          if ('readOnly' in el && el.readOnly) continue
          setNative(el, value)
          el.dispatchEvent(
               new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }),
          )
     }
}

/** The saved draft, if it is for this form as it opened and not too old */
export function keptFormDraft(raw: unknown, base: string, now: number): FormDraft | null {
     if (!raw || typeof raw !== 'object') return null
     const d = raw as Partial<FormDraft>
     if (d.base !== base || !Array.isArray(d.values) || typeof d.at !== 'number') return null
     if (now - d.at > FORM_DRAFT_MAX_AGE_MS) return null
     return d as FormDraft
}
