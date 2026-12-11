/**
 * What the daily job (/cron/exchange-rate) does, by hand: rates scheduled for today become each
 * branch's saved rate, and branches on Automatic get today's market rate (Manual: not touched).
 *
 *   yarn rate:refresh
 *
 * Works on any database (local or production): it prints which one first. Safe to run again.
 */
import config from '@payload-config'
import { getPayload } from 'payload'

import { refreshAutoRates } from '../server/market-rate'
import { syncAllRates } from '../server/rates'

const host = (() => {
     try {
          return new URL(process.env.DATABASE_URL ?? '').hostname
     } catch {
          return 'unknown'
     }
})()
console.log(`Database: ${host}`)

const payload = await getPayload({ config })
const scheduled = await syncAllRates(payload)
console.log(`Rates scheduled for today now in use: ${scheduled} branch(es)`)
const result = await refreshAutoRates(payload)
console.log(
     result.ok
          ? `Market rate 1 USD = ${result.rate} KHR — ${result.updated} branch(es) on Automatic updated`
          : 'The rate source could not be reached: every branch keeps its last rate',
)
process.exit(result.ok ? 0 : 1)
