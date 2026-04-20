# Requirements Document

## Introduction

The Max Canteen app currently has three separate order receipt implementations — one each in the Employee, Vendor, and Admin dashboards — that are visually inconsistent with each other. The Admin receipt uses a flat icon-row layout while the Employee and Vendor receipts use a receipt-card style with a colored header band. None of the three implementations support printing or sharing.

This feature redesigns the order receipt into a single, shared `OrderReceipt` component that is consistent across all three dashboards, looks like a real restaurant receipt, is mobile-first, includes Max Canteen branding, and supports print and share actions.

---

## Glossary

- **Order_Receipt**: The modal/sheet UI that displays the full details of a single order, including items, quantities, prices, and total.
- **Receipt_Component**: The shared React component (`OrderReceipt`) that renders the Order_Receipt UI.
- **Receipt_Header**: The colored top section of the receipt that displays the brand name, order ID, date/time, and status badge.
- **Receipt_Body**: The scrollable middle section of the receipt that lists order items and totals.
- **Receipt_Footer**: The bottom section of the receipt that shows a context-sensitive message and action buttons.
- **Role_Context**: The user role (`employee`, `vendor`, or `admin`) passed to the Receipt_Component to control which fields and actions are shown.
- **Print_Layout**: A CSS `@media print` stylesheet that hides all UI chrome and renders only the receipt content in a paper-friendly format.
- **Share_Action**: The browser Web Share API call that shares the order summary as text, falling back to clipboard copy when the API is unavailable.
- **Status_Badge**: A pill-shaped label that displays the current order status (`pending`, `paid`, `completed`, `cancelled`) with a corresponding color.
- **Item_Row**: A single line in the Receipt_Body showing quantity, item name, unit price, and line total.
- **Grand_Total_Row**: The final row in the Receipt_Body showing the total payable amount.
- **Employee_Dashboard**: The dashboard used by employees to browse the menu and view their own orders.
- **Vendor_Dashboard**: The dashboard used by vendors to manage incoming orders and mark them complete.
- **Admin_Dashboard**: The dashboard used by administrators to view all orders, manage the menu, and access reports.

---

## Requirements

### Requirement 1: Shared Receipt Component

**User Story:** As a developer, I want a single shared `OrderReceipt` component, so that receipt UI changes only need to be made in one place and all three dashboards stay in sync.

#### Acceptance Criteria

1. THE Receipt_Component SHALL accept an `order` prop of type `Order`, a `role` prop of type `Role`, and an `onClose` callback prop.
2. THE Receipt_Component SHALL be importable by Employee_Dashboard, Vendor_Dashboard, and Admin_Dashboard without duplicating receipt markup.
3. WHEN the `role` prop is `employee`, THE Receipt_Component SHALL hide the customer name field.
4. WHEN the `role` prop is `vendor` or `admin`, THE Receipt_Component SHALL display the customer name field.
5. THE Receipt_Component SHALL render identically on all screen sizes from 320px wide upward.

---

### Requirement 2: Receipt Header Branding

**User Story:** As an employee, vendor, or admin, I want the receipt to clearly show Max Canteen branding, so that the receipt feels official and professional.

#### Acceptance Criteria

1. THE Receipt_Header SHALL display the text "Max Canteen" as the brand name.
2. THE Receipt_Header SHALL display the order ID in the format `#ORD-{id}`.
3. THE Receipt_Header SHALL display the order creation date and time formatted as `Mon DD, YYYY · HH:MM AM/PM` in the user's local timezone.
4. THE Receipt_Header SHALL display a Status_Badge for the order's current status.
5. WHEN the order status is `paid`, THE Status_Badge SHALL use a green color scheme.
6. WHEN the order status is `completed`, THE Status_Badge SHALL use a blue color scheme.
7. WHEN the order status is `pending`, THE Status_Badge SHALL use an amber color scheme.
8. WHEN the order status is `cancelled`, THE Status_Badge SHALL use a red color scheme.
9. THE Receipt_Header background color SHALL use the brand accent color consistent with the dashboard's role context: blue for `admin`, orange for `vendor`, and the primary brand color for `employee`.

---

### Requirement 3: Receipt Body — Items and Totals

**User Story:** As an employee, vendor, or admin, I want to see a clear itemized list of what was ordered with prices, so that I can verify the order contents and total.

#### Acceptance Criteria

1. THE Receipt_Body SHALL render one Item_Row for each item in `order.items`.
2. EACH Item_Row SHALL display the item quantity, item name, unit price, and line total (quantity × unit price).
3. THE Receipt_Body SHALL display a dashed horizontal divider between the items list and the totals section.
4. THE Receipt_Body SHALL display a subtotal row showing the sum of all line totals.
5. THE Receipt_Body SHALL display a tax/charges row showing ₹0.00.
6. THE Receipt_Body SHALL display a second dashed horizontal divider between the subtotal rows and the Grand_Total_Row.
7. THE Grand_Total_Row SHALL display the label "Total" and the value from `order.total_amount` formatted to two decimal places with the ₹ symbol.
8. IF `order.items` is empty or undefined, THEN THE Receipt_Body SHALL display the message "No items found" in place of the items list.

---

### Requirement 4: Receipt Footer — Context-Sensitive Messaging

**User Story:** As an employee, vendor, or admin, I want the receipt footer to show a message relevant to my role and the order status, so that I know what action to take next.

#### Acceptance Criteria

1. WHEN the `role` prop is `employee` and the order status is `paid`, THE Receipt_Footer SHALL display the message "Show this at the counter to collect your order".
2. WHEN the `role` prop is `employee` and the order status is `completed`, THE Receipt_Footer SHALL display the message "Your order has been fulfilled. Enjoy your meal!".
3. WHEN the `role` prop is `vendor`, THE Receipt_Footer SHALL display the message "Thank you! Come again 🙏".
4. WHEN the `role` prop is `admin`, THE Receipt_Footer SHALL display the message "Max Canteen · Internal Record".
5. THE Receipt_Footer SHALL be visually distinct from the Receipt_Body using a light background fill.

---

### Requirement 5: Mobile-First Bottom Sheet Presentation

**User Story:** As a mobile user, I want the receipt to slide up from the bottom of the screen, so that it feels native and is easy to dismiss with a swipe or tap.

#### Acceptance Criteria

1. WHEN the Order_Receipt is opened on a viewport narrower than 640px, THE Receipt_Component SHALL render as a bottom sheet that slides up from the bottom edge of the screen.
2. WHEN the Order_Receipt is opened on a viewport 640px wide or wider, THE Receipt_Component SHALL render as a centered modal dialog.
3. THE Receipt_Component SHALL display a drag handle indicator at the top of the bottom sheet on mobile viewports.
4. WHEN the user taps the backdrop outside the receipt, THE Receipt_Component SHALL call the `onClose` callback.
5. WHEN the user taps the close button inside the receipt, THE Receipt_Component SHALL call the `onClose` callback.
6. THE Receipt_Component SHALL respect safe-area insets on devices with notches or home indicators.
7. THE Receipt_Component SHALL allow the Receipt_Body to scroll independently when the content exceeds the available viewport height.

---

### Requirement 6: Print Layout

**User Story:** As an employee or admin, I want to print the order receipt, so that I have a physical copy for records or collection.

#### Acceptance Criteria

1. THE Receipt_Component SHALL include a "Print" action button in the Receipt_Footer area.
2. WHEN the user activates the Print action, THE Receipt_Component SHALL invoke `window.print()`.
3. THE Print_Layout SHALL hide all page chrome (navigation, backdrop, close button, action buttons) when printing.
4. THE Print_Layout SHALL render the receipt content at full page width with a maximum width of 80mm to match standard receipt paper.
5. THE Print_Layout SHALL preserve the Receipt_Header, Receipt_Body, and Receipt_Footer content in the printed output.
6. THE Print_Layout SHALL use black text on a white background regardless of the screen color scheme.

---

### Requirement 7: Share / Copy Action

**User Story:** As an employee, I want to share my order receipt, so that I can send it to someone or save it for reference.

#### Acceptance Criteria

1. THE Receipt_Component SHALL include a "Share" action button in the Receipt_Footer area.
2. WHEN the user activates the Share action and `navigator.share` is available, THE Receipt_Component SHALL call `navigator.share` with the order summary as plain text.
3. WHEN the user activates the Share action and `navigator.share` is not available, THE Receipt_Component SHALL copy the order summary text to the clipboard.
4. WHEN the clipboard copy succeeds, THE Receipt_Component SHALL display a confirmation message "Copied to clipboard" for 2 seconds.
5. THE shared or copied order summary text SHALL include the order ID, date, item list with quantities and prices, and the total amount.
6. IF the Share action fails, THEN THE Receipt_Component SHALL display an error message "Could not share receipt".

---

### Requirement 8: Animation and Transition

**User Story:** As a user, I want the receipt to open and close with smooth animations, so that the experience feels polished and responsive.

#### Acceptance Criteria

1. WHEN the Order_Receipt opens, THE Receipt_Component SHALL animate the sheet sliding up from the bottom (mobile) or fading and scaling in from center (desktop).
2. WHEN the Order_Receipt closes, THE Receipt_Component SHALL animate the sheet sliding down (mobile) or fading and scaling out (desktop).
3. WHEN the Order_Receipt opens, THE Receipt_Component SHALL animate the backdrop fading in from transparent to `bg-slate-900/80`.
4. WHEN the Order_Receipt closes, THE Receipt_Component SHALL animate the backdrop fading out to transparent.
5. THE open and close animations SHALL complete within 350ms.

---

### Requirement 9: Accessibility

**User Story:** As a user relying on assistive technology, I want the receipt modal to be accessible, so that I can navigate and understand the receipt content with a screen reader.

#### Acceptance Criteria

1. THE Receipt_Component SHALL render with `role="dialog"` and `aria-modal="true"` on the modal container element.
2. THE Receipt_Component SHALL set `aria-label` to "Order Receipt #ORD-{id}" on the modal container element.
3. WHEN the Order_Receipt opens, THE Receipt_Component SHALL move focus to the close button inside the modal.
4. WHEN the Order_Receipt closes, THE Receipt_Component SHALL return focus to the element that triggered the open action.
5. THE Receipt_Component SHALL trap keyboard focus within the modal while it is open.
6. THE close button SHALL have an `aria-label` of "Close receipt".
7. THE Print action button SHALL have an `aria-label` of "Print receipt".
8. THE Share action button SHALL have an `aria-label` of "Share receipt".

---

### Requirement 10: Consistency Across Dashboards

**User Story:** As a product owner, I want the receipt to look and behave the same way in all three dashboards, so that the app feels cohesive and professional.

#### Acceptance Criteria

1. THE Employee_Dashboard SHALL replace its existing receipt modal implementation with the Receipt_Component.
2. THE Vendor_Dashboard SHALL replace its existing receipt modal implementation with the Receipt_Component.
3. THE Admin_Dashboard SHALL replace its existing receipt modal implementation with the Receipt_Component.
4. THE Receipt_Component SHALL use the same layout structure, typography scale, and spacing tokens across all three dashboard contexts.
5. THE only visual difference between dashboard contexts SHALL be the Receipt_Header accent color as defined in Requirement 2.9.
