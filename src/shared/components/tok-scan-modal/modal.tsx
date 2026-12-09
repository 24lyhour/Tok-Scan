'use client'

import { X } from 'lucide-react'
import type { ReactElement, ReactNode } from 'react'
import {
     Button,
     Dialog as AriaDialog,
     DialogTrigger,
     Heading,
     Modal,
     ModalOverlay,
} from 'react-aria-components'

import { useTranslations } from '@/i18n/client'
import { cn } from '@/shared/lib/utils'

export type ModalPlacement = 'center' | 'right' | 'left' | 'top' | 'bottom'
export type ModalSize = 'sm' | 'md' | 'lg' | 'xl' | 'full'

/** Width of centred and side modals (from `sm` up; phones always use the full width) */
const WIDTH: Record<'center' | 'side', Record<ModalSize, string>> = {
     center: { sm: '24rem', md: '32rem', lg: '42rem', xl: '56rem', full: 'calc(100vw - 2rem)' },
     /** Drawers: 500 px by default (md) — full screen height */
     side: { sm: '24rem', md: '500px', lg: '36rem', xl: '48rem', full: '100vw' },
}
/** Height of top and bottom sheets */
const SHEET_HEIGHT: Record<ModalSize, string> = {
     sm: '30dvh',
     md: '45dvh',
     lg: '60dvh',
     xl: '80dvh',
     full: '100dvh',
}

const OVERLAY: Record<ModalPlacement, string> = {
     center: 'items-end justify-center sm:items-center sm:p-4',
     right: 'justify-end',
     left: 'justify-start',
     top: 'items-start',
     bottom: 'items-end',
}

/** Backdrop fade per placement — the same time as the panel, so neither is left behind */
const BACKDROP: Record<ModalPlacement, string> = {
     center: 'data-entering:animate-backdrop-in data-exiting:animate-backdrop-out',
     right: 'data-entering:animate-backdrop-in-slow data-exiting:animate-backdrop-out-slow',
     left: 'data-entering:animate-backdrop-in-slow data-exiting:animate-backdrop-out-slow',
     top: 'data-entering:animate-backdrop-in-slow data-exiting:animate-backdrop-out-slow',
     bottom: 'data-entering:animate-backdrop-in-slow data-exiting:animate-backdrop-out-slow',
}

/** Panel open / close time per placement (motion: guide p.28 — dialog 200 ms, sheet 280 ms) */
const DURATION: Record<ModalPlacement, string> = {
     center: 'duration-200',
     right: 'duration-[280ms]',
     left: 'duration-[280ms]',
     top: 'duration-[280ms]',
     bottom: 'duration-[280ms]',
}

/** Shape + slide direction per placement. Drawers and sheets stay solid while they slide (no fade:
 *  a fading panel lets the page show through it). Only the centred card fades. */
const PANEL: Record<ModalPlacement, string> = {
     center: 'max-h-[92dvh] w-full rounded-t-3xl sm:w-(--modal-w) sm:max-w-[calc(100vw-2rem)] sm:rounded-2xl motion-safe:data-entering:slide-in-from-bottom-4 motion-safe:data-entering:fade-in-0 motion-safe:data-exiting:fade-out-0 motion-safe:data-exiting:zoom-out-95',
     right: 'h-(--modal-h) w-full sm:w-(--modal-w) sm:max-w-full sm:rounded-l-3xl motion-safe:data-entering:slide-in-from-right motion-safe:data-exiting:slide-out-to-right',
     left: 'h-(--modal-h) w-full sm:w-(--modal-w) sm:max-w-full sm:rounded-r-3xl motion-safe:data-entering:slide-in-from-left motion-safe:data-exiting:slide-out-to-left',
     top: 'h-(--modal-h) max-h-dvh w-full rounded-b-3xl motion-safe:data-entering:slide-in-from-top motion-safe:data-exiting:slide-out-to-top',
     bottom: 'h-(--modal-h) max-h-dvh w-full rounded-t-3xl motion-safe:data-entering:slide-in-from-bottom motion-safe:data-exiting:slide-out-to-bottom',
}

/** Size, position and dimensions — the same options for every modal, form modal and confirm */
export type ModalLayoutProps = {
     /** Where it appears. center (default): card (phones: bottom sheet) · right / left: side drawer
      *  (phones: full screen) · top / bottom: sheet across the screen */
     placement?: ModalPlacement
     /** Width (center, left, right) or height (top, bottom): sm · md (default) · lg · xl · full */
     size?: ModalSize
     /** Exact width instead of `size`, e.g. "1000px" or "70vw" (never wider than the screen) */
     width?: string
     /** "full" = full screen height · "auto" = as tall as the content · or e.g. "80vh" */
     height?: 'full' | 'auto' | (string & {})
     /** Extra classes for the panel */
     className?: string
     /**
      * Default true: a tap / click outside or Esc does NOT close it — only ✕, Cancel or its own
      * buttons do (nothing typed or chosen is lost by a stray tap). false = closes on a tap outside.
      */
     persistent?: boolean
}

function panelVars(placement: ModalPlacement, size: ModalSize, width?: string, height?: string) {
     const sheet = placement === 'top' || placement === 'bottom'
     const side = placement === 'left' || placement === 'right'
     const h =
          height === 'full'
               ? '100dvh'
               : height === 'auto'
                 ? 'auto'
                 : (height ?? (sheet ? SHEET_HEIGHT[size] : side ? '100dvh' : 'auto'))
     return {
          '--modal-w': width ?? WIDTH[side ? 'side' : 'center'][size],
          '--modal-h': h,
     }
}

/**
 * THE modal for tok-scan (guide p.28: "side drawers for edit, modals for confirm"). react-aria:
 * focus trap, screen-reader labels; persistent by default (only ✕ / Cancel closes it, not a tap
 * outside or Esc).
 *
 *   placement="center"            card — short forms, confirmations, previews
 *   placement="right" | "left"    side drawer — edit forms (dish, table, member)
 *   placement="top" | "bottom"    sheet across the screen
 *   size="sm|md|lg|xl|full"  ·  width="1000px"  ·  height="full|auto|80vh"  ·  persistent
 *   tone="brand"                  dark brand-green header (detail panels, e.g. an order)
 *
 * Open it with a react-aria `Button` as `trigger`, or from code with `isOpen` + `onOpenChange`
 * (e.g. clicking a table row). Put content in `ModalBody` / `ModalFooter`; a form wraps both so
 * its submit button stays inside the <form>:
 *
 *   <TokScanModal placement="right" title="Edit dish" isOpen={open} onOpenChange={setOpen}>
 *        {(close) => (
 *             <form {...form.formProps} className="flex min-h-0 flex-1 flex-col">
 *                  <ModalBody>…fields…</ModalBody>
 *                  <ModalFooter>…Cancel (onClick={close}) · <SubmitButton /></ModalFooter>
 *             </form>
 *        )}
 *   </TokScanModal>
 */
export function TokScanModal({
     title,
     description,
     placement = 'center',
     size = 'md',
     width,
     height,
     className,
     role = 'dialog',
     trigger,
     isOpen,
     onOpenChange,
     persistent = true,
     hideClose = false,
     tone = 'plain',
     children,
}: ModalLayoutProps & {
     title: ReactNode
     description?: ReactNode
     /** `alertdialog` for "Are you sure?" questions */
     role?: 'dialog' | 'alertdialog'
     /** A react-aria `Button` that opens it… */
     trigger?: ReactElement
     /** …or open it from code */
     isOpen?: boolean
     onOpenChange?: (open: boolean) => void
     /** Hide the ✕ in the header (confirmations use their own Cancel button) */
     hideClose?: boolean
     /** Header look: plain (default) or brand — dark green with white text */
     tone?: 'plain' | 'brand'
     children: ReactNode | ((close: () => void) => ReactNode)
}) {
     const { m } = useTranslations('common')
     const brand = tone === 'brand'

     const overlay = (
          <ModalOverlay
               isOpen={isOpen}
               onOpenChange={onOpenChange}
               isDismissable={!persistent}
               isKeyboardDismissDisabled={persistent}
               className={cn(
                    'fixed inset-0 z-50 flex bg-ink/40',
                    BACKDROP[placement],
                    OVERLAY[placement],
               )}
          >
               <Modal
                    style={panelVars(placement, size, width, height)}
                    className={cn(
                         'flex flex-col overflow-hidden bg-card shadow-dialog outline-none',
                         'motion-safe:data-entering:animate-in motion-safe:data-entering:ease-out motion-safe:data-exiting:animate-out motion-safe:data-exiting:ease-in',
                         DURATION[placement],
                         PANEL[placement],
                         className,
                    )}
               >
                    <AriaDialog role={role} className="flex min-h-0 flex-1 flex-col outline-none">
                         {({ close }) => (
                              <>
                                   <header
                                        className={cn(
                                             'flex items-start gap-3 px-5 pt-5 sm:px-6 sm:pt-6',
                                             brand
                                                  ? 'bg-brand-900 pb-5 text-white sm:pb-6'
                                                  : 'pb-3',
                                        )}
                                   >
                                        <div className="min-w-0 flex-1">
                                             <Heading
                                                  slot="title"
                                                  className={cn(
                                                       'text-lg font-bold tracking-tight',
                                                       brand ? 'text-white' : 'text-ink',
                                                  )}
                                             >
                                                  {title}
                                             </Heading>
                                             {description && (
                                                  <div
                                                       className={cn(
                                                            'mt-1.5 text-sm',
                                                            brand ? 'text-white/75' : 'text-ink-2',
                                                       )}
                                                  >
                                                       {description}
                                                  </div>
                                             )}
                                        </div>
                                        {!hideClose && (
                                             <Button
                                                  onPress={close}
                                                  aria-label={m.actions.close}
                                                  className={cn(
                                                       '-mt-1 -mr-1 flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg outline-none data-focus-visible:ring-3 data-focus-visible:ring-brand-300',
                                                       brand
                                                            ? 'text-white/70 hover:bg-white/10 hover:text-white'
                                                            : 'text-ink-3 hover:bg-paper hover:text-ink',
                                                  )}
                                             >
                                                  <X aria-hidden className="size-5" />
                                             </Button>
                                        )}
                                   </header>
                                   {typeof children === 'function' ? children(close) : children}
                              </>
                         )}
                    </AriaDialog>
               </Modal>
          </ModalOverlay>
     )

     return trigger ? (
          <DialogTrigger>
               {trigger}
               {overlay}
          </DialogTrigger>
     ) : (
          overlay
     )
}

/** The scrollable middle of a dialog (form fields, details). */
export function ModalBody({ children, className }: { children: ReactNode; className?: string }) {
     return (
          <div className={cn('min-h-0 flex-1 overflow-y-auto px-5 py-2 sm:px-6', className)}>
               {children}
          </div>
     )
}

/** The bottom row of buttons — stacked on phones (main action on top), in a row from `sm` up. */
export function ModalFooter({
     children,
     bordered = true,
     className,
}: {
     children: ReactNode
     /** Line above the buttons (forms); confirmations look lighter without it */
     bordered?: boolean
     className?: string
}) {
     return (
          <div
               className={cn(
                    'flex flex-col-reverse gap-2 px-5 py-4 sm:flex-row sm:justify-end sm:px-6',
                    bordered ? 'mt-2 border-t border-line' : 'pb-5 sm:pb-6',
                    className,
               )}
          >
               {children}
          </div>
     )
}
