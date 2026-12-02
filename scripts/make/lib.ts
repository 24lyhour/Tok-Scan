/**
 * Shared by `yarn make:module` and `yarn make:submodule` (docs/modules/CLI/cli-create-module.md):
 * names, safety checks, registry edits and the templates of one "slice" — a collection + its
 * validation, types, page, form, list and texts. Nothing is written until every check passed.
 */
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..')
export const KEBAB = /^[a-z][a-z0-9]*(-[a-z0-9]+)*$/

/* ───────── Command line ───────── */

export function fail(message: string): never {
     console.error(`\n✖ ${message}\n`)
     process.exit(1)
}

export function parseArgs(argv: string[]) {
     return {
          positional: argv.filter((a, i) => !a.startsWith('--') && !argv[i - 1]?.startsWith('--')),
          flag: (name: string) => argv.includes(`--${name}`),
          option: (name: string) => {
               const i = argv.indexOf(`--${name}`)
               return i >= 0 ? argv[i + 1] : undefined
          },
     }
}

/* ───────── Names ───────── */

export const camel = (s: string) => s.replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase())
export const pascal = (s: string) => camel(s).replace(/^./, (c) => c.toUpperCase())
export const upper = (s: string) => s.replace(/-/g, '_').toUpperCase()
const words = (s: string) => s.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase())
export const pluralOf = (s: string) => (/[^aeiou]y$/.test(s) ? `${s.slice(0, -1)}ies` : `${s}s`)

export function checkKebab(values: Record<string, string>) {
     for (const [label, value] of Object.entries(values)) {
          if (!KEBAB.test(value))
               fail(`${label} "${value}" must be kebab-case (e.g. loyalty-points).`)
     }
}
export function checkRoute(route: string) {
     if (!/^\/[a-z0-9/-]*$/.test(route)) fail(`route "${route}" must look like /billing.`)
}

/** One collection + everything around it, inside a module folder */
export type Slice = ReturnType<typeof sliceNames>

export function sliceNames(o: {
     module: string
     entity: string
     plural: string
     route: string
     /** i18n file name (kebab) — the module's own, or `<module>-<plural>` for a submodule */
     textsFile: string
     /** validation/<file>.ts holding the error codes */
     errorsFile: string
     /** Name stem of the error codes: the module (make:module) or the entity (make:submodule) */
     errorsStem: string
     /** types/<file>.ts — `index` for a module, the entity for a submodule */
     typesFile: string
     /** Key in APP_ROUTES */
     routeKey: string
}) {
     const ns = camel(o.textsFile)
     return {
          module: o.module,
          moduleDir: `src/modules/${o.module}`,
          route: o.route,
          routeKey: o.routeKey,
          routeDir: `src/app/(frontend)/(app)${o.route}`,
          entity: o.entity,
          entityCamel: camel(o.entity),
          Entity: pascal(o.entity),
          ENTITY: upper(o.entity),
          entityWords: o.entity.replace(/-/g, ' '),
          plural: o.plural,
          pluralCamel: camel(o.plural),
          Plural: pascal(o.plural),
          pluralWords: o.plural.replace(/-/g, ' '),
          EntityText: words(o.entity),
          PluralText: words(o.plural),
          /** i18n */
          textsFile: o.textsFile,
          ns,
          Content: `${pascal(o.textsFile)}Content`,
          /** errors */
          errorsFile: o.errorsFile,
          Code: `${pascal(o.errorsStem)}ErrorCode`,
          CODES: `${upper(o.errorsStem)}_ERROR_CODES`,
          isCode: `is${pascal(o.errorsStem)}ErrorCode`,
          FormState: `${pascal(o.errorsStem)}FormState`,
          /** types: 'types' (index) or 'types/<entity>' */
          types: o.typesFile === 'index' ? 'types' : `types/${o.typesFile}`,
     }
}

/* ───────── Checks ───────── */

export const rel = (...parts: string[]) => join(ROOT, ...parts)
export const read = (path: string) => readFileSync(rel(path), 'utf8')
export const exists = (path: string) => existsSync(rel(path))

/** Files under src that contain `text` (git grep exits 1 when there are none) */
function filesWith(text: string): string {
     try {
          return execFileSync('git', ['grep', '-l', '-F', text, '--', 'src'], {
               cwd: ROOT,
               encoding: 'utf8',
          }).trim()
     } catch {
          return ''
     }
}

/** What every slice must not collide with */
export function checkSliceFree(s: Slice) {
     if (s.entity === s.plural) fail('--entity and --plural must differ (e.g. invoice / invoices).')
     const taken = filesWith(`slug: '${s.plural}'`)
     if (taken) fail(`A collection with the slug "${s.plural}" exists: ${taken}`)
     for (const path of [
          `${s.moduleDir}/${s.plural}`,
          `${s.moduleDir}/collections/${s.plural}`,
          `${s.moduleDir}/validation/${s.entity}.schema.ts`,
          `${s.routeDir}/page.tsx`,
          `src/i18n/en/${s.textsFile}.ts`,
     ]) {
          if (exists(path)) fail(`${path} already exists.`)
     }
     if (new RegExp(`^\\s+${s.routeKey}:`, 'm').test(read('src/shared/config/app-routes.ts'))) {
          fail(`APP_ROUTES already has "${s.routeKey}" — choose another --route or --plural.`)
     }
}

/* ───────── Registry edits (queued, applied only after every check) ───────── */

export class Patches {
     private readonly map = new Map<string, string>()

     /** Queue an edit; fails (before anything is written) if it changes nothing */
     edit(path: string, change: (src: string) => string | null, what: string) {
          const src = this.map.get(path) ?? read(path)
          const next = change(src)
          if (next === null || next === src) fail(`Couldn't ${what} in ${path} — add it by hand.`)
          this.map.set(path, next)
     }
     paths() {
          return [...this.map.keys()]
     }
     apply() {
          for (const [path, content] of this.map) writeFileSync(rel(path), content)
     }
}

/** Insert `text` as a new line after the LAST line matching `anchor` */
export function afterLast(src: string, anchor: RegExp, text: string): string | null {
     const lines = src.split('\n')
     let i = lines.length - 1
     while (i >= 0 && !anchor.test(lines[i] ?? '')) i--
     if (i < 0) return null
     lines.splice(i + 1, 0, text)
     return lines.join('\n')
}
/** Insert `text` as a new line before the first `needle` */
export const beforeFirst = (src: string, needle: string, text: string) =>
     src.includes(needle) ? src.replace(needle, `${text}\n${needle}`) : null

/** The texts and the route of a slice: i18n indexes, messages.ts, APP_ROUTES */
export function wireSlice(patches: Patches, s: Slice) {
     for (const lang of ['en', 'km', 'zh']) {
          patches.edit(
               `src/i18n/${lang}/index.ts`,
               (src) =>
                    afterLast(
                         src,
                         /^export \{ \w+ \} from '\.\/[\w-]+'$/,
                         `export { ${s.ns} } from './${s.textsFile}'`,
                    ),
               'export the texts',
          )
     }
     patches.edit(
          'src/i18n/en/index.ts',
          (src) =>
               afterLast(
                    src,
                    /^export type \{ \w+ \} from '\.\/[\w-]+'$/,
                    `export type { ${s.Content} } from './${s.textsFile}'`,
               ),
          'export the text type',
     )
     patches.edit(
          'src/i18n/messages.ts',
          (src) => beforeFirst(src, "} from './en'", `     ${s.Content},`),
          'export the text type',
     )
     patches.edit(
          'src/shared/config/app-routes.ts',
          (src) =>
               beforeFirst(
                    src,
                    '} as const',
                    `     /** ${s.PluralText} (${s.module} module) */\n     ${s.routeKey}: '${s.route}',`,
               ),
          'add the route',
     )
}

/* ───────── Writing ───────── */

export function writeAll(
     files: Record<string, string>,
     patches: Patches,
     opts: { types: boolean },
) {
     for (const [path, content] of Object.entries(files)) {
          mkdirSync(dirname(rel(path)), { recursive: true })
          writeFileSync(rel(path), content)
     }
     patches.apply()
     const touched = [...Object.keys(files), ...patches.paths()]
     execFileSync('yarn', ['-s', 'prettier', '--write', ...touched], { cwd: ROOT, stdio: 'ignore' })
     console.log('\n✓ Files written and formatted (Prettier).')
     if (opts.types) {
          console.log('… payload generate:types')
          execFileSync('yarn', ['-s', 'generate:types'], { cwd: ROOT, stdio: 'inherit' })
     }
}

export function listPlan(title: string, files: Record<string, string>, patches: Patches) {
     console.log(`\n${title}\n`)
     for (const path of Object.keys(files)) console.log(`  + ${path}`)
     for (const path of patches.paths()) console.log(`  ~ ${path}`)
}

export function nextSteps(s: Slice, migrationName: string, extra: string[] = []) {
     return [
          `Migration (CI fails without it):   yarn payload migrate:create ${migrationName}`,
          '   (check it sorts last in src/migrations/ — never edit a migration once it is pushed)',
          `Sidebar link: an href in src/modules/workspace/shell/nav.ts → APP_ROUTES.${s.routeKey}`,
          '   (a new item also needs its id in NAV_ITEMS and a label in the workspace texts)',
          ...extra,
          `Translate src/i18n/km/${s.textsFile}.ts and src/i18n/zh/${s.textsFile}.ts (still English)`,
          'Check:  yarn typecheck && yarn lint && yarn test:unit',
          `Open http://localhost:3000${s.route}`,
     ]
          .map((line) => (line.startsWith('   ') ? `     ${line}` : `  • ${line}`))
          .join('\n')
}

/* ───────── Templates of one slice ───────── */

export function sliceFiles(s: Slice, opts: { writeErrors: boolean }): Record<string, string> {
     const M = s.moduleDir
     const C = `${M}/collections/${s.plural}`
     const P = `${M}/${s.plural}`
     const files: Record<string, string> = {}

     files[`${C}/constants.ts`] =
          `/** ${s.EntityText} limits and values — used by the collection, validation and forms. Plain data. */
export const ${s.ENTITY}_LIMITS = { name: 80 } as const

/** active = in use · archived = kept for history, hidden from lists */
export const ${s.ENTITY}_STATUSES = ['active', 'archived'] as const
export type ${s.Entity}Status = (typeof ${s.ENTITY}_STATUSES)[number]
`

     files[`${C}/collection.ts`] = `import type { CollectionConfig } from 'payload'

import {
     ADMIN_GROUPS,
     requireTenantManager,
     tenantManagers,
     tenantManagersCreate,
     tenantMembers,
} from '@/modules/core/payload'

import { ${s.ENTITY}_LIMITS, ${s.ENTITY}_STATUSES } from './constants'

/**
 * ${s.PluralText} (${s.module} module). Organization-scoped: the multi-tenant plugin adds \`tenant\`
 * (../index.ts → tenant scope). Access rules only from @/modules/core (ARCHITECTURE rule 6);
 * limits from constants.ts, so the form and the database can't drift.
 */
export const ${s.Plural}: CollectionConfig = {
     slug: '${s.plural}',
     typescript: { interface: '${s.Entity}' },
     admin: {
          group: ADMIN_GROUPS.restaurant,
          useAsTitle: 'name',
          defaultColumns: ['name', 'status', 'tenant'],
     },
     access: {
          read: tenantMembers,
          create: tenantManagersCreate,
          update: tenantManagers,
          delete: tenantManagers,
     },
     hooks: { beforeChange: [requireTenantManager] },
     fields: [
          { name: 'name', type: 'text', required: true, maxLength: ${s.ENTITY}_LIMITS.name },
          {
               name: 'status',
               type: 'select',
               defaultValue: 'active',
               options: [...${s.ENTITY}_STATUSES],
               index: true,
          },
     ],
}
`

     if (opts.writeErrors) {
          files[`${M}/validation/${s.errorsFile}.ts`] = `/**
 * Error codes of ${s.errorsFile === 'errors' ? `the ${s.module} module` : `${s.pluralWords} (${s.module} module)`}. Zod schemas and collection hooks use
 * these codes as their message — never English text; \`src/i18n/<lang>/${s.textsFile}.ts → errors\`
 * translates each one.
 */
import { createValidator, type FormState } from '@/shared/lib/validation'

export const ${s.CODES} = ['required', 'tooLong', 'generic'] as const
export type ${s.Code} = (typeof ${s.CODES})[number]

/** Is this text one of our codes? (errors thrown by collection hooks carry a code) */
export const ${s.isCode} = (value: unknown): value is ${s.Code} =>
     ${s.CODES}.some((code) => code === value)

/** Validate a schema → \`{ ok, data }\` or \`{ ok: false, fieldErrors }\`. */
export const validate = createValidator<${s.Code}>()

/** What the server actions return. */
export type ${s.FormState}<F extends string> = FormState<F, ${s.Code}>
`
     }

     files[`${M}/validation/${s.entity}.schema.ts`] =
          `/** Add a ${s.entityWords} — Zod schema shared by the form and the server action. */
import { z } from 'zod'

import { requiredText, type SchemaField } from '@/shared/lib/validation'

import { ${s.ENTITY}_LIMITS } from '../collections/${s.plural}/constants'

export const ${s.entityCamel}Schema = z.object({
     name: requiredText(${s.ENTITY}_LIMITS.name),
})

export type ${s.Entity}Field = SchemaField<typeof ${s.entityCamel}Schema>
export type ${s.Entity}Input = z.output<typeof ${s.entityCamel}Schema>

/** Field order on screen (the first invalid one gets focus) */
export const ${s.ENTITY}_FIELDS: readonly ${s.Entity}Field[] = ['name']
`

     files[`${M}/validation/${s.entity}.schema.test.ts`] =
          `import { describe, expect, it } from 'vitest'

import { ${s.ENTITY}_LIMITS } from '../collections/${s.plural}/constants'
import { validate } from './${s.errorsFile}'
import { ${s.entityCamel}Schema } from './${s.entity}.schema'

describe('${s.entityWords} form', () => {
     it('accepts a name (trimmed)', () => {
          const result = validate(${s.entityCamel}Schema, { name: '  Hello   world ' })
          expect(result.ok && result.data.name).toBe('Hello world')
     })
     it('needs a name, not too long', () => {
          expect(validate(${s.entityCamel}Schema, { name: ' ' })).toEqual({
               ok: false,
               fieldErrors: { name: 'required' },
          })
          expect(
               validate(${s.entityCamel}Schema, { name: 'x'.repeat(${s.ENTITY}_LIMITS.name + 1) }),
          ).toEqual({ ok: false, fieldErrors: { name: 'tooLong' } })
     })
})
`

     files[`${M}/${s.types}${s.types === 'types' ? '/index' : ''}.ts`] = `/**
 * ${s.PluralText} types in one place — DERIVED only, never hand-written copies (docs/ARCHITECTURE.md,
 * "Type safety"). Database shapes come from payload-types.ts (generated), values from the
 * collection's constants.ts, form types from validation/.
 */
import type { ${s.Entity} } from '@/payload-types'

/** Database: one ${s.entityWords} */
export type { ${s.Entity} }

/** Allowed values */
export type { ${s.Entity}Status } from '../collections/${s.plural}/constants'

/** Errors and form results */
export type { ${s.Code}, ${s.FormState} } from '../validation/${s.errorsFile}'

/** Forms: field names (input) and clean data (after Zod) */
export type { ${s.Entity}Field, ${s.Entity}Input } from '../validation/${s.entity}.schema'

/** Screens: a row of the ${s.route} list */
export type ${s.Entity}Row = Pick<${s.Entity}, 'id' | 'name' | 'status'>
`

     files[`${P}/data.ts`] = `import 'server-only'

import type { Payload } from 'payload'

import type { OrgContext } from '@/modules/tenancy'

import type { ${s.Entity}Row } from '../${s.types}'

/**
 * The organization's ${s.pluralWords}, newest first — read as the signed-in user (access rules
 * apply) and filtered by tenant explicitly (Module 14 §5.2).
 */
export async function load${s.Plural}(
     payload: Payload,
     user: OrgContext['user'],
     organizationId: number,
): Promise<${s.Entity}Row[]> {
     const { docs } = await payload.find({
          collection: '${s.plural}',
          where: { tenant: { equals: organizationId }, status: { not_equals: 'archived' } },
          sort: '-createdAt',
          pagination: false,
          depth: 0,
          user,
          overrideAccess: false,
     })
     return docs.map(({ id, name, status }) => ({ id, name, status }))
}
`

     files[`${P}/page.tsx`] = `import type { Metadata } from 'next'

import { TranslationsProvider } from '@/i18n/provider'
import { getTranslations } from '@/i18n/server'
import { getOrgContext } from '@/modules/tenancy'

import { ${s.Plural}Workspace } from './components/${s.plural}-workspace'
import { load${s.Plural} } from './data'

export async function ${s.pluralCamel}Metadata(): Promise<Metadata> {
     const { m } = await getTranslations('${s.ns}')
     return { title: m.meta.title }
}

/** ${s.route} — the organization's ${s.pluralWords}: list, add, delete. */
export async function ${s.Plural}Page() {
     const { payload, user, organization, canEdit } = await getOrgContext()
     const rows = await load${s.Plural}(payload, user, organization.id)
     return (
          <TranslationsProvider namespaces={['${s.ns}']}>
               <${s.Plural}Workspace rows={rows} canEdit={canEdit} />
          </TranslationsProvider>
     )
}
`

     files[`${P}/${s.entity}/actions.ts`] = `'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'

import { getOrgContext } from '@/modules/tenancy'
import { APP_ROUTES } from '@/shared/config/app-routes'
import { formValues } from '@/shared/lib/validation'

import { type ${s.Code}, type ${s.FormState}, validate } from '../../validation/${s.errorsFile}'
import { type ${s.Entity}Field, ${s.entityCamel}Schema } from '../../validation/${s.entity}.schema'

/** Add a ${s.entityWords}. Owner / admin only; the same Zod schema as the form. */
export async function save${s.Entity}(
     _prev: ${s.FormState}<${s.Entity}Field>,
     formData: FormData,
): Promise<${s.FormState}<${s.Entity}Field>> {
     const { payload, user, organization, canEdit } = await getOrgContext()
     if (!canEdit) return { status: 'error', formError: 'generic' }

     const result = validate(${s.entityCamel}Schema, formValues(formData))
     if (!result.ok) return { status: 'error', fieldErrors: result.fieldErrors }
     try {
          await payload.create({
               collection: '${s.plural}',
               data: { ...result.data, tenant: organization.id },
               user,
               overrideAccess: false,
          })
     } catch (error) {
          payload.logger.error({ err: error, msg: '${s.PluralText}: saving failed' })
          return { status: 'error', formError: 'generic' }
     }
     revalidatePath(APP_ROUTES.${s.routeKey})
     return { status: 'idle' }
}

export type Delete${s.Entity}Result = { ok: true } | { ok: false; error: ${s.Code} }

/** Delete a ${s.entityWords} of this organization. Owner / admin only. */
export async function delete${s.Entity}(rawId: unknown): Promise<Delete${s.Entity}Result> {
     const { payload, user, organization, canEdit } = await getOrgContext()
     const id = z.number().int().positive().safeParse(rawId)
     if (!canEdit || !id.success) return { ok: false, error: 'generic' }
     try {
          await payload.delete({
               collection: '${s.plural}',
               where: { id: { equals: id.data }, tenant: { equals: organization.id } },
               user,
               overrideAccess: false,
          })
     } catch (error) {
          payload.logger.error({ err: error, msg: '${s.PluralText}: deleting failed' })
          return { ok: false, error: 'generic' }
     }
     revalidatePath(APP_ROUTES.${s.routeKey})
     return { ok: true }
}
`

     files[`${P}/${s.entity}/form.tsx`] = `'use client'

import { useTranslations } from '@/i18n/client'
import { Field, inputClass } from '@/shared/components/form'
import { TokScanFormModal } from '@/shared/components/tok-scan-modal'
import { formValues } from '@/shared/lib/validation'

import { ${s.ENTITY}_LIMITS } from '../../collections/${s.plural}/constants'
import { validate } from '../../validation/${s.errorsFile}'
import { ${s.ENTITY}_FIELDS, ${s.entityCamel}Schema } from '../../validation/${s.entity}.schema'
import { save${s.Entity} } from './actions'

/** Add a ${s.entityWords} — the standard form drawer (right). */
export function ${s.Entity}FormModal({
     isOpen,
     onOpenChange,
}: {
     isOpen: boolean
     onOpenChange: (open: boolean) => void
}) {
     const { m } = useTranslations('${s.ns}')
     const copy = m.form

     return (
          <TokScanFormModal
               title={copy.addTitle}
               isOpen={isOpen}
               onOpenChange={onOpenChange}
               action={save${s.Entity}}
               validate={(data) => validate(${s.entityCamel}Schema, formValues(data))}
               fields={${s.ENTITY}_FIELDS}
               submitLabel={copy.save}
               pendingLabel={copy.saving}
               errorText={(code) => m.errors[code]}
          >
               {(form) => (
                    <div className="space-y-4 pb-2">
                         <Field id={form.id('name')} label={copy.name} error={form.error('name')} required>
                              <input
                                   {...form.fieldProps('name')}
                                   required
                                   autoFocus
                                   maxLength={${s.ENTITY}_LIMITS.name}
                                   onChange={() => form.clearError('name')}
                                   className={inputClass}
                              />
                         </Field>
                    </div>
               )}
          </TokScanFormModal>
     )
}
`

     files[`${P}/components/${s.plural}-workspace.tsx`] = `'use client'

import { Plus, Trash2 } from 'lucide-react'
import { useState, useTransition } from 'react'
import { Button } from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { TokScanConfirmModal } from '@/shared/components/tok-scan-modal'
import { toast } from '@/shared/components/toast'
import { interpolate } from '@/shared/i18n/format'

import type { ${s.Entity}Row } from '../../${s.types}'
import { delete${s.Entity} } from '../${s.entity}/actions'
import { ${s.Entity}FormModal } from '../${s.entity}/form'

/** The ${s.route} page: the list, "Add" (drawer) and delete (confirm). Owner / admin edit. */
export function ${s.Plural}Workspace({ rows, canEdit }: { rows: ${s.Entity}Row[]; canEdit: boolean }) {
     const { m } = useTranslations('${s.ns}')
     const common = useTranslations('common').m
     const [adding, setAdding] = useState(false)
     const [pending, startTransition] = useTransition()

     return (
          <div className="space-y-4">
               <div className="flex flex-wrap items-center gap-3">
                    <p className="min-w-0 flex-1 text-sm text-ink-2">{m.intro}</p>
                    {canEdit && (
                         <button
                              type="button"
                              onClick={() => setAdding(true)}
                              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-700 px-4 text-sm font-semibold text-white hover:bg-brand-800"
                         >
                              <Plus aria-hidden className="size-4" />
                              {m.list.add}
                         </button>
                    )}
               </div>

               {rows.length === 0 ? (
                    <p className="rounded-2xl border border-dashed border-line bg-white p-8 text-center text-sm text-ink-2">
                         {m.list.empty}
                    </p>
               ) : (
                    <ul className="divide-y divide-line rounded-2xl border border-line bg-white">
                         {rows.map((row) => (
                              <li key={row.id} className="flex items-center gap-3 px-4 py-3">
                                   <span className="min-w-0 flex-1 truncate text-sm font-medium text-ink">
                                        {row.name}
                                   </span>
                                   <span className="rounded-full bg-paper px-2 py-0.5 text-xs font-semibold text-ink-2">
                                        {m.list.status[row.status ?? 'active']}
                                   </span>
                                   {canEdit && (
                                        <TokScanConfirmModal
                                             title={interpolate(m.list.deleteTitle, { name: row.name })}
                                             description={m.list.deleteBody}
                                             trigger={
                                                  <Button
                                                       aria-label={[m.list.delete, row.name].join(' · ')}
                                                       className="flex size-8 cursor-pointer items-center justify-center rounded-lg text-ink-3 outline-none hover:bg-paper hover:text-error data-focus-visible:ring-3 data-focus-visible:ring-brand-300"
                                                  >
                                                       <Trash2 aria-hidden className="size-4" />
                                                  </Button>
                                             }
                                             actions={(close) => (
                                                  <>
                                                       <button
                                                            type="button"
                                                            onClick={close}
                                                            className="h-11 rounded-xl border border-line px-5 text-sm font-semibold text-ink hover:bg-paper"
                                                       >
                                                            {common.actions.cancel}
                                                       </button>
                                                       <button
                                                            type="button"
                                                            disabled={pending}
                                                            onClick={() =>
                                                                 startTransition(async () => {
                                                                      const result = await delete${s.Entity}(row.id)
                                                                      if (result.ok) toast.success(common.toast.deleted)
                                                                      else toast.error(m.errors[result.error])
                                                                      close()
                                                                 })
                                                            }
                                                            className="h-11 rounded-xl bg-error px-5 text-sm font-semibold text-white hover:bg-error/90 disabled:opacity-60"
                                                       >
                                                            {m.list.delete}
                                                       </button>
                                                  </>
                                             )}
                                        />
                                   )}
                              </li>
                         ))}
                    </ul>
               )}

               <${s.Entity}FormModal isOpen={adding} onOpenChange={setAdding} />
          </div>
     )
}
`

     for (const lang of ['en', 'km', 'zh'] as const) {
          files[`src/i18n/${lang}/${s.textsFile}.ts`] = texts(s, lang)
     }

     files[`${s.routeDir}/page.tsx`] =
          `import { ${s.Plural}Page, ${s.pluralCamel}Metadata } from '@/modules/${s.module}'

export const generateMetadata = ${s.pluralCamel}Metadata

export default ${s.Plural}Page
`
     return files
}

function texts(s: Slice, lang: 'en' | 'km' | 'zh') {
     const en = lang === 'en'
     const head = en
          ? `/** English — the source of truth for ${s.pluralWords} (${s.module} module): km and zh must match it. */
import type { ${s.Code}, ${s.Entity}Status } from '@/modules/${s.module}'

export const ${s.ns} = {`
          : `/**
 * ${lang === 'km' ? 'Khmer' : 'Chinese'} texts of ${s.pluralWords} (${s.module} module).
 * TODO(translate): still English (generated by \`yarn make\`) — needs a native speaker.
 */
import type { ${s.Content} } from '../en/${s.textsFile}'

export const ${s.ns}: ${s.Content} = {`
     const typed = (suffix: string) => (en ? suffix : '')
     return `${head}
     meta: { title: '${s.PluralText}' },
     intro: 'Every ${s.entityWords} of your restaurant, in one place.',
     list: {
          add: 'Add ${s.entityWords}',
          empty: 'No ${s.pluralWords} yet.',
          delete: 'Delete',
          /** \`{name}\` */
          deleteTitle: 'Delete “{name}”?',
          deleteBody: 'This can’t be undone.',
          status: { active: 'Active', archived: 'Archived' }${typed(` satisfies Record<${s.Entity}Status, string>`)},
     },
     form: {
          addTitle: 'Add ${s.entityWords}',
          name: 'Name',
          save: 'Save',
          saving: 'Saving…',
     },
     errors: {
          required: 'Please fill this in.',
          tooLong: 'This is too long.',
          generic: 'Something went wrong. Please try again.',
     }${typed(` satisfies Record<${s.Code}, string>`)},
}
${en ? `\nexport type ${s.Content} = typeof ${s.ns}\n` : ''}`
}
