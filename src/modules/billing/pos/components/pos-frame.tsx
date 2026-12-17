'use client'

import { ChevronDown, ChevronUp, ClipboardList, Maximize2, Minimize2 } from 'lucide-react'
import Link from 'next/link'
import {
     type CSSProperties,
     type ReactNode,
     useEffect,
     useRef,
     useState,
     useSyncExternalStore,
} from 'react'

import { useTranslations } from '@/i18n/client'

import { CustomerDisplayButton } from '../../display/components/display-pairing'
import { PrinterButton } from './printer-button'

const HIDDEN_KEY = 'tok-scan:pos:tables-hidden'

/** "Hide tables", per device: kept in localStorage, shared by every open POS tab */
const hiddenListeners = new Set<() => void>()
function subscribeHidden(onChange: () => void) {
     hiddenListeners.add(onChange)
     window.addEventListener('storage', onChange)
     return () => {
          hiddenListeners.delete(onChange)
          window.removeEventListener('storage', onChange)
     }
}
function setTablesHidden(hidden: boolean) {
     localStorage.setItem(HIDDEN_KEY, hidden ? '1' : '0')
     hiddenListeners.forEach((listener) => listener())
}

function subscribeFullScreen(onChange: () => void) {
     document.addEventListener('fullscreenchange', onChange)
     return () => document.removeEventListener('fullscreenchange', onChange)
}
const never = () => () => undefined

const TOOL =
     'inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 text-xs font-semibold text-ink hover:bg-paper'
/** A tool's name: read aloud always, shown once the tools' row is wide enough (80 rem) */
const TOOL_LABEL = 'sr-only @min-[80rem]:not-sr-only'

/**
 * The POS page frame: the top (one row with `tabs` and the tools — `summary` there too while the
 * tables are folded away — then `notice` and `panel`: cash drawer + tables strip) stays at the top
 * while the dishes scroll (decided 2026-12-17: tools beside the tabs, to give the ticket the room). **Orders** opens today's orders
 * from the right (Open bill, Receipt). **Printer**: print on this device or not, a test page.
 * **Hide tables** folds the panel
 * away to give the dishes the room (remembered on this device); **Full screen** hides the
 * browser's own bars. The top's height is shared as `--register-top`, so the register's search,
 * categories and ticket stick just under it (it changes as tables open and close, or fold away);
 * `--register-above` is how far down the page it starts, so on a computer the menu and the ticket
 * fill the rest of the screen exactly and the page itself doesn't scroll.
 */
export function PosFrame({
     tabs,
     notice,
     summary,
     panel,
     ordersHref,
     tablesOn = true,
     children,
}: {
     tabs: ReactNode
     /** Under the tabs: the offline keeper (no internet, sales waiting to be sent) */
     notice?: ReactNode
     /** Opens today's orders from the right (`panel=orders`) */
     ordersHref: string
     /** Tables off (Settings → Kitchen & service): "Hide open sales", not "Hide tables" */
     tablesOn?: boolean
     /** "Tables · 10 open · 1 to pay" */
     summary: ReactNode
     /** The cash drawer and the tables strip: the part that folds away */
     panel: ReactNode
     children: ReactNode
}) {
     const copy = useTranslations('billing').m.pos
     const ref = useRef<HTMLDivElement>(null)
     const [height, setHeight] = useState(0)
     // How far down the page the frame starts (the app's top bar, the page padding)
     const [above, setAbove] = useState(0)
     // The server can't know this device's choice or the browser: shown, no full screen, at first
     const hidden = useSyncExternalStore(
          subscribeHidden,
          () => localStorage.getItem(HIDDEN_KEY) === '1',
          () => false,
     )
     const canFull = useSyncExternalStore(
          never,
          () => Boolean(document.fullscreenEnabled),
          () => false,
     )
     const full = useSyncExternalStore(
          subscribeFullScreen,
          () => Boolean(document.fullscreenElement),
          () => false,
     )

     useEffect(() => {
          const el = ref.current
          if (!el) return
          const measure = () => {
               setHeight(el.offsetHeight)
               const frame = el.parentElement
               if (frame) setAbove(frame.getBoundingClientRect().top + window.scrollY)
          }
          const observer = new ResizeObserver(measure)
          observer.observe(el)
          window.addEventListener('resize', measure)
          return () => {
               observer.disconnect()
               window.removeEventListener('resize', measure)
          }
     }, [])

     const toggleHidden = () => setTablesHidden(!hidden)
     const foldLabel = tablesOn
          ? hidden
               ? copy.showTables
               : copy.hideTables
          : hidden
            ? copy.showSales
            : copy.hideSales
     const toggleFull = () => {
          if (document.fullscreenElement) void document.exitFullscreen()
          else void document.documentElement.requestFullscreen().catch(() => undefined)
     }

     return (
          <div
               style={
                    {
                         '--register-top': `${height}px`,
                         '--register-above': `${above}px`,
                    } as CSSProperties
               }
               className="space-y-4"
          >
               <div
                    ref={ref}
                    // Under the phone header (3.5 rem); at the very top on a desktop
                    className="sticky top-14 z-30 -mx-4 space-y-3 bg-paper px-4 pb-3 sm:-mx-6 sm:px-6 lg:top-0"
               >
                    {/* One row: the counter's tabs, then the tools (their names show when the
                        row is wide enough; icons alone otherwise, named on hover) */}
                    <div className="@container flex items-end gap-2 border-b border-line">
                         <div className="min-w-0 flex-1">{tabs}</div>
                         <div className="flex shrink-0 items-center gap-1.5 pb-1.5">
                              {hidden && (
                                   // Tables folded away: how many are open, still in sight
                                   <div className="mr-1 hidden max-w-56 truncate @min-[60rem]:block">
                                        {summary}
                                   </div>
                              )}
                              <Link
                                   href={ordersHref}
                                   scroll={false}
                                   title={copy.orders.button}
                                   className={TOOL}
                              >
                                   <ClipboardList aria-hidden className="size-4" />
                                   <span className={TOOL_LABEL}>{copy.orders.button}</span>
                              </Link>
                              <button
                                   type="button"
                                   aria-expanded={!hidden}
                                   aria-controls="pos-panel"
                                   onClick={toggleHidden}
                                   title={foldLabel}
                                   className={TOOL}
                              >
                                   {hidden ? (
                                        <ChevronDown aria-hidden className="size-4" />
                                   ) : (
                                        <ChevronUp aria-hidden className="size-4" />
                                   )}
                                   <span className={TOOL_LABEL}>{foldLabel}</span>
                              </button>
                              <PrinterButton className={TOOL} labelClassName={TOOL_LABEL} />
                              <CustomerDisplayButton className={TOOL} labelClassName={TOOL_LABEL} />
                              {canFull && (
                                   <button
                                        type="button"
                                        aria-pressed={full}
                                        onClick={toggleFull}
                                        title={full ? copy.exitFullScreen : copy.fullScreen}
                                        className={TOOL}
                                   >
                                        {full ? (
                                             <Minimize2 aria-hidden className="size-4" />
                                        ) : (
                                             <Maximize2 aria-hidden className="size-4" />
                                        )}
                                        <span className={TOOL_LABEL}>
                                             {full ? copy.exitFullScreen : copy.fullScreen}
                                        </span>
                                   </button>
                              )}
                         </div>
                    </div>
                    {notice}
                    <div id="pos-panel" hidden={hidden} className="space-y-3">
                         {panel}
                    </div>
               </div>
               {children}
          </div>
     )
}
