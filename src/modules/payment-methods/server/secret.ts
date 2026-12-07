import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'

/**
 * Gateway secrets at rest (decided 2026-12-07): AES-256-GCM with a key derived from
 * PAYLOAD_SECRET — changing PAYLOAD_SECRET makes saved API keys unreadable (re-enter them in
 * Settings → Payments). Stored as `enc:v1:<iv>:<tag>:<data>` (base64url).
 */
const PREFIX = 'enc:v1:'

function key() {
     const secret = process.env.PAYLOAD_SECRET
     if (!secret) throw new Error('PAYLOAD_SECRET is not set')
     return createHash('sha256').update(`tok-scan:payment-methods:${secret}`).digest()
}

export const isEncrypted = (value: string) => value.startsWith(PREFIX)

export function encryptSecret(plain: string): string {
     const iv = randomBytes(12)
     const cipher = createCipheriv('aes-256-gcm', key(), iv)
     const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
     const parts = [iv, cipher.getAuthTag(), data].map((b) => b.toString('base64url'))
     return PREFIX + parts.join(':')
}

/** The plain secret, or null when it can't be read (other PAYLOAD_SECRET, damaged) */
export function decryptSecret(stored: string): string | null {
     if (!isEncrypted(stored)) return null
     const [iv, tag, data] = stored.slice(PREFIX.length).split(':')
     if (!iv || !tag || !data) return null
     try {
          const decipher = createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64url'))
          decipher.setAuthTag(Buffer.from(tag, 'base64url'))
          return Buffer.concat([
               decipher.update(Buffer.from(data, 'base64url')),
               decipher.final(),
          ]).toString('utf8')
     } catch {
          return null
     }
}
