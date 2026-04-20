# Implementation Plan: Admin Order Receipt View

## Overview

This implementation adds order receipt viewing functionality to the AdminDashboard component's Recent Sales section. The feature enables admins to click on any order in the Recent Sales list to view a detailed receipt modal with complete order information. The implementation follows the existing VendorDashboard receipt modal pattern, ensuring consistency across the application.

## Tasks

- [x] 1. Add state management and event handlers
  - Add `selectedOrder` state variable to track which order's receipt is displayed
  - Implement `handleOrderClick` function to open receipt modal
  - Implement `handleCloseReceipt` function to close receipt modal
  - Add Receipt icon to existing lucide-react imports
  - _Requirements: 1.1, 3.1, 3.2_

- [x] 2. Enhance Recent Sales order entries with click functionality
  - [x] 2.1 Add onClick handler to order entries
    - Add `onClick={() => handleOrderClick(order)}` to order entry div
    - Add `cursor-pointer` class to order entry div for visual feedback
    - Maintain existing hover state styling
    - _Requirements: 1.1, 2.1, 2.2_
  
  - [ ]* 2.2 Write unit tests for order entry click behavior
    - Test that clicking an order entry calls handleOrderClick with correct order
    - Test that cursor changes to pointer on hover
    - Test that hover state applies correct background color
    - _Requirements: 2.1, 2.2_

- [x] 3. Implement receipt modal component
  - [x] 3.1 Create modal overlay and container structure
    - Use AnimatePresence to conditionally render modal based on selectedOrder state
    - Create fixed overlay with backdrop blur and click handler to close modal
    - Create modal content container with responsive design (mobile bottom sheet, desktop centered)
    - Add spring animation for smooth entry/exit transitions
    - _Requirements: 1.1, 3.3, 4.7_
  
  - [x] 3.2 Build modal header section
    - Add Receipt icon with blue background (admin theme)
    - Display "Order Receipt" title
    - Display order ID in format "#ORD-{id}"
    - Add close button with X icon
    - _Requirements: 1.2, 1.8, 4.1, 4.3_
  
  - [x] 3.3 Build customer information section
    - Add Users icon
    - Display "CUSTOMER" label
    - Display customer name from order.user_name with fallback to "Unknown Customer"
    - _Requirements: 1.3, 4.2, 4.3, 5.1_
  
  - [x] 3.4 Build order date section
    - Add Calendar icon
    - Display "ORDER DATE" label
    - Format and display date/time from order.created_at using toLocaleString()
    - Handle invalid date errors gracefully
    - _Requirements: 1.4, 4.2, 4.3, 5.1_
  
  - [x] 3.5 Build payment status section
    - Add CreditCard icon
    - Display "PAYMENT STATUS" label
    - Display status badge with color coding (green for paid, blue for completed, slate for others)
    - _Requirements: 1.5, 4.2, 4.3, 4.4, 5.1_
  
  - [x] 3.6 Build order items section
    - Add Package icon
    - Display "ORDER ITEMS" label
    - Map through order.items array to display each item
    - For each item: show quantity badge (blue background), item name, and subtotal (quantity × price)
    - Handle missing or empty items array with "No items found" message
    - _Requirements: 1.6, 4.2, 4.3, 4.5, 5.2, 5.3_
  
  - [x] 3.7 Build total amount section
    - Add dashed border separator
    - Display "Total Amount" label
    - Display total in blue color (admin theme) with rupee symbol
    - Format currency with two decimal places where appropriate
    - _Requirements: 1.7, 4.2, 4.6, 5.4, 5.5_

- [ ]* 4. Add accessibility features
  - Make order entries keyboard accessible (Enter/Space key support)
  - Add appropriate ARIA attributes to modal (role="dialog", aria-modal="true", aria-labelledby)
  - Implement Escape key handler to close modal
  - Ensure close button is keyboard accessible
  - Add focus management (focus moves to close button when modal opens)
  - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_

- [ ]* 5. Write unit tests for modal functionality
  - Test that modal renders when selectedOrder is not null
  - Test that modal does not render when selectedOrder is null
  - Test that clicking close button calls handleCloseReceipt
  - Test that clicking overlay calls handleCloseReceipt
  - Test that Escape key calls handleCloseReceipt
  - Test order ID displays in correct format "#ORD-{id}"
  - Test customer name displays correctly
  - Test date formats correctly
  - Test payment status displays with correct styling for different statuses
  - Test order items display with correct quantities and prices
  - Test total amount displays correctly
  - Test handling of missing user_name (displays "Unknown Customer")
  - Test handling of missing items array (displays "No items found")
  - Test handling of empty items array
  - Test currency formatting with various amounts
  - _Requirements: 1.1-1.8, 4.1-4.7, 5.1-5.5_

- [ ]* 6. Write integration tests
  - Test complete flow: dashboard load → click order → view receipt → close modal
  - Test that modal displays correct data from orders array
  - Test that closing modal returns to dashboard state
  - Test that auto-refresh updates orders while modal is closed
  - _Requirements: 1.1-1.8, 3.1-3.4_

- [x] 7. Checkpoint - Verify implementation
  - Ensure all tests pass
  - Manually test on both desktop and mobile viewports
  - Verify animations are smooth
  - Verify keyboard navigation works correctly
  - Ask the user if questions arise

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- The design uses TypeScript/React, so all implementation will be in TypeScript
- Modal uses z-50 to ensure it appears above all dashboard content
- Admin theme uses blue colors (vs orange for vendor theme)
- Modal is responsive: slides up from bottom on mobile, centers on desktop
- All order data is already validated by the API, no transformation needed
