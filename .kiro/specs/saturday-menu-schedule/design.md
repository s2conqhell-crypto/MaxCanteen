# Design Document: Saturday Menu Schedule

## Overview

This design implements Saturday-specific menu scheduling with separate breakfast (9:00-11:30 AM) and lunch (12:00-3:00 PM) periods. The backend already contains time-slot filtering logic in the `/api/menu/today` endpoint. This design focuses on completing the feature by adding vendor menu assignment capabilities, employee dashboard enhancements, cart validation, and inventory management.

### Key Design Decisions

1. **Leverage Existing Backend Logic**: The `/api/menu/today` endpoint already filters by Saturday time slots and categories. We'll build upon this foundation rather than rewriting it.

2. **Reuse Daily Menu Table**: The existing `daily_menu` table structure (date + menu_item_id) is sufficient. We don't need a separate Saturday-specific table since the category field on menu_items naturally separates breakfast from lunch.

3. **Client-Side Cart Validation**: Cart clearing and meal period transition detection will happen on the employee dashboard using periodic time checks, avoiding complex server-side session management.

4. **Single Inventory Pool**: Menu items will have one inventory value that applies to their assigned meal period. Separate per-period inventory tracking would require schema changes and is deferred as a future enhancement.

### Scope

**In Scope:**
- Vendor UI for assigning menu items to Saturday dates
- Employee dashboard meal period indicator
- Cart clearing on meal period transitions
- Backend API for Saturday menu assignment with category validation
- Fallback behavior when no daily menu is set

**Out of Scope:**
- Separate inventory pools for breakfast vs lunch (single inventory per item)
- Historical reporting on Saturday-specific sales
- Automated menu scheduling/templates
- Push notifications for meal period changes

## Architecture

### System Components

```
┌─────────────────────────────────────────────────────────────┐
│                     Employee Dashboard                       │
│  ┌────────────────┐  ┌──────────────┐  ┌─────────────────┐ │
│  │ Meal Period    │  │ Menu Display │  │ Cart Validation │ │
│  │ Indicator      │  │ (Filtered)   │  │ & Clearing      │ │
│  └────────────────┘  └──────────────┘  └─────────────────┘ │
└─────────────────────────────────────────────────────────────┘
                              │
                              │ GET /api/menu/today
                              │ POST /api/orders
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                      Backend API Layer                       │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  /api/menu/today (EXISTING - Enhanced)                 │ │
│  │  - Saturday time-slot detection                        │ │
│  │  - Category-based filtering                            │ │
│  │  - Fallback to all items of category                   │ │
│  └────────────────────────────────────────────────────────┘ │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  /api/daily-menu (NEW)                                 │ │
│  │  - POST: Assign items to date with validation         │ │
│  │  - GET: Retrieve assignments for date                  │ │
│  │  - DELETE: Remove assignments                          │ │
│  └────────────────────────────────────────────────────────┘ │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  /api/orders (EXISTING - Enhanced)                     │ │
│  │  - Saturday meal period validation                     │ │
│  │  - Category mismatch detection                         │ │
│  └────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
                              │
                              ▼
┌─────────────────────────────────────────────────────────────┐
│                     Vendor Dashboard                         │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  Saturday Menu Assignment UI                           │ │
│  │  - Date picker for Saturday selection                  │ │
│  │  - Breakfast items list (category='breakfast')         │ │
│  │  - Lunch items list (category='lunch')                 │ │
│  │  - Bulk assignment with validation                     │ │
│  └────────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

### Data Flow

#### 1. Vendor Assigns Saturday Menu

```
Vendor Dashboard
    │
    │ 1. Select Saturday date (e.g., 2025-05-03)
    │ 2. Select breakfast items (only category='breakfast')
    │ 3. Select lunch items (only category='lunch')
    │
    ▼
POST /api/daily-menu
    │
    │ Validate:
    │ - Date is Saturday
    │ - Breakfast items have category='breakfast'
    │ - Lunch items have category='lunch'
    │
    ▼
Insert into daily_menu table
    │
    ▼
Response: { success: true, assigned: 12 }
```

#### 2. Employee Views Saturday Menu

```
Employee Dashboard (Saturday 10:00 AM)
    │
    │ 1. Detect current day = Saturday
    │ 2. Detect current time = 10:00 (within breakfast window)
    │
    ▼
GET /api/menu/today
    │
    │ Server logic:
    │ - dayOfWeek === 6 (Saturday)
    │ - timeInMinutes = 600 (10:00 AM)
    │ - inBreakfast = true (540 <= 600 <= 690)
    │ - allowedCategory = 'breakfast'
    │
    ▼
Query: SELECT mi.* FROM menu_items mi
       JOIN daily_menu dm ON mi.id = dm.menu_item_id
       WHERE dm.date = '2025-05-03'
         AND mi.category = 'breakfast'
         AND mi.is_available = 1
         AND mi.is_deleted = 0
    │
    ▼
Response: [{ id: 1, name: 'Pancakes', category: 'breakfast', ... }]
    │
    ▼
Employee Dashboard displays:
    - "Breakfast: 9:00-11:30 AM" indicator
    - Breakfast menu items only
```

#### 3. Meal Period Transition (11:30 AM → 12:00 PM)

```
Employee Dashboard (11:35 AM - closed window)
    │
    │ Auto-refresh timer (every 60s)
    │
    ▼
GET /api/menu/today
    │
    │ Server: timeInMinutes = 695 (11:35)
    │         Not in breakfast (> 690)
    │         Not in lunch (< 720)
    │
    ▼
Response: [] (empty array)
    │
    ▼
Employee Dashboard displays:
    - "Canteen Closed"
    - "Next service: Lunch at 12:00 PM"
    - Cart is cleared
    │
    │ ... wait until 12:00 PM ...
    │
    ▼
GET /api/menu/today (12:05 PM)
    │
    │ Server: timeInMinutes = 725 (12:05)
    │         inLunch = true (720 <= 725 <= 900)
    │         allowedCategory = 'lunch'
    │
    ▼
Response: [{ id: 5, name: 'Burger', category: 'lunch', ... }]
    │
    ▼
Employee Dashboard displays:
    - "Lunch: 12:00-3:00 PM" indicator
    - Lunch menu items only
```

## Components and Interfaces

### Backend API Endpoints

#### 1. POST /api/daily-menu (NEW)

**Purpose**: Assign menu items to a specific date with Saturday-specific validation

**Request:**
```typescript
{
  date: string;        // ISO date format: "2025-05-03"
  menuItemIds: number[]; // Array of menu item IDs to assign
}
```

**Response:**
```typescript
{
  success: boolean;
  assigned: number;    // Count of items assigned
  errors?: string[];   // Validation errors if any
}
```

**Validation Logic:**
```typescript
// 1. Check if date is Saturday
const dateObj = new Date(date);
const dayOfWeek = dateObj.getDay();
if (dayOfWeek === 6) {
  // Saturday-specific validation
  for (const itemId of menuItemIds) {
    const item = await getMenuItem(itemId);
    // Ensure breakfast items only assigned to breakfast
    // Ensure lunch items only assigned to lunch
    // Reject snacks category
    if (item.category === 'snacks') {
      errors.push(`Cannot assign snacks to Saturday: ${item.name}`);
    }
  }
}

// 2. Insert into daily_menu table
// 3. Return success with count
```

#### 2. GET /api/daily-menu/:date (NEW)

**Purpose**: Retrieve menu assignments for a specific date

**Response:**
```typescript
{
  date: string;
  items: Array<{
    id: number;
    menu_item_id: number;
    name: string;
    category: string;
    price: number;
    // ... other menu item fields
  }>;
}
```

#### 3. DELETE /api/daily-menu/:date (NEW)

**Purpose**: Remove all menu assignments for a specific date

**Response:**
```typescript
{
  success: boolean;
  deleted: number; // Count of assignments removed
}
```

#### 4. POST /api/orders (ENHANCED)

**Purpose**: Add Saturday meal period validation to order placement

**Additional Validation:**
```typescript
// Before processing order
if (isSaturday) {
  const currentMealPeriod = getCurrentSaturdayMealPeriod(); // 'breakfast' | 'lunch' | 'closed'
  
  if (currentMealPeriod === 'closed') {
    return res.status(400).json({ 
      error: 'Canteen is closed. Orders can only be placed during meal periods.' 
    });
  }
  
  // Check all items match current meal period
  for (const item of orderItems) {
    const menuItem = await getMenuItem(item.id);
    if (menuItem.category !== currentMealPeriod) {
      return res.status(400).json({ 
        error: `Cannot order ${menuItem.name} during ${currentMealPeriod} period.` 
      });
    }
  }
}
```

### Frontend Components

#### 1. VendorDashboard - Saturday Menu Assignment Section

**New UI Section:**
```typescript
interface SaturdayMenuAssignmentProps {
  selectedDate: Date;
  onDateChange: (date: Date) => void;
}

// Component structure:
// - Date picker (only allows Saturdays)
// - Two columns:
//   - Breakfast Items (filtered: category='breakfast')
//   - Lunch Items (filtered: category='lunch')
// - Checkboxes for each item
// - "Assign to Saturday" button
// - Visual feedback for already-assigned items
```

**Key Features:**
- Filter date picker to only show Saturdays
- Fetch all menu items and separate by category
- Display current assignments for selected date
- Bulk assignment with single API call
- Error handling for validation failures

#### 2. EmployeeDashboard - Meal Period Indicator

**New UI Component:**
```typescript
interface MealPeriodIndicatorProps {
  currentPeriod: 'breakfast' | 'lunch' | 'closed';
  periodLabel: string;  // "Breakfast: 9:00-11:30 AM"
  nextPeriod?: string;  // "Lunch starts at 12:00 PM"
}

// Display logic:
// - If closed: Show "Canteen Closed" + next period time
// - If open: Show current period name + time range
// - Color coding: green (open), red (closed)
```

**Integration:**
- Add to top of menu display area
- Update on every menu refresh (60s interval)
- Animate transitions between states

#### 3. EmployeeDashboard - Cart Validation & Clearing

**Enhanced Cart Logic:**
```typescript
// Detect meal period changes
useEffect(() => {
  const checkMealPeriod = () => {
    const now = new Date();
    const currentPeriod = getSaturdayMealPeriod(now);
    
    if (currentPeriod !== previousPeriod) {
      // Meal period changed - clear cart
      setCart({});
      setIsCartOpen(false);
      showNotification('Meal period changed. Cart has been cleared.');
    }
    
    setPreviousPeriod(currentPeriod);
  };
  
  // Check every 60 seconds on Saturdays
  if (isSaturday()) {
    const interval = setInterval(checkMealPeriod, 60000);
    return () => clearInterval(interval);
  }
}, [previousPeriod]);

// Pre-checkout validation
const validateCartForSaturday = () => {
  if (!isSaturday()) return true;
  
  const currentPeriod = getSaturdayMealPeriod(new Date());
  if (currentPeriod === 'closed') {
    alert('Canteen is closed. Cannot place order.');
    return false;
  }
  
  // Check all cart items match current period
  const invalidItems = Object.keys(cart).filter(itemId => {
    const item = menu.find(m => m.id === Number(itemId));
    return item && item.category !== currentPeriod;
  });
  
  if (invalidItems.length > 0) {
    alert('Your cart contains items from the wrong meal period.');
    return false;
  }
  
  return true;
};
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Closed Window Detection

*For any* time on Saturday that falls outside both the breakfast window (9:00-11:30 AM) and lunch window (12:00-3:00 PM), the menu system SHALL return an empty menu list and indicate the canteen is closed.

**Validates: Requirements 1.3, 2.3**

### Property 2: Meal Period Category Filtering

*For any* time on Saturday that falls within a meal period (breakfast or lunch), the menu system SHALL return only menu items whose category matches that meal period (breakfast items during breakfast period, lunch items during lunch period).

**Validates: Requirements 1.4, 2.1, 2.2**

### Property 3: Snacks Exclusion on Saturday

*For any* time on Saturday (whether within or outside meal periods), the menu system SHALL NOT return any menu items with category 'snacks'.

**Validates: Requirements 2.4**

### Property 4: Category Mismatch Validation

*For any* menu item assignment to Saturday, if the item's category does not match the intended meal period (breakfast items to breakfast period, lunch items to lunch period), the assignment SHALL be rejected with a validation error.

**Validates: Requirements 3.3, 3.4**

### Property 5: Next Meal Period Calculation

*For any* time on Saturday during a closed window, the system SHALL correctly calculate and display the next available meal period (breakfast if before 9:00 AM, lunch if between 11:30 AM and 12:00 PM, or next Saturday's breakfast if after 3:00 PM).

**Validates: Requirements 5.2**

### Property 6: Order Rejection Outside Meal Periods

*For any* order placement attempt on Saturday when the current time is outside both meal periods, the order SHALL be rejected with an error message indicating the canteen is closed.

**Validates: Requirements 6.3**

### Property 7: Cart Category Validation

*For any* shopping cart on Saturday, if the cart contains menu items whose category does not match the current meal period, the system SHALL display a validation error before order submission.

**Validates: Requirements 6.4**

### Property 8: Consistent Availability Filtering

*For any* menu query (Saturday or non-Saturday, with or without daily_menu assignments), the system SHALL apply the same is_available=1 and is_deleted=0 filters to ensure only available, non-deleted items are returned.

**Validates: Requirements 7.4, 9.4**

### Property 9: Non-Saturday Behavior Preservation

*For any* date that is not Saturday (day of week 0-5), the menu system SHALL use the original menu retrieval logic without applying meal period filtering or time-window restrictions.

**Validates: Requirements 8.1, 8.2, 8.3, 8.4**

### Property 10: Response Field Completeness

*For any* menu query response (Saturday or non-Saturday), each menu item in the response SHALL include all standard fields: id, name, description, price, category, image_url, is_available, and stock.

**Validates: Requirements 9.1, 9.3**

## Data Models

### Existing Schema (No Changes Required)

The existing schema already supports this feature:

```sql
-- menu_items table
CREATE TABLE menu_items (
  id INT IDENTITY(1,1) PRIMARY KEY,
  name NVARCHAR(255) NOT NULL,
  description NVARCHAR(1000) NULL,
  price DECIMAL(10,2) NOT NULL,
  category NVARCHAR(50) NOT NULL CHECK (category IN ('breakfast', 'lunch', 'snacks')),
  image_url NVARCHAR(500) NULL,
  is_available INT NOT NULL DEFAULT 1,
  is_deleted INT NOT NULL DEFAULT 0,
  stock INT NOT NULL DEFAULT 0
);

-- daily_menu table
CREATE TABLE daily_menu (
  id INT IDENTITY(1,1) PRIMARY KEY,
  date NVARCHAR(20) NOT NULL,
  menu_item_id INT NOT NULL,
  FOREIGN KEY (menu_item_id) REFERENCES menu_items(id)
);
```

**Why No Schema Changes:**
1. The `category` field naturally separates breakfast from lunch items
2. The `daily_menu` table links items to dates without needing meal period columns
3. The backend logic determines which category to show based on current time
4. This keeps the schema simple and reuses existing structures

### Data Relationships

```
menu_items (1) ──────── (N) daily_menu
    │                         │
    │ category field          │ date field
    │ ('breakfast'|'lunch')   │ ('2025-05-03')
    │                         │
    └─────────────────────────┘
         Combined to determine
         Saturday meal availability
```

## Error Handling

### Backend Error Scenarios

| Error Condition | HTTP Status | Error Message | Handling |
|----------------|-------------|---------------|----------|
| Assign snacks to Saturday | 400 | "Cannot assign snacks category to Saturday" | Return validation error list |
| Assign breakfast item to lunch period | 400 | "Breakfast items cannot be assigned to lunch period" | Return validation error list |
| Order during closed window | 400 | "Canteen is closed. Orders can only be placed during meal periods." | Reject order |
| Order wrong category items | 400 | "Cannot order [item] during [period] period" | Reject order |
| Menu item not found | 404 | "Menu item not found" | Skip item in assignment |
| Database connection failure | 500 | "Failed to assign menu items" | Retry with exponential backoff |

### Frontend Error Handling

**Vendor Dashboard:**
- Display validation errors inline next to affected items
- Highlight items that failed validation in red
- Show success count: "12 items assigned successfully, 2 failed"
- Allow retry for failed items

**Employee Dashboard:**
- Show toast notification when cart is cleared due to meal period change
- Display "Canteen Closed" message with next opening time
- Disable checkout button when canteen is closed
- Show validation error before order submission

### Graceful Degradation

**No Daily Menu Set:**
- Backend falls back to showing all available items of the appropriate category
- Employees can still order even if vendor forgets to set daily menu
- Vendor dashboard shows warning: "No menu set for this Saturday"

**Network Offline:**
- Employee dashboard shows cached menu (if available)
- Disable order placement with message: "You are offline"
- Queue orders for submission when connection restored (future enhancement)

## Testing Strategy

### Dual Testing Approach

This feature will use both unit tests and property-based tests for comprehensive coverage:

- **Unit tests**: Verify specific examples, edge cases, UI rendering, and integration points
- **Property tests**: Verify universal properties across all inputs (time ranges, category combinations, date variations)

Together, these approaches provide comprehensive coverage where unit tests catch concrete bugs and property tests verify general correctness across the input space.

### Property-Based Testing Configuration

**Library Selection:**
- **Backend (TypeScript/Node.js)**: Use `fast-check` library for property-based testing
- **Frontend (React/TypeScript)**: Use `fast-check` with React Testing Library

**Test Configuration:**
- Minimum **100 iterations** per property test (due to randomization)
- Each property test MUST reference its design document property using a comment tag
- Tag format: `// Feature: saturday-menu-schedule, Property {number}: {property_text}`

**Example Property Test Structure:**
```typescript
// Feature: saturday-menu-schedule, Property 1: Closed Window Detection
test('menu returns empty for times outside meal periods', () => {
  fc.assert(
    fc.property(
      fc.integer({ min: 0, max: 1439 }), // minutes in a day
      (timeInMinutes) => {
        fc.pre(isOutsideMealPeriods(timeInMinutes)); // precondition
        const result = getMenuForSaturday(timeInMinutes);
        expect(result).toEqual([]);
      }
    ),
    { numRuns: 100 }
  );
});
```

### Unit Tests

**Backend API Tests:**
1. **Saturday Detection**
   - Test date parsing for Saturday identification
   - Test time-to-minutes conversion
   - Test meal period boundary conditions (9:00, 11:30, 12:00, 15:00)

2. **Menu Assignment Validation**
   - Test rejection of snacks category on Saturday
   - Test category mismatch detection (breakfast item assigned to lunch)
   - Test successful assignment of valid items
   - Test duplicate assignment handling

3. **Order Validation**
   - Test order rejection during closed window
   - Test order rejection with wrong category items
   - Test successful order during valid meal period

**Frontend Component Tests:**
1. **Meal Period Indicator**
   - Test display for breakfast period
   - Test display for lunch period
   - Test display for closed window
   - Test next period calculation

2. **Cart Clearing Logic**
   - Test cart clears on meal period transition
   - Test cart validation before checkout
   - Test notification display

3. **Vendor Assignment UI**
   - Test Saturday date filtering
   - Test category-based item separation
   - Test bulk assignment submission
   - Test error display

### Property-Based Tests

Each correctness property from the design document will be implemented as a property-based test:

1. **Property 1: Closed Window Detection**
   - Generator: Random times outside meal periods (0-539, 691-719, 901-1439 minutes)
   - Assertion: Menu returns empty array
   - Iterations: 100

2. **Property 2: Meal Period Category Filtering**
   - Generator: Random times within meal periods + random menu items
   - Assertion: Returned items match current period category
   - Iterations: 100

3. **Property 3: Snacks Exclusion on Saturday**
   - Generator: Random Saturday times + menus containing snacks
   - Assertion: No snacks in returned menu
   - Iterations: 100

4. **Property 4: Category Mismatch Validation**
   - Generator: Random menu items with mismatched categories for periods
   - Assertion: Assignment rejected with validation error
   - Iterations: 100

5. **Property 5: Next Meal Period Calculation**
   - Generator: Random times in closed windows
   - Assertion: Correct next period calculated
   - Iterations: 100

6. **Property 6: Order Rejection Outside Meal Periods**
   - Generator: Random times outside periods + random orders
   - Assertion: Order rejected with error
   - Iterations: 100

7. **Property 7: Cart Category Validation**
   - Generator: Random carts with category mismatches
   - Assertion: Validation error displayed
   - Iterations: 100

8. **Property 8: Consistent Availability Filtering**
   - Generator: Random menu items with various is_available/is_deleted states
   - Assertion: Only available, non-deleted items returned
   - Iterations: 100

9. **Property 9: Non-Saturday Behavior Preservation**
   - Generator: Random non-Saturday dates
   - Assertion: No meal period filtering applied
   - Iterations: 100

10. **Property 10: Response Field Completeness**
    - Generator: Random dates (Saturday and non-Saturday)
    - Assertion: All required fields present in response
    - Iterations: 100

### Integration Tests

1. **End-to-End Saturday Flow**
   - Vendor assigns items to Saturday
   - Employee views menu during breakfast period
   - Employee places order
   - Meal period transitions to lunch
   - Employee cart is cleared
   - Employee views lunch menu

2. **Fallback Behavior**
   - No daily menu set for Saturday
   - System returns all breakfast items during breakfast period
   - System returns all lunch items during lunch period

3. **Cross-Day Boundary**
   - Friday 11:59 PM → Saturday 12:00 AM
   - Saturday 11:59 PM → Sunday 12:00 AM
   - Verify Saturday logic only applies on Saturday

### Manual Testing Checklist

- [ ] Vendor can assign breakfast items to Saturday
- [ ] Vendor can assign lunch items to Saturday
- [ ] Vendor cannot assign snacks to Saturday
- [ ] Employee sees breakfast menu during 9:00-11:30 AM
- [ ] Employee sees lunch menu during 12:00-3:00 PM
- [ ] Employee sees "closed" message outside meal periods
- [ ] Cart clears when meal period changes
- [ ] Order placement blocked during closed window
- [ ] Order placement blocked with wrong category items
- [ ] Fallback menu works when no daily menu set
- [ ] Non-Saturday days work normally (no regression)

### Performance Considerations

**Database Query Optimization:**
- Add index on `daily_menu.date` for faster lookups
- Add composite index on `menu_items(category, is_available, is_deleted)`
- Use connection pooling for concurrent requests

**Frontend Optimization:**
- Cache menu data for 60 seconds to reduce API calls
- Debounce meal period checks to avoid excessive calculations
- Use React.memo for meal period indicator to prevent unnecessary re-renders

**Expected Load:**
- Peak: Saturday morning 9:00-9:30 AM (breakfast rush)
- Estimated: 50-100 concurrent employees viewing menu
- Database queries: ~2-3 per employee (menu + orders)
- Response time target: < 500ms for menu retrieval

