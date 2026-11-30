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

type Layout = 'modal' | 'drawer'
type Size = 'sm' | 'md' | 'lg'

const MODAL_WIDTH: Record<Size, string> = {
     sm: 'sm:max-w-sm',
     md: 'sm:max-w-lg',
     lg: 'sm:max-w-2xl',
}
const DRAWER_WIDTH: Record<Size, string> = {
     sm: 'sm:max-w-sm',
     md: 'sm:max-w-md',
     lg: 'sm:max-w-xl',
}

/**
 * THE modal for tok-scan (guide p.28: "side drawers for edit, modals for confirm"). react-aria:
 * focus trap, Esc / click outside closes it, screen-reader labels.
 *
 *   layout="modal"   centred card (phones: bottom sheet) — short forms, confirmations
 *   layout="drawer"  panel from the right (phones: full screen) — edit forms (dish, table, member)
 *
 * Open it with a react-aria `Button` as `trigger`, or from code with `isOpen` + `onOpenChange`
 * (e.g. clicking a table row). Put content in `ModalBody` / `ModalFooter`; a form wraps both so
 * its submit button stays inside the <form>:
 *
 *   <TokScanModal layout="drawer" title="Edit dish" isOpen={open} onOpenChange={setOpen}>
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
     layout = 'modal',
     size = 'md',
     role = 'dialog',
     trigger,
     isOpen,
     onOpenChange,
     isDismissable = true,
     hideClose = false,
     children,
}: {
     title: ReactNode
     description?: ReactNode
     layout?: Layout
     size?: Size
     /** `alertdialog` for "Are you sure?" questions */
     role?: 'dialog' | 'alertdialog'
     /** A react-aria `Button` that opens it… */
     trigger?: ReactElement
     /** …or open it from code */
     isOpen?: boolean
     onOpenChange?: (open: boolean) => void
     /** Close on Esc / click outside (turn off while a form has unsaved changes, if needed) */
     isDismissable?: boolean
     /** Hide the ✕ in the header (confirmations use their own Cancel button) */
     hideClose?: boolean
     children: ReactNode | ((close: () => void) => ReactNode)
}) {
     const { m } = useTranslations('common')
     const drawer = layout === 'drawer'

     const overlay = (
          <ModalOverlay
               isOpen={isOpen}
               onOpenChange={onOpenChange}
               isDismissable={isDismissable}
               className={cn(
                    'fixed inset-0 z-50 flex bg-ink/40',
                    'data-entering:animate-in data-entering:fade-in-0 data-exiting:animate-out data-exiting:fade-out-0',
                    drawer ? 'justify-end' : 'items-end justify-center sm:items-center sm:p-4',
               )}
          >
               <Modal
                    className={cn(
                         'flex w-full flex-col overflow-hidden bg-card shadow-dialog outline-none',
                         drawer
                              ? cn(
                                     'h-dvh sm:rounded-l-3xl',
                                     DRAWER_WIDTH[size],
                                     'duration-[280ms] motion-safe:data-entering:animate-in motion-safe:data-entering:slide-in-from-right motion-safe:data-exiting:animate-out motion-safe:data-exiting:slide-out-to-right',
                                )
                              : cn(
                                     'max-h-[92dvh] rounded-t-3xl sm:rounded-2xl',
                                     MODAL_WIDTH[size],
                                     'duration-200 motion-safe:data-entering:animate-in motion-safe:data-entering:slide-in-from-bottom-4 motion-safe:data-exiting:animate-out motion-safe:data-exiting:fade-out-0',
                                ),
                    )}
               >
                    <AriaDialog role={role} className="flex min-h-0 flex-1 flex-col outline-none">
                         {({ close }) => (
                              <>
                                   <header className="flex items-start gap-3 px-5 pt-5 pb-3 sm:px-6 sm:pt-6">
                                        <div className="min-w-0 flex-1">
                                             <Heading
                                                  slot="title"
                                                  className="text-lg font-bold tracking-tight text-ink"
                                             >
                                                  {title}
                                             </Heading>
                                             {description && (
                                                  <p className="mt-1.5 text-sm text-ink-2">
                                                       {description}
                                                  </p>
                                             )}
                                        </div>
                                        {!hideClose && (
                                             <Button
                                                  onPress={close}
                                                  aria-label={m.actions.close}
                                                  className="-mt-1 -mr-1 flex size-9 shrink-0 cursor-pointer items-center justify-center rounded-lg text-ink-3 outline-none hover:bg-paper hover:text-ink data-focus-visible:ring-3 data-focus-visible:ring-brand-300"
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
