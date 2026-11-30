/**
 * tok-scan modal — reusable for every pop-up (guide p.28: "side drawers for edit, modals for
 * confirm"). react-aria underneath: focus trap, Esc / click outside, screen-reader labels.
 *
 *   <TokScanModal placement="center">            card (phones: bottom sheet) — short forms, previews
 *   <TokScanModal placement="right" | "left">    side drawer (phones: full screen) — edit forms
 *   <TokScanModal placement="top" | "bottom">    sheet across the screen
 *   size="sm|md|lg|xl|full" · width="1000px" · height="full|auto|80vh" · persistent
 *   — the same options on every modal below
 *        <ModalBody>…</ModalBody>       scrollable content
 *        <ModalFooter>…</ModalFooter>   buttons (stacked on phones)
 *   </TokScanModal>
 *   <TokScanFormModal …/>                    a form in it: Zod validation, Cancel / Save, closes when saved
 *   <TokScanConfirmModal …/>                 "Are you sure?" (Log out, Delete…)
 */
export { TokScanConfirmModal } from './confirm-modal'
export { TokScanFormModal, type ModalForm } from './form-modal'
export {
     ModalBody,
     ModalFooter,
     TokScanModal,
     type ModalLayoutProps,
     type ModalPlacement,
     type ModalSize,
} from './modal'
