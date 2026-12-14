import { after } from 'next/server'

/**
 * Work that must never hold up (or break) what triggered it — e.g. a Telegram alert after a bill
 * is paid: run after the response with Next's `after` (kept alive for the route's max duration),
 * else (no request: a script, a test) started now without waiting. Its own errors are its own:
 * the task should catch and log them.
 */
export function inBackground(task: () => Promise<unknown>) {
     const run = () => task().catch(() => undefined)
     try {
          after(run)
     } catch {
          void run()
     }
}
