import { Check, Minus, ShieldCheck } from 'lucide-react'

import type { StaffContent } from '@/i18n/en/staff'
import {
     PERMISSION_MATRIX,
     PERMISSIONS,
     SENSITIVE_PERMISSIONS,
     STAFF_ROLES,
     type StaffRole,
     type WorkRole,
} from '@/modules/core'

const COLUMNS: readonly WorkRole[] = ['admin', ...STAFF_ROLES]

/**
 * Roles & permissions (guide p.17) — read-only: drawn from the matrix the app enforces
 * (core/staff-permissions.ts), with how many active staff of this branch hold each role.
 */
export function PermissionsCard({
     m,
     counts,
     format,
}: {
     m: StaffContent
     /** Active staff per role */
     counts: Record<StaffRole, number>
     /** "2 staff" in the reader's digits */
     format: (count: number) => string
}) {
     const copy = m.permissions
     const roleName = (role: WorkRole) => (role === 'admin' ? m.admin : m.roles[role])
     return (
          <section
               aria-labelledby="staff-permissions"
               className="min-w-0 overflow-hidden rounded-2xl border border-line bg-white"
          >
               <header className="px-4 pt-4 pb-3">
                    <h2 id="staff-permissions" className="font-semibold text-ink">
                         {copy.title}
                    </h2>
                    <p className="text-sm text-ink-3">{copy.intro}</p>
               </header>
               <div className="overflow-x-auto">
                    <table className="w-full min-w-136 text-sm">
                         <thead>
                              <tr className="border-y border-line bg-paper/60 text-[0.6875rem] font-semibold tracking-[0.08em] text-ink-3 uppercase">
                                   <th scope="col" className="px-4 py-2.5 text-left">
                                        {copy.permission}
                                   </th>
                                   {COLUMNS.map((role) => (
                                        <th
                                             key={role}
                                             scope="col"
                                             className="px-2 py-2.5 text-center"
                                        >
                                             <span className="block">{roleName(role)}</span>
                                             <span
                                                  className={
                                                       role !== 'admin' && counts[role] > 0
                                                            ? 'block text-[0.625rem] font-semibold tracking-normal text-brand-700 normal-case'
                                                            : 'block text-[0.625rem] font-medium tracking-normal text-ink-3 normal-case'
                                                  }
                                             >
                                                  {role === 'admin'
                                                       ? m.permissions.owner
                                                       : format(counts[role])}
                                             </span>
                                        </th>
                                   ))}
                              </tr>
                         </thead>
                         <tbody>
                              {PERMISSIONS.map((p) => (
                                   <tr key={p} className="border-b border-line last:border-0">
                                        <th
                                             scope="row"
                                             className="px-4 py-2 text-left font-medium text-ink"
                                        >
                                             <span className="inline-flex items-center gap-1.5">
                                                  {copy.rows[p]}
                                                  {SENSITIVE_PERMISSIONS.includes(p) && (
                                                       <ShieldCheck
                                                            aria-label={copy.sensitive}
                                                            className="size-3.5 text-saffron-600"
                                                       />
                                                  )}
                                             </span>
                                        </th>
                                        {COLUMNS.map((role) =>
                                             PERMISSION_MATRIX[p].includes(role) ? (
                                                  <td key={role} className="px-2 py-2 text-center">
                                                       <Check
                                                            aria-label={copy.yes}
                                                            className="mx-auto size-4 text-success"
                                                       />
                                                  </td>
                                             ) : (
                                                  <td key={role} className="px-2 py-2 text-center">
                                                       <Minus
                                                            aria-label={copy.no}
                                                            className="mx-auto size-4 text-ink-3/60"
                                                       />
                                                  </td>
                                             ),
                                        )}
                                   </tr>
                              ))}
                         </tbody>
                    </table>
               </div>
               <p className="border-t border-line px-4 py-2.5 text-xs text-ink-3">{copy.soon}</p>
          </section>
     )
}
