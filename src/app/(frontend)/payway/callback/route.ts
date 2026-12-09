// POST /payway/callback — ABA PayWay confirms a guest's payment (Module 4; whitelisted at ABA)
// GET answers 200 too: a browser or ABA testing the URL sees it is live (nothing is read or changed)
export { abaCallback as POST, abaCallbackAlive as GET } from '@/modules/billing'
