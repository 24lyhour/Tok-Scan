/** A record id sent by a form or a button (hidden input / action argument). */
import { z } from 'zod'

export const idSchema = z.coerce.number().int().positive()

/** Optional id: missing or blank = "create a new one" */
export const optionalIdSchema = z.preprocess(
     (v) => (v === '' || v == null ? undefined : v),
     idSchema.optional(),
)
