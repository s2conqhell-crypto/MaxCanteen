# Implementation Plan: Order Receipt Redesign

## Overview

Replace three separate, inconsistent receipt implementations in `EmployeeDashboard`, `VendorDashboard`, and `AdminDashboard` with a single shared `OrderReceipt` component. The component renders a polished, restaurant-style receipt in a mobile-first bottom sheet or centered modal, with role-based accent colors, print support, and share/copy functionality.

## Tasks

- [x] 1. Create the shared `OrderReceipt` component
  - Create `src/components/OrderReceipt.tsx` with the full component and all exported utility functions
  - Export pure utility functions: `formatReceiptDate`, `buildShareText`, `getAccentClasses`, `getFooterMessage`
  - Implement internal sub-components: `ReceiptHeader`, `ReceiptBody`, `ReceiptFooter`, `StatusBadge`
  - Accept `order: Order`, `role: Role`, and `onClose: () => void` props
  - Apply `role="dialog"`, `aria-modal="true"`, and `aria-label="Order Receipt #ORD-{id}"` to the modal container
  - Add `aria-label` attributes to close, print, and share buttons per Requirements 9.6–9.8
  - _Requirements: 1.1, 1.2, 9.1, 9.2, 9.6, 9.7, 9.8_

- [x] 2. Implement `ReceiptHeader` with branding and status badge
  - [x] 2.1 Implement the header accent band and branding content
    - Display "Max Canteen" brand name, `#ORD-{id}` order ID, and formatted date/time using `formatReceiptDate`
    - Implement `getAccentClasses(role)` returning `bg-orange-500` for vendor, `bg-blue-500` for admin, `bg-primary` for employee
    - _Requirements: 2.1, 2.2, 2.3, 2.9_
  - [x] 2.2 Implement `StatusBadge` with status-specific color schemes
    - `pending` → amber, `paid` → green, `completed` → blue, `cancelled` → red
    - _Requirements: 2.4, 2.5, 2.6, 2.7, 2.8_

- [x] 3. Implement `ReceiptBody` with items and totals
  - [x] 3.1 Implement item rows and empty state
    - Render one `Item_Row` per `order.items` entry showing quantity, name, unit price, and line total (`quantity × price`)
    - Show "No items found" when `order.items` is empty or undefined
    - Show customer name row for `vendor` and `admin` roles; hide for `employee`
    - _Requirements: 1.3, 1.4, 3.1, 3.2, 3.8_
  - [x] 3.2 Implement totals section with dashed dividers
    - Add dashed divider between items and subtotal rows
    - Add subtotal row (sum of line totals), tax/charges row (₹0.00), second dashed divider, and grand total row
    - Grand total displays `₹${order.total_amount.toFixed(2)}` in the role accent color
    - _Requirements: 3.3, 3.4, 3.5, 3.6, 3.7_

- [x] 4. Implement `ReceiptFooter` with context-sensitive messaging and actions
  - [x] 4.1 Implement `getFooterMessage` and footer display
    - Implement `getFooterMessage(role, status)` with all four role/status combinations
    - Render the footer with a light background fill visually distinct from the body
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_
  - [x] 4.2 Implement Print action
    - Add Print button that calls `window.print()` on click
    - _Requirements: 6.1, 6.2_
  - [x] 4.3 Implement Share / Copy action
    - Implement `buildShareText(order)` producing the full plain-text summary (order ID, date, items with qty/price, total)
    - Call `navigator.share` when available; fall back to `navigator.clipboard.writeText`
    - Show "Copied to clipboard" toast for 2 seconds on clipboard success
    - Show "Could not share receipt" toast on any failure
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6_

- [x] 5. Implement mobile bottom sheet and desktop modal presentation
  - [x] 5.1 Implement responsive layout and animations
    - Bottom sheet (< 640px): anchored to bottom, spring slide-up animation, drag handle, safe-area insets
    - Centered modal (≥ 640px): fade + scale-in animation
    - Backdrop with `bg-slate-900/80` fade in/out animation
    - All open/close animations complete within 350ms
    - Use `motion/react` `AnimatePresence` + `motion.div` consistent with existing dashboard patterns
    - _Requirements: 5.1, 5.2, 5.3, 5.6, 8.1, 8.2, 8.3, 8.4, 8.5_
  - [x] 5.2 Implement close interactions and focus management
    - Backdrop tap and close button both call `onClose`
    - Move focus to close button on open; return focus to trigger element on close
    - Trap keyboard focus within the modal while open
    - `ReceiptBody` scrolls independently when content exceeds viewport height
    - _Requirements: 5.4, 5.5, 5.7, 9.3, 9.4, 9.5_

- [x] 6. Add print CSS styles
  - Add `@media print` rules (via `<style>` tag in JSX or a CSS module) that hide all page chrome and render only the receipt card
  - Apply class `order-receipt-print-root` to the receipt card; apply `receipt-close-btn`, `receipt-action-btns`, `receipt-drag-handle`, `receipt-top-bar` to elements that must be hidden when printing
  - Set receipt width to 80mm max, black text on white background, preserve dashed dividers
  - _Requirements: 6.3, 6.4, 6.5, 6.6_

- [x] 7. Checkpoint — verify the component in isolation
  - Ensure all tests pass, ask the user if questions arise.

- [x] 8. Replace receipt in `EmployeeDashboard`
  - Import `OrderReceipt` and remove the existing inline receipt modal markup from `EmployeeDashboard.tsx`
  - Pass `order={selectedOrder}`, `role="employee"`, and `onClose={() => setSelectedOrder(null)}`
  - Verify the trigger button (`setSelectedOrder(order)`) still works and focus returns correctly after close
  - _Requirements: 1.2, 10.1, 10.4, 10.5_

- [x] 9. Replace receipt in `VendorDashboard`
  - Import `OrderReceipt` and remove the existing inline receipt modal markup from `VendorDashboard.tsx`
  - Pass `order={selectedOrder}`, `role="vendor"`, and `onClose={() => setSelectedOrder(null)}`
  - _Requirements: 1.2, 10.2, 10.4, 10.5_

- [x] 10. Replace receipt in `AdminDashboard`
  - Import `OrderReceipt` and remove the existing inline receipt modal markup from `AdminDashboard.tsx`
  - Pass `order={selectedOrder}`, `role="admin"`, and `onClose={handleCloseReceipt}`
  - _Requirements: 1.2, 10.3, 10.4, 10.5_

- [x] 11. Checkpoint — verify all three dashboards
  - Ensure all tests pass, ask the user if questions arise.

- [x] 12. Write unit tests for `OrderReceipt`
  - [x] 12.1 Write rendering and role-gating unit tests
    - Test renders without error for each role with a minimal valid `Order`
    - Test customer name shown for `vendor` and `admin`, hidden for `employee`
    - Test "No items found" rendered when `order.items` is empty or undefined
    - Test all four status badge color classes (`pending`, `paid`, `completed`, `cancelled`)
    - Test all four footer messages (employee+paid, employee+completed, vendor, admin)
    - _Requirements: 1.3, 1.4, 2.5–2.8, 3.8, 4.1–4.4_
  - [ ]* 12.2 Write action and accessibility unit tests
    - Test Print button calls `window.print()`
    - Test Share button calls `navigator.share` when available
    - Test Share button copies to clipboard when `navigator.share` is unavailable
    - Test "Copied to clipboard" toast appears on clipboard success
    - Test "Could not share receipt" toast appears on failure
    - Test backdrop click calls `onClose`; close button click calls `onClose`
    - Test modal container has `role="dialog"`, `aria-modal="true"`, correct `aria-label`
    - Test close/print/share buttons have correct `aria-label` values
    - _Requirements: 6.1, 6.2, 7.1–7.6, 9.1, 9.2, 9.6–9.8_

- [ ] 13. Write property-based tests for `OrderReceipt`
  - [ ]* 13.1 Write property test for customer name visibility (Property 1)
    - **Property 1: Customer name visibility is role-gated**
    - **Validates: Requirements 1.3, 1.4**
  - [ ]* 13.2 Write property test for brand name presence (Property 2)
    - **Property 2: Brand name is always present**
    - **Validates: Requirements 2.1**
  - [ ]* 13.3 Write property test for order ID formatting (Property 3)
    - **Property 3: Order ID is always formatted correctly**
    - **Validates: Requirements 2.2**
  - [ ]* 13.4 Write property test for date formatting (Property 4)
    - **Property 4: Date formatting round-trip — output matches pattern `[A-Z][a-z]{2} \d{1,2}, \d{4} · \d{1,2}:\d{2} (AM|PM)`**
    - **Validates: Requirements 2.3**
  - [ ]* 13.5 Write property test for item row count (Property 5)
    - **Property 5: Item row count matches order items length**
    - **Validates: Requirements 3.1**
  - [ ]* 13.6 Write property test for line total calculation (Property 6)
    - **Property 6: Line total equals `(quantity × price).toFixed(2)` for every item row**
    - **Validates: Requirements 3.2**
  - [ ]* 13.7 Write property test for grand total formatting (Property 7)
    - **Property 7: Grand total displays `₹${total_amount.toFixed(2)}`**
    - **Validates: Requirements 3.7**
  - [ ]* 13.8 Write property test for share text completeness (Property 8)
    - **Property 8: `buildShareText` output contains order ID, date, all item names/quantities, and total**
    - **Validates: Requirements 7.5**
  - [ ]* 13.9 Write property test for footer message determinism (Property 9)
    - **Property 9: `getFooterMessage(role, status)` is a pure function — same inputs always produce the same non-empty string**
    - **Validates: Requirements 4.1, 4.2, 4.3, 4.4**
  - [ ]* 13.10 Write property test for accent class determinism (Property 10)
    - **Property 10: `getAccentClasses(role)` is a pure function — same role always returns the same non-empty string, and strings differ between roles**
    - **Validates: Requirements 2.9**

- [x] 14. Final checkpoint — ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Each task references specific requirements for traceability
- Property tests are in `src/components/OrderReceipt.pbt.test.tsx`; unit tests are in `src/components/OrderReceipt.test.tsx`
- The component is purely presentational — no data fetching; all three dashboards continue to own their own data
- Use `@fast-check/vitest`'s `test.prop` with `numRuns: 100` for all property tests
- The existing `src/test/pbt-utils.ts` patterns can be referenced for arbitrary construction style
