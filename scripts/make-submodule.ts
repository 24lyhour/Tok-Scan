/**
 * `yarn make:submodule` — a new submodule INSIDE an existing module (docs/modules/CLI/cli-create-module.md):
 * its collection, validation, types, a working list / add / delete page and its texts.
 *
 *   yarn make:submodule ordering --entity kitchen-ticket            → src/modules/ordering/kitchen-tickets, /kitchen-tickets
 *   yarn make:submodule billing --entity receipt --route /billing/receipts
 *   yarn make:submodule ordering --entity kitchen-ticket --dry-run  → only lists what it would do
 *
 * The submodule brings its own error codes (validation/<entity>.errors.ts), types (types/<entity>.ts)
 * and texts (src/i18n/<lang>/<module>-<plural>.ts), so the module's existing files are only extended
 * (collections/index.ts, index.ts), never rewritten. Nothing is written when any check fails; it
 * never touches the database.
 */
import {
     afterLast,
     camel,
     checkKebab,
     checkRoute,
     checkSliceFree,
     exists,
     fail,
     listPlan,
     nextSteps,
     parseArgs,
     Patches,
     pluralOf,
     sliceFiles,
     sliceNames,
     wireSlice,
     writeAll,
} from './make/lib'

const args = parseArgs(process.argv.slice(2))
const moduleName = args.positional[0]
const entity = args.option('entity')

if (!moduleName || !entity || args.flag('help')) {
     console.log(`
Usage:  yarn make:submodule <module> --entity <entity> [--plural <plural>] [--route </path>]
                            [--dry-run] [--no-types]

  <module>    an EXISTING module in src/modules, e.g. ordering, billing
  --entity    the new thing, singular, kebab-case, e.g. kitchen-ticket (required)
  --plural    collection slug + page folder (default: <entity> + s / ies)
  --route     page URL (default: /<plural>)
  --dry-run   list what would be created and changed, write nothing
  --no-types  skip \`payload generate:types\` at the end

A new module instead:  yarn make:module <module> --entity <entity>
`)
     process.exit(args.flag('help') ? 0 : 1)
}

const plural = args.option('plural') ?? pluralOf(entity)
const route = args.option('route') ?? `/${plural}`
checkKebab({ module: moduleName, entity, plural })
checkRoute(route)

const s = sliceNames({
     module: moduleName,
     entity,
     plural,
     route,
     textsFile: `${moduleName}-${plural}`,
     errorsFile: `${entity}.errors`,
     errorsStem: entity,
     typesFile: entity,
     routeKey: camel(plural),
})

/* ───────── Checks ───────── */

const M = s.moduleDir
if (!exists(M))
     fail(
          `There is no module "${s.module}" — create it:  yarn make:module ${s.module} --entity ${entity}`,
     )
for (const path of [`${M}/index.ts`, `${M}/collections/index.ts`]) {
     if (!exists(path)) {
          fail(
               `${path} is missing — "${s.module}" has no collections of its own yet. Add collections/index.ts + payload.ts (see docs/ARCHITECTURE.md) first.`,
          )
     }
}
for (const path of [`${M}/validation/${s.errorsFile}.ts`, `${M}/${s.types}.ts`]) {
     if (exists(path)) fail(`${path} already exists.`)
}
checkSliceFree(s)

const files = sliceFiles(s, { writeErrors: true })

/* ───────── Extend the module (whole-line edits, checked) ───────── */

const patches = new Patches()
const collections = `${M}/collections/index.ts`
patches.edit(
     collections,
     (src) =>
          afterLast(
               src,
               /^import .* from '\.\/[\w-]+\/collection'$/,
               `import { ${s.Plural} } from './${s.plural}/collection'`,
          ),
     'import the collection',
)
patches.edit(
     collections,
     (src) =>
          src.replace(
               /^(export const \w+Collections: CollectionConfig\[\] = \[)(.*)\]$/m,
               `$1$2, ${s.Plural}]`,
          ),
     'register the collection',
)
patches.edit(
     collections,
     (src) =>
          src.replace(
               /^(export const \w+TenantScoped = \{ )(.*) \}$/m,
               `$1$2, '${s.plural}': {} }`,
          ),
     'scope it to the organization',
)
patches.edit(
     collections,
     (src) => src.replace(/^export \{ (.*) \}$/m, `export { $1, ${s.Plural} }`),
     'export the collection',
)
patches.edit(
     `${M}/index.ts`,
     (src) =>
          `${src.trimEnd()}\n\n/* ${s.PluralText} (yarn make:submodule) */\nexport * from './collections/${s.plural}/constants'\nexport type * from './${s.types}'\nexport { ${s.Plural}Page, ${s.pluralCamel}Metadata } from './${s.plural}/page'\n`,
     'export the page',
)
wireSlice(patches, s)

/* ───────── Go ───────── */

const dryRun = args.flag('dry-run')
listPlan(
     `${dryRun ? 'Would add' : 'Adding'} submodule "${s.plural}" to "${s.module}" (${s.entity}, ${s.route}):`,
     files,
     patches,
)
if (dryRun) {
     console.log('\nDry run — nothing written.\n')
     process.exit(0)
}
writeAll(files, patches, { types: !args.flag('no-types') })
console.log(`
✓ Submodule "${s.plural}" added to "${s.module}". Next:

${nextSteps(s, `${s.module}_${s.plural}`.replace(/-/g, '_'), [`Describe it in ${M}/README.md`])}
`)
