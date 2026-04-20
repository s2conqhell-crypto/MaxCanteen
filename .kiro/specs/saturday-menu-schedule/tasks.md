# Implementation Plan: Saturday Menu Schedule

## Overview

This implementation plan breaks down the Saturday menu schedule feature into discrete coding tasks. The backend already contains Saturday time-slot filtering logic in `/api/menu/today`. This plan focuses on completing the feature by adding:

1. Backend API endpoints for daily menu management (POST/GET/DELETE `/api/daily-menu`)
2. Enhanced order validation for Saturday meal periods
3. Vendor dashboard Saturday menu assignment UI
4. Employee dashboard meal period indicator and cart validation
5. Property-based tests for 10 correctness properties
6. Unit tests for components and APIs
7. Integration tests for end-to-end flows

All implementation will be in TypeScript, matching the existing codebase.

## Tasks

- [x] 1. Set up property-based testing infrastructure
  - Install `fast-check` library for property-based testing
  - Configure test setup to support property-based tests with minimum 100 iterations
  - Create utility functions for generating test data (random times, dates, menu items)
  - _Requirements: All (testing foundation)_

- [x] 2. Implement backend API endpoints for daily menu management
  - [x] 2.1 Create POST /api/daily-menu endpoint with Saturday validation
    - Implement request handler accepting `{ date: string, menuItemIds: number[] }`
    - Add date parsing and Saturday detection logic
    - Implement category validation: reject snacks, validate breakfast/lunch match
    - Insert validated assignments into `daily_menu` table
    - Return success response with count and any validation errors
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_
  
  - [x] 2.2 Write property test for category mismatch validation
    - **Property 4: Category Mismatch Validation**
    - **Validates: Requirements 3.3, 3.4**
    - Generate random menu items with mismatched categories for meal periods
    - Assert assignment is rejected with validation error
    - Use fast-check with 100 iterations
  
  - [x] 2.3 Create GET /api/daily-menu/:date endpoint
    - Implement request handler to retrieve menu assignments for a specific date
    - Join `daily_menu` with `menu_items` to return full item details
    - Return response with date and array of assigned items
    - _Requirements: 3.6_
  
  - [x] 2.4 Create DELETE /api/daily-menu/:date endpoint
    - Implement request handler to remove all assignments for a date
    - Return success response with count of deleted assignments
    - _Requirements: 3.6_
  
  - [x] 2.5 Write unit tests for daily menu API endpoints
    - Test successful assignment of valid items
    - Test rejection of snacks category on Saturday
    - Test category mismatch detection
    - Test duplicate assignment handling
    - Test GET endpoint returns correct assignments
    - Test DELETE endpoint removes assignments
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_

- [x] 3. Enhance order validation for Saturday meal periods
  - [x] 3.1 Add Saturday meal period validation to POST /api/orders
    - Detect if current date is Saturday
    - Calculate current meal period (breakfast/lunch/closed)
    - Reject orders during closed windows with error message
    - Validate all order items match current meal period category
    - Return appropriate error messages for validation failures
    - _Requirements: 6.1, 6.2, 6.3, 6.4_
  
  - [x] 3.2 Write property test for order rejection outside meal periods
    - **Property 6: Order Rejection Outside Meal Periods**
    - **Validates: Requirements 6.3**
    - Generate random times outside meal periods and random orders
    - Assert order is rejected with error message
    - Use fast-check with 100 iterations
  
  - [x] 3.3 Write property test for cart category validation
    - **Property 7: Cart Category Validation**
    - **Validates: Requirements 6.4**
    - Generate random carts with category mismatches
    - Assert validation error is returned
    - Use fast-check with 100 iterations
  
  - [x] 3.4 Write unit tests for order validation
    - Test order rejection during closed window
    - Test order rejection with wrong category items
    - Test successful order during valid meal period
    - Test error message content
    - _Requirements: 6.1, 6.2, 6.3, 6.4_

- [x] 4. Checkpoint - Ensure backend tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Create utility functions for Saturday meal period logic
  - [x] 5.1 Create shared utility module for meal period calculations
    - Implement `getSaturdayMealPeriod(date: Date)` function returning 'breakfast' | 'lunch' | 'closed'
    - Implement `isSaturday(date: Date)` function
    - Implement `getNextMealPeriod(date: Date)` function for closed window messaging
    - Implement time-to-minutes conversion helper
    - Export constants for meal period boundaries (BREAKFAST_START, BREAKFAST_END, LUNCH_START, LUNCH_END)
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 5.2_
  
  - [x] 5.2 Write property test for closed window detection
    - **Property 1: Closed Window Detection**
    - **Validates: Requirements 1.3, 2.3**
    - Generate random times outside meal periods (0-539, 691-719, 901-1439 minutes)
    - Assert meal period function returns 'closed'
    - Use fast-check with 100 iterations
  
  - [x] 5.3 Write property test for next meal period calculation
    - **Property 5: Next Meal Period Calculation**
    - **Validates: Requirements 5.2**
    - Generate random times in closed windows
    - Assert correct next period is calculated (breakfast if before 9:00, lunch if 11:30-12:00, next Saturday if after 15:00)
    - Use fast-check with 100 iterations
  
  - [x] 5.4 Write unit tests for utility functions
    - Test boundary conditions (9:00, 11:30, 12:00, 15:00)
    - Test Saturday detection for various dates
    - Test next meal period calculation for all closed windows
    - _Requirements: 1.1, 1.2, 1.3, 5.2_

- [x] 6. Implement vendor dashboard Saturday menu assignment UI
  - [x] 6.1 Create SaturdayMenuAssignment component
    - Create new React component with date picker (Saturday-only filter)
    - Implement state management for selected date and item selections
    - Add two-column layout: breakfast items and lunch items
    - Filter menu items by category and display in appropriate columns
    - Add checkboxes for item selection
    - Implement "Assign to Saturday" button with API call to POST /api/daily-menu
    - Display success/error feedback with validation messages
    - Show visual indication of already-assigned items
    - _Requirements: 3.1, 3.2, 3.6_
  
  - [x] 6.2 Integrate SaturdayMenuAssignment into VendorDashboard
    - Add new tab or section for "Saturday Menu" in VendorDashboard component
    - Wire up component with existing menu data fetching
    - Add navigation and routing if needed
    - _Requirements: 3.1, 3.2_
  
  - [x] 6.3 Write unit tests for SaturdayMenuAssignment component
    - Test Saturday date filtering in date picker
    - Test category-based item separation (breakfast vs lunch columns)
    - Test bulk assignment submission
    - Test error display for validation failures
    - Test success feedback display
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.6_

- [x] 7. Implement employee dashboard meal period indicator
  - [x] 7.1 Create MealPeriodIndicator component
    - Create React component accepting `currentPeriod`, `periodLabel`, `nextPeriod` props
    - Implement UI display for open periods (green indicator with time range)
    - Implement UI display for closed periods (red indicator with next opening time)
    - Add color coding and visual styling
    - _Requirements: 5.1, 5.2, 5.3, 5.4_
  
  - [x] 7.2 Integrate MealPeriodIndicator into EmployeeDashboard
    - Add meal period detection logic using utility functions
    - Calculate current period and next period on component mount and refresh
    - Add 60-second interval timer for automatic period updates on Saturdays
    - Position indicator at top of menu display area
    - Add transition animations between states
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 10.1, 10.2, 10.3, 10.4_
  
  - [x] 7.3 Write unit tests for MealPeriodIndicator component
    - Test display for breakfast period
    - Test display for lunch period
    - Test display for closed window
    - Test next period calculation display
    - Test color coding
    - _Requirements: 5.1, 5.2, 5.3, 5.4_

- [x] 8. Implement cart validation and clearing logic
  - [x] 8.1 Add meal period transition detection to EmployeeDashboard
    - Implement `useEffect` hook to track previous meal period
    - Add 60-second interval check for meal period changes on Saturdays
    - Detect when meal period transitions (breakfast → closed, closed → lunch, lunch → closed)
    - Clear cart state when transition is detected
    - Display toast notification when cart is cleared
    - _Requirements: 6.5, 10.1, 10.2, 10.3, 10.5_
  
  - [x] 8.2 Add pre-checkout cart validation
    - Implement `validateCartForSaturday` function
    - Check if canteen is closed and disable checkout
    - Validate all cart items match current meal period category
    - Display validation error messages before order submission
    - Disable checkout button when validation fails
    - _Requirements: 6.4, 6.5_
  
  - [x] 8.3 Write unit tests for cart validation logic
    - Test cart clears on meal period transition
    - Test cart validation before checkout
    - Test notification display
    - Test checkout button disabled state
    - _Requirements: 6.4, 6.5, 10.5_

- [x] 9. Checkpoint - Ensure frontend tests pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 10. Write property-based tests for menu filtering logic
  - [x] 10.1 Write property test for meal period category filtering
    - **Property 2: Meal Period Category Filtering**
    - **Validates: Requirements 1.4, 2.1, 2.2**
    - Generate random times within meal periods and random menu items
    - Assert returned items match current period category (breakfast during breakfast, lunch during lunch)
    - Use fast-check with 100 iterations
  
  - [x] 10.2 Write property test for snacks exclusion on Saturday
    - **Property 3: Snacks Exclusion on Saturday**
    - **Validates: Requirements 2.4**
    - Generate random Saturday times and menus containing snacks items
    - Assert no snacks category items in returned menu
    - Use fast-check with 100 iterations
  
  - [x] 10.3 Write property test for consistent availability filtering
    - **Property 8: Consistent Availability Filtering**
    - **Validates: Requirements 7.4, 9.4**
    - Generate random menu items with various is_available/is_deleted states
    - Assert only items with is_available=1 and is_deleted=0 are returned
    - Test for both Saturday and non-Saturday dates
    - Use fast-check with 100 iterations
  
  - [x] 10.4 Write property test for non-Saturday behavior preservation
    - **Property 9: Non-Saturday Behavior Preservation**
    - **Validates: Requirements 8.1, 8.2, 8.3, 8.4**
    - Generate random non-Saturday dates (day 0-5)
    - Assert no meal period filtering is applied
    - Assert all assigned items are returned regardless of category
    - Use fast-check with 100 iterations
  
  - [x] 10.5 Write property test for response field completeness
    - **Property 10: Response Field Completeness**
    - **Validates: Requirements 9.1, 9.3**
    - Generate random dates (Saturday and non-Saturday)
    - Assert all menu items in response include required fields: id, name, description, price, category, image_url, is_available, stock
    - Use fast-check with 100 iterations

- [x] 11. Write integration tests for end-to-end flows
  - [x] 11.1 Write integration test for complete Saturday flow
    - Test vendor assigns items to Saturday
    - Test employee views menu during breakfast period (9:00-11:30)
    - Test employee places order with breakfast items
    - Simulate time transition to closed window (11:35)
    - Test employee cart is cleared
    - Simulate time transition to lunch period (12:05)
    - Test employee views lunch menu
    - Test employee places order with lunch items
    - _Requirements: 1.1, 1.2, 2.1, 2.2, 3.1, 3.2, 6.1, 6.2, 10.1, 10.2, 10.3, 10.5_
  
  - [x] 11.2 Write integration test for fallback behavior
    - Test no daily_menu entries exist for Saturday
    - Test system returns all breakfast items during breakfast period
    - Test system returns all lunch items during lunch period
    - Test items still filtered by is_available and is_deleted
    - _Requirements: 7.1, 7.2, 7.3, 7.4_
  
  - [x] 11.3 Write integration test for cross-day boundary
    - Test Friday 11:59 PM → Saturday 12:00 AM transition
    - Test Saturday logic activates at midnight
    - Test Saturday 11:59 PM → Sunday 12:00 AM transition
    - Test Saturday logic deactivates at midnight
    - _Requirements: 8.1, 8.2, 8.3, 8.4_

- [x] 12. Add database indexes for performance optimization
  - Add index on `daily_menu.date` for faster date-based lookups
  - Add composite index on `menu_items(category, is_available, is_deleted)` for filtered queries
  - Test query performance with indexes
  - _Requirements: All (performance)_

- [x] 13. Final checkpoint - Comprehensive testing and validation
  - Run all unit tests and ensure they pass
  - Run all property-based tests and ensure they pass
  - Run all integration tests and ensure they pass
  - Manually test vendor assignment flow
  - Manually test employee ordering flow during breakfast period
  - Manually test employee ordering flow during lunch period
  - Manually test closed window behavior
  - Manually test cart clearing on meal period transition
  - Manually test fallback behavior when no daily menu is set
  - Manually test non-Saturday days for regression
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Property-based tests use fast-check library with minimum 100 iterations
- All property tests include comment tags linking to design document properties
- Checkpoints ensure incremental validation at key milestones
- The backend already has Saturday time-slot logic in `/api/menu/today` - we're building on that foundation
- TypeScript is used throughout to match the existing codebase
- Integration tests simulate time transitions to test meal period changes
