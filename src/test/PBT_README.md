# Property-Based Testing Infrastructure

This directory contains the property-based testing (PBT) infrastructure for the Saturday Menu Schedule feature.

## Overview

Property-based testing verifies that properties (universal truths) hold across a wide range of randomly generated inputs. Unlike traditional unit tests that check specific examples, property tests validate behavior across the entire input space.

## Setup

The infrastructure is built using:
- **fast-check**: Property-based testing library
- **@fast-check/vitest**: Vitest integration for fast-check
- **Minimum 100 iterations** per property test (as per spec requirements)

## Configuration

The vitest configuration has been enhanced to support PBT:
- Test timeout: 30 seconds (to accommodate 100+ iterations)
- Hook timeout: 30 seconds

## Utility Module: `pbt-utils.ts`

### Constants

```typescript
SATURDAY_DAY_OF_WEEK = 6
BREAKFAST_START_MINUTES = 540  // 9:00 AM
BREAKFAST_END_MINUTES = 690    // 11:30 AM
LUNCH_START_MINUTES = 720      // 12:00 PM
LUNCH_END_MINUTES = 900        // 3:00 PM
```

### Time Generators

| Generator | Description | Range |
|-----------|-------------|-------|
| `breakfastTimeArbitrary()` | Times within breakfast period | 540-690 minutes |
| `lunchTimeArbitrary()` | Times within lunch period | 720-900 minutes |
| `closedTimeArbitrary()` | Times outside meal periods | 0-539, 691-719, 901-1439 |
| `mealPeriodTimeArbitrary()` | Times within any meal period | Returns `{time, period}` |
| `anyTimeArbitrary()` | Any time in a day | 0-1439 minutes |

### Date Generators

| Generator | Description |
|-----------|-------------|
| `saturdayDateArbitrary()` | Random Saturday dates in 2025 |
| `nonSaturdayDateArbitrary()` | Random non-Saturday dates in 2025 |
| `anyDateArbitrary()` | Any date in 2025 |

### Menu Item Generators

| Generator | Description |
|-----------|-------------|
| `menuItemArbitrary(category?)` | Random menu item with optional category |
| `breakfastItemArbitrary()` | Breakfast category items |
| `lunchItemArbitrary()` | Lunch category items |
| `snacksItemArbitrary()` | Snacks category items |
| `availableMenuItemArbitrary(category?)` | Available, non-deleted items |
| `mismatchedCategoryItemArbitrary(period)` | Items with wrong category for period |
| `menuItemsArrayArbitrary(min, max, category?)` | Array of menu items |

### Order Generators

| Generator | Description |
|-----------|-------------|
| `orderArbitrary()` | Random order with items and total |

### Helper Functions

| Function | Description |
|----------|-------------|
| `getMealPeriodFromMinutes(time)` | Returns 'breakfast', 'lunch', or 'closed' |
| `isOutsideMealPeriods(time)` | Checks if time is in closed window |
| `isWithinMealPeriod(time)` | Checks if time is in a meal period |
| `minutesToTimeString(minutes)` | Converts minutes to HH:MM format |
| `dateToMinutes(date)` | Converts Date to minutes since midnight |
| `isSaturday(date)` | Checks if date is Saturday |
| `getNextMealPeriod(time)` | Calculates next meal period message |
| `validateCategoryForPeriod(category, period)` | Validates category matches period |

## Usage Examples

### Example 1: Basic Property Test

```typescript
import { test } from '@fast-check/vitest';
import { closedTimeArbitrary, PBT_CONFIG } from '@/test/pbt-utils';

// Feature: saturday-menu-schedule, Property 1: Closed Window Detection
test.prop([closedTimeArbitrary()], PBT_CONFIG)(
  'menu returns empty for times outside meal periods',
  (timeInMinutes) => {
    const result = getMenuForSaturday(timeInMinutes);
    expect(result).toEqual([]);
  }
);
```

### Example 2: Multiple Generators

```typescript
import { test } from '@fast-check/vitest';
import { 
  mealPeriodTimeArbitrary, 
  breakfastItemArbitrary,
  PBT_CONFIG 
} from '@/test/pbt-utils';

// Feature: saturday-menu-schedule, Property 2: Meal Period Category Filtering
test.prop(
  [mealPeriodTimeArbitrary(), breakfastItemArbitrary()],
  PBT_CONFIG
)(
  'menu filters by category during meal periods',
  ({ time, period }, item) => {
    const result = getMenuForSaturday(time, [item]);
    if (period === 'breakfast') {
      expect(result).toContain(item);
    } else {
      expect(result).not.toContain(item);
    }
  }
);
```

### Example 3: Custom Configuration

```typescript
import { test } from '@fast-check/vitest';
import { saturdayDateArbitrary, createPBTConfig } from '@/test/pbt-utils';

test.prop(
  [saturdayDateArbitrary()],
  createPBTConfig({ numRuns: 200, verbose: true })
)(
  'property with custom config',
  (date) => {
    // Test logic
  }
);
```

### Example 4: Using Preconditions

```typescript
import { test } from '@fast-check/vitest';
import { fc } from '@fast-check/vitest';
import { anyTimeArbitrary, isOutsideMealPeriods, PBT_CONFIG } from '@/test/pbt-utils';

test.prop([anyTimeArbitrary()], PBT_CONFIG)(
  'orders rejected outside meal periods',
  (time) => {
    fc.pre(isOutsideMealPeriods(time)); // Only test closed times
    const result = placeOrder(time, order);
    expect(result.error).toBeDefined();
  }
);
```

## Property Test Annotation Format

All property tests MUST include a comment linking to the design document:

```typescript
// Feature: saturday-menu-schedule, Property {number}: {property_text}
```

Example:
```typescript
// Feature: saturday-menu-schedule, Property 1: Closed Window Detection
test.prop([closedTimeArbitrary()], PBT_CONFIG)(
  'menu returns empty for times outside meal periods',
  (timeInMinutes) => {
    // Test implementation
  }
);
```

## Running Tests

```bash
# Run all tests
npm test

# Run specific test file
npm test -- src/test/pbt-utils.test.ts

# Run tests in watch mode
npm run test:watch

# Run tests with UI
npm run test:ui
```

## Best Practices

1. **Use Appropriate Generators**: Choose the most specific generator for your test case
2. **Minimum 100 Iterations**: Always use `PBT_CONFIG` or ensure `numRuns >= 100`
3. **Add Preconditions**: Use `fc.pre()` to filter inputs when needed
4. **Document Properties**: Always add the property comment annotation
5. **Test Boundaries**: Generators include boundary values (e.g., 540, 690, 720, 900)
6. **Validate Assumptions**: Use helper functions to validate generated data

## Troubleshooting

### Test Timeout
If tests timeout, increase the timeout in `vitest.config.ts`:
```typescript
test: {
  testTimeout: 60000, // 60 seconds
}
```

### Flaky Tests
If a property test fails intermittently:
1. Check if the property is correctly specified
2. Add preconditions to filter invalid inputs
3. Use `seed` in config for reproducibility:
```typescript
createPBTConfig({ seed: 42 })
```

### Debugging
To see generated values:
```typescript
test.prop([generator()], createPBTConfig({ verbose: true }))(
  'test name',
  (value) => {
    console.log('Generated:', value);
    // Test logic
  }
);
```

## References

- [fast-check Documentation](https://fast-check.dev/)
- [Property-Based Testing Guide](https://fast-check.dev/docs/introduction/)
- [Vitest Documentation](https://vitest.dev/)
