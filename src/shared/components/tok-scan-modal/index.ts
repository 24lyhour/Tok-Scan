/**
 * tok-scan modal — reusable for every pop-up (guide p.28: "side drawers for edit, modals for
 * confirm"). react-aria underneath: focus trap, Esc / click outside, screen-reader labels.
 *
 *   <TokScanModal layout="modal">    centred card (phones: bottom sheet) — short forms
 *   <TokScanModal layout="drawer">   panel from the right (phones: full screen) — edit forms
 *        <ModalBody>…</ModalBody>       scrollable content
 *        <ModalFooter>…</ModalFooter>   buttons (stacked on phones)
 *   </TokScanModal>
 *   <TokScanFormModal …/>                    a form in it: Zod validation, Cancel / Save, closes when saved
 *   <TokScanConfirmModal …/>                 "Are you sure?" (Log out, Delete…)
 */
export { TokScanConfirmModal } from './confirm-modal'
export { TokScanFormModal, type ModalForm } from './form-modal'
export { ModalBody, ModalFooter, TokScanModal } from './modal'
