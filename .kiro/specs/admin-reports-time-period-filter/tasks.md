# Implementation Plan: Admin Reports Time Period Filter

## Overview

This implementation adds comprehensive time period filtering to the Admin Dashboard Reports section. The feature will allow administrators to filter analytics data by preset time periods (Last 7/30 Days, This Week/Month, Last Month) and custom date ranges. All filtering will be performed client-side using the existing orders data, with filtered results reflected in summary cards, charts, and exports.

## Tasks

- [x] 1. Create date range utility functions and types
  - Create a new utility file `src/lib/dateUtils.ts` with TypeScript interfaces for `DateRange` and `FilterState`
  - Implement `getDateRange()` function that calculates start/end dates for all preset periods (last7, last30, thisWeek, thisMonth, lastMonth, custom)
  - Implement date range calculation logic with proper timezone handling
  - _Requirements: 2.2, 2.3, 2.4, 2.5, 2.6_

- [x] 1.1 Write property test for date range calculation correctness
  - **Property 1: Date Range Calculation Correctness**
  - **Validates: Requirements 2.2, 2.3, 2.4, 2.5, 2.6**
  - Test that for any current date and period type, start date ≤ end date and end date ≤ current date
  - Use fast-check to generate random dates and period types
  - Run minimum 100 iterations

- [x] 2. Create TimePeriodFilter component
  - [x] 2.1 Create new component file `src/components/TimePeriodFilter.tsx`
    - Define `TimePeriodFilterProps` interface with all required props
    - Implement horizontal button group for preset options (Last 7 Days, Last 30 Days, This Week, This Month, Last Month, Custom Range)
    - Add conditional date picker inputs that appear when "Custom Range" is selected
    - Style component to match existing design system (rounded-2xl, border styles, blue accent)
    - Make layout responsive (stack on mobile)
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5_

  - [x] 2.2 Implement custom date range validation
    - Add validation logic for custom date inputs (both dates required, start ≤ end, no future dates)
    - Display error messages for validation failures
    - Prevent filter application when validation fails
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_

  - [x] 2.3 Write property test for date range validation correctness
    - **Property 6: Date Range Validation Correctness**
    - **Validates: Requirements 6.2, 6.4**
    - Test that validation fails if and only if start date > end date
    - Use fast-check to generate random date pairs
    - Run minimum 100 iterations

- [x] 3. Integrate filter state into AdminDashboard
  - [x] 3.1 Add filter state management to AdminDashboard component
    - Add state variables: `timePeriod`, `customStartDate`, `customEndDate`, `isFilterLoading`
    - Set default filter to "Last 7 Days"
    - Implement filter change handlers
    - Add TimePeriodFilter component to Reports tab above summary cards
    - _Requirements: 1.5, 2.1, 8.1, 8.2, 8.3, 8.4_

  - [x] 3.2 Implement order filtering logic
    - Create `filteredOrders` computed value using `useMemo`
    - Filter orders based on selected date range with inclusive boundaries
    - Set time to start/end of day for proper comparison
    - _Requirements: 2.1, 2.7_

  - [x] 3.3 Write property test for order filtering inclusivity
    - **Property 2: Order Filtering Inclusivity**
    - **Validates: Requirements 2.1, 2.7**
    - Test that filtered orders include all and only orders within date range boundaries
    - Use fast-check to generate random order sets and date ranges
    - Run minimum 100 iterations

- [x] 4. Update summary cards with filtered data
  - [x] 4.1 Modify summary cards to use filteredOrders instead of orders
    - Update Total Revenue calculation to use filtered orders
    - Update Completed count to use filtered orders
    - Update Pending count to use filtered orders
    - Update Average Order Value calculation to use filtered orders
    - Handle empty filtered dataset (display ₹0 or 0)
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_

  - [x] 4.2 Write property test for summary metrics calculation
    - **Property 3: Summary Metrics Calculation**
    - **Validates: Requirements 3.2, 3.3, 3.4, 3.5**
    - Test that total revenue = sum of paid/completed orders, completed count = count of completed orders, pending count = count of paid orders, average = total/count or 0
    - Use fast-check to generate random order sets
    - Run minimum 100 iterations

- [x] 5. Checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Update daily revenue chart with filtered data
  - [x] 6.1 Create chart data aggregation utility functions
    - Implement `getDailyRevenueData()` function that aggregates orders by calendar day
    - Create map of all days in range with 0 revenue for days without orders
    - Implement weekly aggregation for date ranges > 90 days
    - Update chart title to reflect selected time period
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 9.5_

  - [x] 6.2 Integrate filtered data into daily revenue chart
    - Replace existing chart data preparation with new utility function
    - Pass filteredOrders and date range to data aggregation function
    - Add empty state handling (display message when no orders in range)
    - _Requirements: 4.1, 4.5_

  - [x] 6.3 Write property test for daily revenue aggregation completeness
    - **Property 4: Daily Revenue Aggregation Completeness**
    - **Validates: Requirements 4.2, 4.4, 4.5**
    - Test that aggregation produces data point for every day in range with correct sum
    - Use fast-check to generate random order sets and date ranges
    - Run minimum 100 iterations

  - [x] 6.4 Write property test for aggregation strategy switching
    - **Property 8: Aggregation Strategy Switching**
    - **Validates: Requirements 9.5**
    - Test that ranges > 90 days use weekly aggregation, ranges ≤ 90 days use daily
    - Use fast-check to generate random date ranges
    - Run minimum 100 iterations

- [x] 7. Update order status chart with filtered data
  - [x] 7.1 Create order status aggregation utility function
    - Implement `getOrderStatusData()` function that groups orders by status
    - Calculate count for each status
    - Return data in format compatible with PieChart component
    - _Requirements: 5.1, 5.2, 5.3, 5.4_

  - [x] 7.2 Integrate filtered data into order status chart
    - Replace existing chart data preparation with new utility function
    - Pass filteredOrders to aggregation function
    - Add empty state handling (display "No orders in selected period" message)
    - _Requirements: 5.1, 5.5_

  - [x] 7.3 Write property test for status distribution accuracy
    - **Property 5: Status Distribution Accuracy**
    - **Validates: Requirements 5.2, 5.3**
    - Test that sum of status counts equals total orders and each status count is correct
    - Use fast-check to generate random order sets
    - Run minimum 100 iterations

- [x] 8. Update export functions with filtered data
  - [x] 8.1 Modify Excel export to use filtered orders
    - Update `exportToExcel()` function to use filteredOrders instead of orders
    - Add header row indicating selected time period
    - Include time period information in exported data
    - _Requirements: 7.1, 7.3, 7.5_

  - [x] 8.2 Modify PDF export to use filtered orders
    - Update `exportToPDF()` function to use filteredOrders instead of orders
    - Add header indicating selected time period
    - Include time period information in exported document
    - _Requirements: 7.2, 7.4, 7.5_

  - [x] 8.3 Write property test for export data consistency
    - **Property 7: Export Data Consistency**
    - **Validates: Requirements 7.5**
    - Test that exported data contains exactly the same orders as filtered dataset
    - Use fast-check to generate random filtered order sets
    - Run minimum 100 iterations

- [x] 9. Add loading states and performance optimizations
  - [x] 9.1 Implement loading indicators
    - Add loading state during filter changes
    - Display visual loading indicator (spinner or skeleton)
    - Add 100ms debounce to prevent UI flicker
    - Maintain previous data visibility during transition
    - _Requirements: 9.1, 9.3_

  - [x] 9.2 Optimize client-side filtering performance
    - Ensure all filtering uses existing orders data (no additional API requests)
    - Verify filter updates complete within 500ms
    - Test with large order datasets (100+ orders)
    - _Requirements: 9.2, 9.4_

- [x] 10. Final checkpoint - Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [-] 11. Integration testing and polish
  - [x] 11.1 Write integration tests for filter UI interactions
    - Test preset button selection updates filter state
    - Test custom range input displays when "Custom Range" selected
    - Test validation error display for invalid date ranges
    - Test filter state persistence during tab navigation
    - Test filter reset on page refresh
    - _Requirements: 1.2, 1.3, 6.2, 8.1, 8.2, 8.3_

  - [x] 11.2 Write integration tests for filtered analytics updates
    - Test summary cards update when filter changes
    - Test charts update when filter changes
    - Test empty state display when no orders in range
    - Test export functions with filtered data
    - _Requirements: 3.1, 4.1, 5.1, 7.1, 7.2_

  - [ ] 11.3 Cross-browser testing and responsive design verification
    - Test date picker inputs across browsers (Chrome, Firefox, Safari)
    - Verify responsive layout on mobile devices
    - Test touch interactions on mobile
    - Verify all transitions and animations work smoothly

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Property tests validate universal correctness properties using fast-check library
- Integration tests validate UI behavior and user interactions
- All filtering is performed client-side for optimal performance
- Filter state persists during tab navigation but resets on page refresh
