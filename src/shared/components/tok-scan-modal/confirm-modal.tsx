'use client'

import type { ReactElement, ReactNode } from 'react'

import { type ModalLayoutProps, ModalBody, ModalFooter, TokScanModal } from './modal'

/**
 * "Are you sure?" — the shared `TokScanModal` as a small centred alert (phones: bottom sheet).
 * `trigger` must be a react-aria `Button`; `actions` gets `close` for the Cancel button; `body`:
 * anything more under the description (e.g. a link to copy).
 */
export function TokScanConfirmModal({
     trigger,
     title,
     description,
     body,
     actions,
     placement = 'center',
     size = 'sm',
     width,
     height,
     className,
     persistent,
}: ModalLayoutProps & {
     trigger: ReactElement
     title: string
     description: string
     body?: ReactNode
     actions: (close: () => void) => ReactNode
}) {
     return (
          <TokScanModal
               trigger={trigger}
               title={title}
               description={description}
               role="alertdialog"
               placement={placement}
               size={size}
               width={width}
               height={height}
               className={className}
               persistent={persistent}
               hideClose
          >
               {(close) => (
                    <>
                         {body && <ModalBody>{body}</ModalBody>}
                         <ModalFooter bordered={false} className="pt-4">
                              {actions(close)}
                         </ModalFooter>
                    </>
               )}
          </TokScanModal>
     )
}
