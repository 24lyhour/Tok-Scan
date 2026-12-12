/**
 * The pretend card form of the LOCAL FAKE BANK (ABA_FAKE=1, never in production): it stands in for
 * ABA's own card page so the whole card flow can be seen locally. Real card numbers are only ever
 * typed on ABA's page (ABA's web checkout); these rules check a test card's shape in the browser
 * and nothing typed is sent to tok-scan's server — only the outcome (and the type + last 4 digits).
 */

/** Declined by the fake bank (as ABA's sandbox test cards do), every other valid number approved */
export const TEST_CARD_DECLINED = '4000000000000002'
/** The fake bank's 3-D Secure code */
export const TEST_OTP = '123456'

export type TestCardType = 'Visa' | 'Mastercard' | 'UnionPay' | 'JCB'

export const cardDigits = (value: string) => value.replace(/\D/g, '')

/** "4242424242424242" → "4242 4242 4242 4242" (as typed) */
export const groupCardNumber = (value: string) =>
     cardDigits(value)
          .slice(0, 19)
          .replace(/(\d{4})(?=\d)/g, '$1 ')

/** The Luhn check every card number passes */
export function luhnValid(digits: string): boolean {
     if (!/^\d{12,19}$/.test(digits)) return false
     let sum = 0
     for (let i = 0; i < digits.length; i++) {
          let d = Number(digits[digits.length - 1 - i])
          if (i % 2 === 1) {
               d *= 2
               if (d > 9) d -= 9
          }
          sum += d
     }
     return sum % 10 === 0
}

/** The scheme, from the number's first digits (the four ABA takes) */
export function cardType(digits: string): TestCardType | null {
     if (/^4/.test(digits)) return 'Visa'
     if (/^(5[1-5]|2[2-7])/.test(digits)) return 'Mastercard'
     if (/^62/.test(digits)) return 'UnionPay'
     if (/^35/.test(digits)) return 'JCB'
     return null
}

/** "MM/YY", this month or later */
export function expiryValid(value: string, now: Date): boolean {
     const m = /^(\d{2})\s*\/\s*(\d{2})$/.exec(value.trim())
     if (!m) return false
     const month = Number(m[1])
     const year = 2000 + Number(m[2])
     if (month < 1 || month > 12) return false
     return year * 12 + month >= now.getFullYear() * 12 + now.getMonth() + 1
}

export type TestCardField = 'number' | 'expiry' | 'cvv' | 'name'

/** What is wrong with the test card, field by field (empty = fine) */
export function checkTestCard(
     card: { number: string; expiry: string; cvv: string; name: string },
     now: Date,
): Partial<Record<TestCardField, 'number' | 'expiry' | 'cvv' | 'name'>> {
     const digits = cardDigits(card.number)
     const errors: Partial<Record<TestCardField, 'number' | 'expiry' | 'cvv' | 'name'>> = {}
     if (!luhnValid(digits) || !cardType(digits)) errors.number = 'number'
     if (!expiryValid(card.expiry, now)) errors.expiry = 'expiry'
     if (!/^\d{3,4}$/.test(card.cvv.trim())) errors.cvv = 'cvv'
     if (!card.name.trim()) errors.name = 'name'
     return errors
}
