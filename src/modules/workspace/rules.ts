/**
 * BROWSER-SAFE entry of the workspace module: no server code. Other modules import this; pages
 * import the public entry (`@/modules/workspace`). Inside this module, import relatively.
 */
/** Each plan's badge look (the top bar; the plan receipt) */
export { PLAN_LOOK } from './shell/plan-look'
