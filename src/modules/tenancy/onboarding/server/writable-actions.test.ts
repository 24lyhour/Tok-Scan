import { readdirSync, readFileSync } from 'node:fs'
import path from 'node:path'

import { describe, expect, it } from 'vitest'

/**
 * Every server action that works for a restaurant is refused once its plan is locked: it starts
 * from `getWritableOrgContext` (or the menu / tables versions), never the plain getters. Only what
 * stays open while locked uses them.
 */
const MODULES = path.resolve(__dirname, '../../..')

/** Open while locked: paying the plan, ending a shift, staff PIN sign-in, switching outlets */
const OPEN_WHEN_LOCKED = [
     'subscriptions/billing/actions.ts',
     'staff/my-shift/actions.ts',
     'staff/sign-in/actions.ts',
     'workspace/shell/outlet-actions.ts',
]

const UNGUARDED = /\b(getOrgContext|getMenuContext|getTablesContext)\(/

function serverActionFiles(dir: string): string[] {
     return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
          const full = path.join(dir, entry.name)
          if (entry.isDirectory()) return serverActionFiles(full)
          if (!/\.tsx?$/.test(entry.name) || entry.name.includes('.test.')) return []
          const text = readFileSync(full, 'utf8')
          return /^['"]use server['"]/m.test(text) ? [path.relative(MODULES, full)] : []
     })
}

describe('server actions are refused once the plan is locked', () => {
     const files = serverActionFiles(MODULES)

     it('finds the action files', () => {
          expect(files.length).toBeGreaterThan(30)
          for (const open of OPEN_WHEN_LOCKED) expect(files).toContain(open)
     })

     it('no action starts from a getter that ignores the lock', () => {
          const unguarded = files.filter(
               (file) =>
                    !OPEN_WHEN_LOCKED.includes(file) &&
                    UNGUARDED.test(readFileSync(path.join(MODULES, file), 'utf8')),
          )
          expect(unguarded).toEqual([])
     })

     it('outlets: switching stays open, creating one is refused', () => {
          const text = readFileSync(path.join(MODULES, 'workspace/shell/outlet-actions.ts'), 'utf8')
          expect(text).toMatch(/createOutlet[\s\S]*?ownerContext\(\{ writable: true \}\)/)
     })
})
