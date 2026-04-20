# Design Document: Admin Order Receipt View

## Overview

This feature adds order receipt viewing functionality to the AdminDashboard component's Recent Sales section. The implementation will mirror the existing receipt modal pattern from VendorDashboard, providing admins with detailed order information when clicking on any order in the Recent Sales list.

The feature enhances the admin experience by enabling quick access to complete order details without navigating away from the dashboard overview. This aligns with the existing design patterns in the application and reuses proven UI components and interaction patterns.

## Architecture

### Component Structure

The implementation follows a single-component approach with modal state management:

```
AdminDashboard (existing component)
├── State Management
│   ├── selectedOrder: Order | null (new)
│   └── existing state (orders, menu, activeTab, etc.)
├── Recent Sales Section (existing)
│   └── Order Entries (enhanced with click handlers)
└── Receipt Modal (new)
    ├── Modal Overlay
    ├── Modal Content
    │   ├── Header Section
    │   ├── Customer Info Section
    │   ├── Order Date Section
    │   ├── Payment Status Section
    │   ├── Order Items Section
    │   └── Total Amount Section
    └── Close Button
```

### Design Rationale

**Why Single Component Approach:**
- The receipt modal is tightly coupled to AdminDashboard's order data
- No need for cross-component state sharing
- Simpler implementation with direct access to orders array
- Consistent with VendorDashboard's implementation pattern

**Why Reuse VendorDashboard Pattern:**
- Proven UX pattern already familiar to vendor users
- Consistent visual language across admin and vendor interfaces
- Reduces cognitive load for users who access both dashboards
- Leverages existing design tokens and styling patterns

## Components and Interfaces

### State Management

**New State Variable:**
```typescript
const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
```

**Purpose:** Tracks which order's receipt is currently being displayed. When `null`, no modal is shown. When set to an `Order` object, the receipt modal renders with that order's details.

### Event Handlers

**handleOrderClick:**
```typescript
const handleOrderClick = (order: Order) => {
  setSelectedOrder(order);
};
```

**Purpose:** Opens the receipt modal when an order entry is clicked. Sets the selected order to trigger modal rendering.

**handleCloseReceipt:**
```typescript
const handleCloseReceipt = () => {
  setSelectedOrder(null);
};
```

**Purpose:** Closes the receipt modal by clearing the selected order state. Can be triggered by close button click, overlay click, or Escape key press.

### UI Modifications

**Recent Sales Order Entries:**

Current implementation:
```tsx
<div key={order.id} className="p-6 hover:bg-slate-50/50 transition-colors">
```

Enhanced implementation:
```tsx
<div 
  key={order.id} 
  onClick={() => handleOrderClick(order)}
  className="p-6 hover:bg-slate-50/50 transition-colors cursor-pointer"
>
```

**Changes:**
- Add `onClick` handler to trigger modal
- Add `cursor-pointer` class for visual feedback
- Maintain existing hover state styling

### Receipt Modal Component

The modal will be rendered conditionally using AnimatePresence from Framer Motion:

```tsx
<AnimatePresence>
  {selectedOrder && (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4">
      {/* Overlay */}
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={handleCloseReceipt}
        className="absolute inset-0 bg-slate-900/80 backdrop-blur-md"
      />
      
      {/* Modal Content */}
      <motion.div 
        initial={{ opacity: 0, y: '100%' }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: '100%' }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        className="relative bg-white rounded-t-[2rem] sm:rounded-[3rem] w-full max-w-md shadow-2xl flex flex-col"
        style={{ maxHeight: 'calc(100vh - 4rem - env(safe-area-inset-bottom, 0px))' }}
      >
        {/* Modal sections... */}
      </motion.div>
    </div>
  )}
</AnimatePresence>
```

**Modal Structure:**

1. **Header Section:**
   - Receipt icon with blue background (matching admin theme)
   - "Order Receipt" title
   - Order ID in format "#ORD-{id}"
   - Close button (X icon)

2. **Customer Info Section:**
   - Users icon
   - "CUSTOMER" label
   - Customer name from `order.user_name`

3. **Order Date Section:**
   - Calendar icon
   - "ORDER DATE" label
   - Formatted date and time from `order.created_at`

4. **Payment Status Section:**
   - CreditCard icon
   - "PAYMENT STATUS" label
   - Status badge with color coding:
     - `paid`: green background, "✓ Paid"
     - `completed`: blue background, "✓ Completed"
     - other: slate background, status text

5. **Order Items Section:**
   - Package icon
   - "ORDER ITEMS" label
   - List of items with:
     - Quantity badge (blue background for admin theme)
     - Item name
     - Subtotal (quantity × price)

6. **Total Amount Section:**
   - Dashed border separator
   - "Total Amount" label
   - Total in blue color (admin theme)

## Data Models

### Order Interface (existing)

```typescript
export interface Order {
  id: number;
  user_id: number;
  user_name?: string;
  total_amount: number;
  status: 'pending' | 'paid' | 'completed' | 'cancelled';
  payment_id?: string;
  qr_code?: string;
  created_at: string;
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

**Data Flow:**
1. Orders are fetched via `fetchOrders()` and stored in `orders` state
2. Recent Sales displays `orders.slice(0, 5)`
3. When user clicks an order, that order object is passed to `setSelectedOrder()`
4. Modal reads from `selectedOrder` state to display all fields
5. When modal closes, `selectedOrder` is set back to `null`

**Data Integrity:**
- Order data is already validated by the API
- No transformation needed - direct display of order properties
- Currency formatting uses existing patterns (₹ symbol)
- Date formatting uses `toLocaleString()` for consistency

## Error Handling

### Missing Data Scenarios

**Missing user_name:**
```typescript
{selectedOrder.user_name || 'Unknown Customer'}
```

**Missing items array:**
```typescript
{selectedOrder.items?.map(...) || <p>No items found</p>}
```

**Invalid date:**
```typescript
try {
  new Date(selectedOrder.created_at).toLocaleString(...)
} catch {
  return 'Invalid date';
}
```

### Edge Cases

1. **Empty items array:** Display "No items found" message
2. **Zero total_amount:** Display "₹0" (valid scenario for comped orders)
3. **Unknown status:** Display status text as-is with default slate styling
4. **Long customer names:** Use text truncation with ellipsis
5. **Many items:** Modal content is scrollable, handles any number of items

### User Interaction Errors

**Rapid clicking:** React's state batching prevents multiple modals from opening

**Click during data refresh:** Modal displays the order data from the moment of click, unaffected by background refresh

**Keyboard navigation:** Escape key handler prevents modal from getting stuck open

## Testing Strategy

### Unit Tests

**Test Suite: AdminDashboard Receipt Modal**

1. **Modal State Management:**
   - Test that clicking an order sets `selectedOrder` state
   - Test that closing modal clears `selectedOrder` state
   - Test that modal renders when `selectedOrder` is not null
   - Test that modal does not render when `selectedOrder` is null

2. **Order Entry Click Handler:**
   - Test that clicking an order entry calls `handleOrderClick` with correct order
   - Test that cursor changes to pointer on hover
   - Test that hover state applies correct background color

3. **Modal Close Functionality:**
   - Test that clicking close button calls `handleCloseReceipt`
   - Test that clicking overlay calls `handleCloseReceipt`
   - Test that Escape key calls `handleCloseReceipt`

4. **Data Display:**
   - Test that order ID displays in correct format "#ORD-{id}"
   - Test that customer name displays correctly
   - Test that date formats correctly
   - Test that payment status displays with correct styling
   - Test that order items display with correct quantities and prices
   - Test that total amount displays correctly

5. **Edge Cases:**
   - Test handling of missing `user_name` (displays "Unknown Customer")
   - Test handling of missing `items` array (displays "No items found")
   - Test handling of empty `items` array
   - Test handling of unknown status values
   - Test currency formatting with various amounts

6. **Accessibility:**
   - Test that order entries are keyboard accessible
   - Test that Enter key opens modal
   - Test that Space key opens modal
   - Test that Escape key closes modal
   - Test that close button is keyboard accessible
   - Test that modal has appropriate ARIA attributes

### Integration Tests

1. **End-to-End Flow:**
   - Test complete flow: dashboard load → click order → view receipt → close modal
   - Test that modal displays correct data from orders array
   - Test that closing modal returns to dashboard state

2. **Data Refresh:**
   - Test that auto-refresh updates orders while modal is closed
   - Test that modal displays snapshot of order data at time of opening

### Visual Regression Tests

1. **Modal Appearance:**
   - Test modal layout on desktop viewport
   - Test modal layout on mobile viewport
   - Test modal animations (open/close)
   - Test status badge colors for different statuses
   - Test scrolling behavior with many items

2. **Hover States:**
   - Test order entry hover state
   - Test close button hover state

### Manual Testing Checklist

- [ ] Click each order in Recent Sales opens correct receipt
- [ ] Receipt displays all order information accurately
- [ ] Close button closes modal
- [ ] Clicking overlay closes modal
- [ ] Escape key closes modal
- [ ] Modal is responsive on mobile devices
- [ ] Modal scrolls correctly with many items
- [ ] Animations are smooth
- [ ] Keyboard navigation works correctly
- [ ] Screen reader announces modal content correctly

## Implementation Notes

### Import Additions

Add Receipt icon to existing imports:
```typescript
import { ..., Receipt } from 'lucide-react';
```

### Styling Consistency

**Admin Theme Colors:**
- Primary: Blue (`blue-500`, `blue-600`)
- Success: Green (`green-50`, `green-600`)
- Info: Blue (`blue-50`, `blue-600`)
- Neutral: Slate (`slate-50`, `slate-400`)

**VendorDashboard uses Orange theme, AdminDashboard uses Blue theme:**
- Quantity badges: `bg-blue-500` (admin) vs `bg-orange-500` (vendor)
- Total amount: `text-blue-500` (admin) vs `text-orange-500` (vendor)
- Header icon background: `bg-blue-500` (admin) vs `bg-orange-500` (vendor)

### Responsive Design

**Mobile (< 640px):**
- Modal slides up from bottom
- Rounded top corners only
- Full width
- Drag handle indicator at top

**Desktop (≥ 640px):**
- Modal centers on screen
- Fully rounded corners
- Max width 28rem (448px)
- No drag handle

### Animation Parameters

**Modal Entry:**
- Initial: `opacity: 0, y: '100%'`
- Animate: `opacity: 1, y: 0`
- Transition: `spring` with `damping: 25, stiffness: 200`

**Modal Exit:**
- Exit: `opacity: 0, y: '100%'`

**Overlay:**
- Initial: `opacity: 0`
- Animate: `opacity: 1`
- Exit: `opacity: 0`

### Z-Index Management

Modal uses `z-50` to ensure it appears above all dashboard content, including:
- Navigation tabs
- Action buttons
- Charts and graphs
- Other modals (menu item edit modal uses lower z-index)

### Accessibility Attributes

```tsx
<div 
  role="dialog"
  aria-modal="true"
  aria-labelledby="receipt-modal-title"
>
  <h3 id="receipt-modal-title">Order Receipt</h3>
  {/* ... */}
</div>
```

**Focus Management:**
- When modal opens, focus moves to close button
- Focus trap prevents tabbing outside modal
- When modal closes, focus returns to clicked order entry

**Keyboard Support:**
- Enter/Space on order entry: Open modal
- Escape: Close modal
- Tab: Navigate within modal
- Shift+Tab: Navigate backwards within modal

## Future Enhancements

**Out of Scope for Current Implementation:**

1. **Print Receipt:** Add print button to generate printable receipt
2. **Email Receipt:** Send receipt to customer email
3. **Receipt History:** View all receipts for a specific customer
4. **Order Actions:** Cancel, refund, or modify orders from receipt modal
5. **Receipt Export:** Download receipt as PDF
6. **Order Notes:** Add admin notes to orders
7. **Customer Contact:** Quick link to contact customer

These enhancements can be added in future iterations without modifying the core receipt viewing functionality.
