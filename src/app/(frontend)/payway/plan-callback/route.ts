// POST /payway/plan-callback — tok-scan's OWN ABA account confirms a restaurant's plan payment
// (Plan & billing). Separate from /payway/callback (restaurants' guest payments).
export { planAbaCallback as POST, planAbaCallbackAlive as GET } from '@/modules/subscriptions'
