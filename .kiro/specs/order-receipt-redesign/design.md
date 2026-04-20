# Design Document: Order Receipt Redesign

## Overview

The order receipt redesign replaces three separate, inconsistent receipt implementations (one each in `EmployeeDashboard`, `VendorDashboard`, and `AdminDashboard`) with a single shared `OrderReceipt` component. The component renders a visually polished, restaurant-style receipt inside a mobile-first bottom sheet (on narrow viewports) or a centered modal (on wider viewports). It supports role-based accent colors, print via `window.print()`, and share via the Web Share API with a clipboard fallback.

The component is purely presentational — it receives an `Order`, a `Role`, and an `onClose` callback, and has no internal data-fetching logic. All three dashboards continue to own their own data-fetching and pass the selected order down as a prop.

---

## Architecture

```mermaid
graph TD
    A[EmployeeDashboard] -->|order, role="employee", onClose| C[OrderReceipt]
    B[VendorDashboard]   -->|order, role="vendor",   onClose| C
    D[AdminDashboard]    -->|order, role="admin",    onClose| C

    C --> E[ReceiptHeader]
    C --> F[ReceiptBody]
    C --> G[ReceiptFooter]
    C --> H[Backdrop + Sheet/Modal wrapper]

    subgraph Utilities
        I[formatReceiptDate]
        J[buildShareText]
        K[getAccentClasses]
        L[getFooterMessage]
    end

    C --> I
    C --> J
    C --> K
    C --> L
```

The component is a single file at `src/components/OrderReceipt.tsx`. Pure utility functions (`formatReceiptDate`, `buildShareText`, `getAccentClasses`, `getFooterMessage`) are co-located in the same file and exported separately so they can be unit-tested in isolation without rendering the component.

---

## Components and Interfaces

### `OrderReceipt` Props

```typescript
import { Order, Role } from '../types';

export interface OrderReceiptProps {
  /** The order to display. */
  order: Order;
  /** The role of the viewing user — controls accent color, customer name visibility, and footer message. */
  role: Role;
  /** Called when the user dismisses the receipt (backdrop tap, close button, or Escape key). */
  onClose: () => void;
}
```

### Exported Utility Functions

These are pure functions exported from `OrderReceipt.tsx` for independent testability:

```typescript
/** Formats an ISO date string as "Mon DD, YYYY · HH:MM AM/PM" in the local timezone. */
export function formatReceiptDate(isoString: string): string;

/**
 * Builds the plain-text share/copy string for an order.
 * Includes order ID, date, all items with quantities and prices, and total.
 */
export function buildShareText(order: Order): string;

/** Returns the Tailwind class string for the header accent background given a role. */
export function getAccentClasses(role: Role): string;

/** Returns the context-sensitive footer message for a given role and order status. */
export function getFooterMessage(role: Role, status: Order['status']): string;
```

### Internal Sub-Components

These are not exported — they are internal to `OrderReceipt.tsx`:

| Sub-component | Responsibility |
|---|---|
| `ReceiptHeader` | Brand name, order ID, date/time, status badge, accent color band |
| `ReceiptBody` | Item rows, dashed dividers, subtotal, tax, grand total |
| `ReceiptFooter` | Context-sensitive message, Print button, Share button |
| `StatusBadge` | Pill label with status-specific color scheme |

---

## Layout Structure

### Outer Shell (Backdrop + Sheet/Modal)

```
┌─────────────────────────────────────────────────────┐
│  Backdrop (bg-slate-900/80, backdrop-blur-md)        │
│  ┌───────────────────────────────────────────────┐   │
│  │  Sheet / Modal container                      │   │
│  │  ┌─────────────────────────────────────────┐  │   │
│  │  │  Drag handle (mobile only)              │  │   │
│  │  │  Top bar: "Order Receipt" label + ✕     │  │   │
│  │  │  ┌───────────────────────────────────┐  │  │   │
│  │  │  │  ReceiptHeader (accent band)      │  │  │   │
│  │  │  │  ReceiptBody (scrollable)         │  │  │   │
│  │  │  │  ReceiptFooter (sticky)           │  │  │   │
│  │  │  └───────────────────────────────────┘  │  │   │
│  │  └─────────────────────────────────────────┘  │   │
│  └───────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────┘
```

**Mobile (< 640px):** The sheet is anchored to the bottom edge, slides up with a spring animation, has a drag handle, and respects `env(safe-area-inset-bottom)`.

**Desktop (≥ 640px):** The sheet is centered in the viewport, has rounded corners on all sides, and fades/scales in.

### ReceiptHeader

```
┌──────────────────────────────────────────────────┐
│  [accent bg]                                     │
│  [Receipt icon]              [Status badge]      │
│  Max Canteen                                     │
│  #ORD-{id}                                       │
│  Mon DD, YYYY · HH:MM AM/PM                      │
└──────────────────────────────────────────────────┘
```

### ReceiptBody

```
┌──────────────────────────────────────────────────┐
│  [Customer row — vendor/admin only]              │
│  ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─  │
│  ITEMS                                           │
│  [qty]×  Item Name                    ₹XX.XX     │
│  [qty]×  Item Name                    ₹XX.XX     │
│  ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─  │
│  Subtotal                             ₹XX.XX     │
│  Tax / Charges                         ₹0.00     │
│  ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─ ─  │
│  TOTAL                               ₹XXX.XX     │
└──────────────────────────────────────────────────┘
```

### ReceiptFooter

```
┌──────────────────────────────────────────────────┐
│  [light bg]                                      │
│  [Context message text]                          │
│  [🖨 Print]          [↗ Share]                   │
└──────────────────────────────────────────────────┘
```

---

## Data Models

The component consumes the existing `Order` and `Role` types from `src/types.ts` without modification:

```typescript
// Existing — no changes needed
export type Role = 'admin' | 'employee' | 'vendor';

export interface Order {
  id: number;
  user_id: number;
  user_name?: string;
  total_amount: number;
  status: 'pending' | 'paid' | 'completed' | 'cancelled';
  payment_id?: string;
  qr_code?: string;
  created_at: string;  // ISO 8601 string
  items?: Array<{
    id: number;
    order_id: number;
    menu_item_id: number;
    quantity: number;
    price: number;
    name: string;
  }>;
}
```

### Derived Display Data

| Field | Source | Transformation |
|---|---|---|
| Formatted date | `order.created_at` | `formatReceiptDate(order.created_at)` |
| Order ID label | `order.id` | `#ORD-${order.id}` |
| Line total | `item.quantity × item.price` | `(item.quantity * item.price).toFixed(2)` |
| Grand total | `order.total_amount` | `order.total_amount.toFixed(2)` |
| Share text | `order` | `buildShareText(order)` |

---

## Color Scheme Per Role

### Header Accent Colors

| Role | Tailwind classes | Hex |
|---|---|---|
| `employee` | `bg-primary` (maps to `bg-blue-600`) | `#2563eb` |
| `vendor` | `bg-orange-500` | `#f97316` |
| `admin` | `bg-blue-500` | `#3b82f6` |

The `getAccentClasses(role)` function returns the full set of Tailwind classes for the header band:

```typescript
export function getAccentClasses(role: Role): string {
  switch (role) {
    case 'vendor': return 'bg-orange-500';
    case 'admin':  return 'bg-blue-500';
    case 'employee':
    default:       return 'bg-primary'; // --color-primary: #2563eb
  }
}
```

The grand total amount in `ReceiptBody` also uses the accent color for visual emphasis:

| Role | Total amount color |
|---|---|
| `employee` | `text-primary` |
| `vendor` | `text-orange-500` |
| `admin` | `text-blue-500` |

### Status Badge Colors

| Status | Background | Text | Border |
|---|---|---|---|
| `pending` | `bg-amber-50` | `text-amber-600` | `border-amber-100` |
| `paid` | `bg-green-50` | `text-green-600` | `border-green-100` |
| `completed` | `bg-blue-50` | `text-blue-600` | `border-blue-100` |
| `cancelled` | `bg-red-50` | `text-red-600` | `border-red-100` |

### Footer Message Mapping

```typescript
export function getFooterMessage(role: Role, status: Order['status']): string {
  if (role === 'employee') {
    if (status === 'paid')      return 'Show this at the counter to collect your order';
    if (status === 'completed') return 'Your order has been fulfilled. Enjoy your meal!';
  }
  if (role === 'vendor') return 'Thank you! Come again 🙏';
  if (role === 'admin')  return 'Max Canteen · Internal Record';
  return 'Thank you! Come again 🙏'; // fallback
}
```

---

## Animation Specs

All animations use `motion/react` (`AnimatePresence` + `motion.div`), consistent with the existing dashboard patterns.

### Backdrop

```typescript
// Fade in/out
initial={{ opacity: 0 }}
animate={{ opacity: 1 }}
exit={{ opacity: 0 }}
// transition: default (0.2s ease)
```

### Sheet (Mobile — slides up from bottom)

```typescript
initial={{ y: '100%' }}
animate={{ y: 0 }}
exit={{ y: '100%' }}
transition={{ type: 'spring', damping: 25, stiffness: 200 }}
// Spring settles in ~300ms, well within the 350ms requirement
```

### Modal (Desktop — fade + scale from center)

```typescript
initial={{ opacity: 0, scale: 0.95 }}
animate={{ opacity: 1, scale: 1 }}
exit={{ opacity: 0, scale: 0.95 }}
transition={{ duration: 0.2, ease: 'easeOut' }}
```

The mobile vs. desktop variant is selected via a CSS class approach: the sheet uses `sm:` breakpoint classes to switch from bottom-anchored to center-anchored positioning, and the `initial`/`exit` animation variants are conditionally set based on a `useMediaQuery` hook or a `window.innerWidth` check at mount time.

**Implementation note:** Use a single `motion.div` with conditional `initial`/`exit` props rather than two separate components, to avoid unmounting/remounting on resize.

---

## Print CSS

A `<style>` block with `@media print` rules is injected into the document head when the component mounts (via a `<style>` tag in the JSX or a dedicated CSS module). The rules are:

```css
@media print {
  /* Hide everything except the receipt card */
  body > * { display: none !important; }
  .order-receipt-print-root { display: block !important; }

  /* Reset the receipt card for paper */
  .order-receipt-print-root {
    position: static !important;
    width: 80mm !important;
    max-width: 80mm !important;
    margin: 0 auto !important;
    padding: 0 !important;
    box-shadow: none !important;
    border-radius: 0 !important;
  }

  /* Hide UI chrome */
  .receipt-close-btn,
  .receipt-action-btns,
  .receipt-drag-handle,
  .receipt-top-bar { display: none !important; }

  /* Force black on white */
  * {
    color: #000 !important;
    background: #fff !important;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }

  /* Preserve dashed dividers */
  .receipt-divider {
    border-top: 1px dashed #000 !important;
  }
}
```

The receipt card root element receives the class `order-receipt-print-root`. The close button, drag handle, top bar, and action buttons receive their respective `receipt-*` classes so they are hidden during printing.

---

## Share Text Format

The `buildShareText(order: Order): string` function produces:

```
Max Canteen — Order #ORD-{id}
{Mon DD, YYYY · HH:MM AM/PM}

Items:
  {qty}x {name}  ₹{line_total}
  ...

Total: ₹{total_amount}
```

Example output:
```
Max Canteen — Order #ORD-42
Jun 15, 2025 · 12:34 PM

Items:
  2x Masala Dosa  ₹80.00
  1x Filter Coffee  ₹25.00

Total: ₹105.00
```

The share action flow:
1. Call `buildShareText(order)` to produce the text.
2. If `navigator.share` is available: call `navigator.share({ title: 'Order Receipt', text })`.
3. If `navigator.share` is not available: call `navigator.clipboard.writeText(text)`.
4. On clipboard success: show "Copied to clipboard" toast for 2 seconds.
5. On any failure: show "Could not share receipt" toast.

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

The project uses `fast-check` (already installed as `@fast-check/vitest`) for property-based testing. Each property test runs a minimum of 100 iterations.

### Property 1: Customer name visibility is role-gated

*For any* `Order` (with or without `user_name`) and any `Role`, the customer name field is visible if and only if the role is `vendor` or `admin`. When the role is `employee`, the customer name field must never appear in the rendered output.

**Validates: Requirements 1.3, 1.4**

### Property 2: Brand name is always present

*For any* `Order` and any `Role`, the rendered receipt always contains the text "Max Canteen".

**Validates: Requirements 2.1**

### Property 3: Order ID is always formatted correctly

*For any* `Order` with a positive integer `id`, the rendered receipt contains the string `#ORD-{id}`.

**Validates: Requirements 2.2**

### Property 4: Date formatting round-trip

*For any* valid ISO 8601 date string, `formatReceiptDate` produces a string that matches the pattern `[A-Z][a-z]{2} \d{1,2}, \d{4} · \d{1,2}:\d{2} (AM|PM)` and can be parsed back to a date within the same minute as the original.

**Validates: Requirements 2.3**

### Property 5: Item row count matches order items

*For any* `Order` with a non-empty `items` array of length N, the rendered receipt contains exactly N item rows.

**Validates: Requirements 3.1**

### Property 6: Line total calculation is correct

*For any* order item with `quantity` Q and `price` P, the rendered item row displays a line total equal to `(Q * P).toFixed(2)`.

**Validates: Requirements 3.2**

### Property 7: Grand total is formatted correctly

*For any* `Order` with a numeric `total_amount` T, the rendered receipt displays `₹${T.toFixed(2)}` in the grand total row.

**Validates: Requirements 3.7**

### Property 8: Share text contains all required fields

*For any* `Order`, the string produced by `buildShareText(order)` contains the order ID (`#ORD-{id}`), a date substring, all item names, all item quantities, and the total amount formatted with the ₹ symbol.

**Validates: Requirements 7.5**

### Property 9: Footer message is deterministic for role and status

*For any* `Role` and any `Order['status']`, `getFooterMessage(role, status)` always returns the same non-empty string for the same inputs (pure function, no side effects).

**Validates: Requirements 4.1, 4.2, 4.3, 4.4**

### Property 10: Accent class is deterministic for role

*For any* `Role`, `getAccentClasses(role)` always returns the same non-empty Tailwind class string for the same input, and the returned string differs between roles.

**Validates: Requirements 2.9**

---

## Error Handling

| Scenario | Handling |
|---|---|
| `order.items` is `undefined` or empty | `ReceiptBody` renders "No items found" in place of the item list |
| `order.user_name` is `undefined` for vendor/admin | Customer row renders "Unknown" as the name |
| `navigator.share` throws | Catch block shows "Could not share receipt" toast |
| `navigator.clipboard.writeText` throws | Catch block shows "Could not share receipt" toast |
| `window.print()` | No error handling needed — browser handles print dialog natively |
| Invalid `order.created_at` (unparseable date) | `formatReceiptDate` returns the raw string as a fallback |

---

## Testing Strategy

### Unit Tests (example-based)

Located in `src/components/OrderReceipt.test.tsx`.

**Rendering:**
- Renders without error given a minimal valid `Order` and each `Role`
- Shows customer name for `vendor` and `admin` roles
- Hides customer name for `employee` role
- Renders "No items found" when `order.items` is empty
- Renders "No items found" when `order.items` is undefined

**Status badge colors:**
- `pending` → amber classes
- `paid` → green classes
- `completed` → blue classes
- `cancelled` → red classes

**Footer messages:**
- `employee` + `paid` → "Show this at the counter to collect your order"
- `employee` + `completed` → "Your order has been fulfilled. Enjoy your meal!"
- `vendor` → "Thank you! Come again 🙏"
- `admin` → "Max Canteen · Internal Record"

**Actions:**
- Print button calls `window.print()`
- Share button calls `navigator.share` when available
- Share button copies to clipboard when `navigator.share` is unavailable
- Clipboard success shows "Copied to clipboard" toast
- Share failure shows "Could not share receipt" toast
- Backdrop click calls `onClose`
- Close button click calls `onClose`

**Accessibility:**
- Modal container has `role="dialog"` and `aria-modal="true"`
- Modal container has `aria-label="Order Receipt #ORD-{id}"`
- Close button has `aria-label="Close receipt"`
- Print button has `aria-label="Print receipt"`
- Share button has `aria-label="Share receipt"`

### Property-Based Tests (fast-check)

Located in `src/components/OrderReceipt.pbt.test.tsx`.

Each test uses `@fast-check/vitest`'s `test.prop` and runs a minimum of 100 iterations (`numRuns: 100`).

**Arbitraries needed:**

```typescript
// Random Order generator
const orderArb = fc.record({
  id: fc.integer({ min: 1, max: 999999 }),
  user_id: fc.integer({ min: 1, max: 9999 }),
  user_name: fc.option(fc.string({ minLength: 1, maxLength: 50 }), { nil: undefined }),
  total_amount: fc.float({ min: 0, max: 9999, noNaN: true }).map(n => Math.round(n * 100) / 100),
  status: fc.constantFrom('pending', 'paid', 'completed', 'cancelled'),
  created_at: fc.date({ min: new Date(2020, 0, 1), max: new Date(2030, 11, 31) })
               .map(d => d.toISOString()),
  items: fc.array(
    fc.record({
      id: fc.integer({ min: 1, max: 9999 }),
      order_id: fc.integer({ min: 1, max: 9999 }),
      menu_item_id: fc.integer({ min: 1, max: 9999 }),
      quantity: fc.integer({ min: 1, max: 20 }),
      price: fc.float({ min: 1, max: 500, noNaN: true }).map(n => Math.round(n * 100) / 100),
      name: fc.string({ minLength: 1, maxLength: 60 }),
    }),
    { minLength: 0, maxLength: 15 }
  ),
});

const roleArb = fc.constantFrom<Role>('employee', 'vendor', 'admin');
```

**Property tests:**

```
// Feature: order-receipt-redesign, Property 1: Customer name visibility is role-gated
test.prop([orderArb, roleArb])('customer name visibility is role-gated', ...)

// Feature: order-receipt-redesign, Property 2: Brand name is always present
test.prop([orderArb, roleArb])('brand name is always present', ...)

// Feature: order-receipt-redesign, Property 3: Order ID is always formatted correctly
test.prop([orderArb])('order ID is always formatted correctly', ...)

// Feature: order-receipt-redesign, Property 4: Date formatting round-trip
test.prop([fc.date(...).map(d => d.toISOString())])('date formatting matches expected pattern', ...)

// Feature: order-receipt-redesign, Property 5: Item row count matches order items
test.prop([orderArb.filter(o => (o.items?.length ?? 0) > 0)])('item row count matches order items', ...)

// Feature: order-receipt-redesign, Property 6: Line total calculation is correct
test.prop([orderArb.filter(o => (o.items?.length ?? 0) > 0)])('line total calculation is correct', ...)

// Feature: order-receipt-redesign, Property 7: Grand total is formatted correctly
test.prop([orderArb])('grand total is formatted correctly', ...)

// Feature: order-receipt-redesign, Property 8: Share text contains all required fields
test.prop([orderArb.filter(o => (o.items?.length ?? 0) > 0)])('share text contains all required fields', ...)

// Feature: order-receipt-redesign, Property 9: Footer message is deterministic
test.prop([roleArb, fc.constantFrom('pending','paid','completed','cancelled')])('footer message is deterministic', ...)

// Feature: order-receipt-redesign, Property 10: Accent class is deterministic for role
test.prop([roleArb])('accent class is deterministic for role', ...)
```

### Integration / Smoke Tests

- Visual inspection at 320px, 640px, 768px, 1280px viewports
- Print preview in Chrome and Safari
- Web Share API on a real mobile device
- Focus trap: Tab key cycles only within the modal while open
- Focus return: focus returns to the trigger button after close
- Animation timing: open and close complete within 350ms
