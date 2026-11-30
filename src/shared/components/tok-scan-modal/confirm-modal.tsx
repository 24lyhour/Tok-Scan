'use client'

import type { ReactElement, ReactNode } from 'react'

import { ModalFooter, TokScanModal } from './modal'

/**
 * "Are you sure?" — the shared `TokScanModal` as a small centred alert (phones: bottom sheet).
 * `trigger` must be a react-aria `Button`; `actions` gets `close` for the Cancel button.
 */
export function TokScanConfirmModal({
     trigger,
     title,
     description,
     actions,
}: {
     trigger: ReactElement
     title: string
     description: string
     actions: (close: () => void) => ReactNode
}) {
     return (
          <TokScanModal
               trigger={trigger}
               title={title}
               description={description}
               role="alertdialog"
               size="sm"
               hideClose
          >
               {(close) => (
                    <ModalFooter bordered={false} className="pt-4">
                         {actions(close)}
                    </ModalFooter>
               )}
          </TokScanModal>
     )
}
