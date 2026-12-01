import type { FieldAccess } from 'payload'

/**
 * Field access for fields only tok-scan's own server code writes (what was ordered, prices, the
 * activity log, step times). The server marks its writes with `context: { serverWrite: true }` —
 * a request through the REST / GraphQL API or the admin can't set request context, so nobody can
 * edit these fields from outside, while staff writes still run with their normal access rules.
 */
export const serverWriteOnly: FieldAccess = ({ req }) => req.context?.serverWrite === true

export const SERVER_WRITE = { serverWrite: true } as const

/** Field `access` for server-only fields */
export const serverOnly = { create: serverWriteOnly, update: serverWriteOnly }
