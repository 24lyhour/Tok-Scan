'use client'

/**
 * What a cashier typed in a form, read from and put back into the DOM (TokScanFormModal keeps it
 * with usePersistedState). Works with plain and React-controlled fields: values are put back
 * through the native setters + the events React listens to.
 *
 * Never kept: passwords / PINs, files, buttons, and anything inside `[data-no-persist]`. Hidden
 * inputs only tell which record the form is for (the draft's base), they are not put back.
 * Chip pickers (`[data-draft-choice]`, e.g. ChoiceChips) are kept as what was picked, and put
 * back by tapping the chips (`[data-value]`).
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
               !el.closest('[data-no-persist]') &&
               // A chip picker's value is a choice, kept on its own (not the record's base)
               !el.closest('[data-draft-choice]'),
     )
}

const CHOICE = 'choice:'

/** The chip pickers in the form: their name and the values picked now */
function choices(form: HTMLFormElement) {
     return Array.from(form.querySelectorAll<HTMLElement>('[data-draft-choice]'))
          .filter((group) => !group.closest('[data-no-persist]'))
          .map((group) => ({
               group,
               name: group.dataset.draftChoice ?? '',
               picked: Array.from(
                    group.querySelectorAll<HTMLInputElement>('input[type="hidden"]'),
                    (input) => input.value,
               ),
          }))
          .filter((c) => c.name)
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
     if (!hidden)
          for (const { name, picked } of choices(form))
               out.push([CHOICE + name, 0, picked.join('\n')])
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
     // Chip pickers: tap each chip whose state differs from the draft
     for (const { group, name } of choices(form)) {
          const value = byKey.get(`0:${CHOICE}${name}`)
          if (typeof value !== 'string') continue
          const wanted = new Set(value ? value.split('\n') : [])
          for (const chip of group.querySelectorAll<HTMLButtonElement>('button[data-value]')) {
               const on = chip.getAttribute('aria-checked') ?? chip.getAttribute('aria-pressed')
               const want = wanted.has(chip.dataset.value ?? '')
               // A single choice: only tap the one wanted (tapping the picked one changes nothing)
               if (want && on !== 'true') chip.click()
               else if (!want && on === 'true' && chip.hasAttribute('aria-pressed')) chip.click()
          }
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
