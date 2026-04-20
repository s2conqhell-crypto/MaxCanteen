# Requirements Document

## Introduction

This document specifies requirements for Saturday-specific menu availability with separate breakfast and lunch time slots. Currently, the system has basic Saturday time-window logic that shows a "closed window" message and filters menu items by category based on time. However, the system lacks proper support for vendors to manage Saturday-specific menu items, track inventory separately for each meal period, and provide clear visibility into which items are available during each time slot.

This feature will enable the canteen to operate on Saturdays with distinct breakfast and lunch periods, each with their own menu items, inventory tracking, and time-based availability rules.

## Glossary

- **Menu_System**: The backend and frontend components responsible for managing, storing, and displaying menu items
- **Daily_Menu**: The database table that links menu items to specific dates
- **Meal_Period**: A time-bounded window during which specific menu items are available (e.g., Saturday breakfast: 9:00-11:30 AM)
- **Vendor_Dashboard**: The interface used by vendors to manage menu items, inventory, and daily menu assignments
- **Employee_Dashboard**: The interface used by employees to view available menu items and place orders
- **Time_Slot**: A specific time range during which the canteen is open for a particular meal period
- **Inventory**: The stock quantity available for a menu item
- **Category**: The meal type classification of a menu item (breakfast, lunch, snacks)

## Requirements

### Requirement 1: Saturday Meal Period Definition

**User Story:** As a system administrator, I want Saturday to have two distinct meal periods with defined time windows, so that the canteen can operate with separate breakfast and lunch services.

#### Acceptance Criteria

1. THE Menu_System SHALL define Saturday breakfast period as 9:00 AM to 11:30 AM
2. THE Menu_System SHALL define Saturday lunch period as 12:00 PM to 3:00 PM
3. WHEN the current time is outside both meal periods on Saturday, THE Menu_System SHALL treat the canteen as closed
4. WHEN the current time is within a meal period on Saturday, THE Menu_System SHALL display only items assigned to that meal period

### Requirement 2: Time-Based Menu Filtering

**User Story:** As an employee, I want to see only the menu items available during the current meal period on Saturday, so that I can order appropriate items for the current time.

#### Acceptance Criteria

1. WHEN the current time is within Saturday breakfast period (9:00-11:30 AM), THE Menu_System SHALL return only menu items with category 'breakfast' that are assigned to today's date
2. WHEN the current time is within Saturday lunch period (12:00-3:00 PM), THE Menu_System SHALL return only menu items with category 'lunch' that are assigned to today's date
3. WHEN the current time is outside both meal periods on Saturday, THE Menu_System SHALL return an empty menu list
4. WHEN a menu item has category 'snacks', THE Menu_System SHALL NOT display it on Saturdays regardless of time
5. FOR ALL Saturday meal periods, THE Menu_System SHALL filter items based on both time-based meal period AND daily_menu table assignments

### Requirement 3: Vendor Menu Assignment for Saturday

**User Story:** As a vendor, I want to assign menu items to Saturday's breakfast and lunch periods separately, so that I can manage different offerings for each meal period.

#### Acceptance Criteria

1. WHEN assigning menu items to Saturday, THE Vendor_Dashboard SHALL allow vendors to select items for breakfast period
2. WHEN assigning menu items to Saturday, THE Vendor_Dashboard SHALL allow vendors to select items for lunch period
3. THE Vendor_Dashboard SHALL prevent vendors from assigning 'lunch' category items to Saturday breakfast period
4. THE Vendor_Dashboard SHALL prevent vendors from assigning 'breakfast' category items to Saturday lunch period
5. WHEN a vendor assigns items to Saturday, THE Menu_System SHALL store the assignments in the daily_menu table with the Saturday date
6. THE Vendor_Dashboard SHALL display a clear indication of which meal period each assigned item belongs to

### Requirement 4: Inventory Management for Saturday Meal Periods

**User Story:** As a vendor, I want to manage inventory separately for Saturday breakfast and lunch periods, so that I can track stock accurately for each meal service.

#### Acceptance Criteria

1. WHEN a vendor sets inventory for a menu item on Saturday, THE Menu_System SHALL apply that inventory to the specific meal period based on the item's category
2. WHEN an order is placed during Saturday breakfast period, THE Menu_System SHALL decrement inventory for breakfast items only
3. WHEN an order is placed during Saturday lunch period, THE Menu_System SHALL decrement inventory for lunch items only
4. WHEN Saturday breakfast period ends, THE Menu_System SHALL preserve remaining breakfast item inventory
5. WHEN Saturday lunch period begins, THE Menu_System SHALL use the inventory values set for lunch items

### Requirement 5: Employee Dashboard Saturday Display

**User Story:** As an employee, I want to see clear information about Saturday meal periods and available items, so that I understand when I can order and what is available.

#### Acceptance Criteria

1. WHEN viewing the menu on Saturday during a closed window, THE Employee_Dashboard SHALL display a message indicating the canteen is closed
2. WHEN viewing the menu on Saturday during a closed window, THE Employee_Dashboard SHALL display the next available meal period time
3. WHEN viewing the menu on Saturday during breakfast period, THE Employee_Dashboard SHALL display "Breakfast: 9:00-11:30 AM" as the current meal period
4. WHEN viewing the menu on Saturday during lunch period, THE Employee_Dashboard SHALL display "Lunch: 12:00-3:00 PM" as the current meal period
5. WHEN viewing the menu on Saturday, THE Employee_Dashboard SHALL display only items available for the current meal period

### Requirement 6: Order Placement Time Validation

**User Story:** As an employee, I want the system to validate my order timing on Saturday, so that I cannot place orders outside of meal period windows.

#### Acceptance Criteria

1. WHEN an employee attempts to place an order on Saturday during breakfast period, THE Menu_System SHALL allow orders containing only breakfast items
2. WHEN an employee attempts to place an order on Saturday during lunch period, THE Menu_System SHALL allow orders containing only lunch items
3. WHEN an employee attempts to place an order on Saturday outside meal periods, THE Menu_System SHALL reject the order with an error message
4. IF an employee's cart contains items from the wrong meal period, THEN THE Menu_System SHALL display a validation error before order submission
5. WHEN the meal period changes while an employee has items in cart, THE Menu_System SHALL clear the cart and notify the employee

### Requirement 7: Fallback Menu Behavior for Saturday

**User Story:** As a vendor, I want the system to show all available items of the appropriate category when no specific daily menu is set for Saturday, so that employees can still order even if I forget to set the daily menu.

#### Acceptance Criteria

1. WHEN no daily_menu entries exist for Saturday breakfast period, THE Menu_System SHALL return all available breakfast items
2. WHEN no daily_menu entries exist for Saturday lunch period, THE Menu_System SHALL return all available lunch items
3. WHEN daily_menu entries exist for Saturday, THE Menu_System SHALL return only the specifically assigned items for the current meal period
4. THE Menu_System SHALL apply the same availability and deletion filters to fallback items as to assigned items

### Requirement 8: Non-Saturday Behavior Preservation

**User Story:** As a system user, I want Saturday-specific logic to not affect other days of the week, so that the canteen operates normally on non-Saturday days.

#### Acceptance Criteria

1. WHEN the current day is not Saturday, THE Menu_System SHALL use the original menu retrieval logic without meal period filtering
2. WHEN the current day is not Saturday, THE Menu_System SHALL display all menu items assigned to that day regardless of category
3. WHEN the current day is not Saturday, THE Menu_System SHALL NOT apply Saturday time-window restrictions
4. THE Menu_System SHALL apply Saturday-specific logic only when the current day of week is Saturday (day 6)

### Requirement 9: API Response Consistency

**User Story:** As a frontend developer, I want the /api/menu/today endpoint to return consistent data structures for both Saturday and non-Saturday days, so that the UI can handle responses uniformly.

#### Acceptance Criteria

1. THE Menu_System SHALL return menu items in the same JSON structure for both Saturday and non-Saturday requests
2. WHEN the canteen is closed on Saturday, THE Menu_System SHALL return an empty array, not an error response
3. THE Menu_System SHALL include all standard menu item fields (id, name, description, price, category, image_url, is_available, stock) in Saturday responses
4. THE Menu_System SHALL apply the same is_available and is_deleted filters to Saturday and non-Saturday menu queries

### Requirement 10: Meal Period Transition Handling

**User Story:** As an employee, I want the menu to update automatically when the meal period changes on Saturday, so that I always see the correct available items.

#### Acceptance Criteria

1. WHEN Saturday breakfast period ends (11:30 AM), THE Employee_Dashboard SHALL refresh the menu to show the closed window message
2. WHEN Saturday lunch period begins (12:00 PM), THE Employee_Dashboard SHALL refresh the menu to show lunch items
3. WHEN Saturday lunch period ends (3:00 PM), THE Employee_Dashboard SHALL refresh the menu to show the closed window message
4. THE Employee_Dashboard SHALL check the current time and meal period at least every 60 seconds on Saturdays
5. WHEN a meal period transition occurs, THE Employee_Dashboard SHALL clear any items in the cart from the previous period
