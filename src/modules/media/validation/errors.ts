/** Media library error codes — translated in `src/i18n/<lang>/common.ts → mediaLibrary.errors`. */
import type { MediaUploadError } from '@/shared/components/media-library'
import { createValidator } from '@/shared/lib/validation'

export const MEDIA_ERROR_CODES = [
     'photoType',
     'photoSize',
     'generic',
] as const satisfies readonly MediaUploadError[]
export type MediaErrorCode = (typeof MEDIA_ERROR_CODES)[number]

export const validate = createValidator<MediaErrorCode>()
