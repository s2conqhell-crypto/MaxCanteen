/**
 * Property-Based Testing Utilities for Saturday Menu Schedule
 * 
 * This module provides utility functions and generators for property-based testing
 * of the Saturday menu schedule feature using fast-check.
 * 
 * Minimum iterations: 100 per property test
 */

import * as fc from 'fast-check';

// ============================================================================
// Constants
// ============================================================================

export const SATURDAY_DAY_OF_WEEK = 6;

export const BREAKFAST_START_MINUTES = 540;  // 9:00 AM
export const BREAKFAST_END_MINUTES = 690;    // 11:30 AM
export const LUNCH_START_MINUTES = 720;      // 12:00 PM
export const LUNCH_END_MINUTES = 900;        // 3:00 PM

export const MINUTES_IN_DAY = 1440;

export type MealPeriod = 'breakfast' | 'lunch' | 'closed';
export type MenuCategory = 'breakfast' | 'lunch' | 'snacks';

// ============================================================================
// Time Generators
// ============================================================================

/**
 * Generates random times (in minutes) that fall within the breakfast period
 * Range: 540-690 (9:00 AM - 11:30 AM)
 */
export const breakfastTimeArbitrary = (): fc.Arbitrary<number> => {
  return fc.integer({ min: BREAKFAST_START_MINUTES, max: BREAKFAST_END_MINUTES });
};

/**
 * Generates random times (in minutes) that fall within the lunch period
 * Range: 720-900 (12:00 PM - 3:00 PM)
 */
export const lunchTimeArbitrary = (): fc.Arbitrary<number> => {
  return fc.integer({ min: LUNCH_START_MINUTES, max: LUNCH_END_MINUTES });
};

/**
 * Generates random times (in minutes) that fall outside both meal periods
 * Ranges: 0-539 (before breakfast), 691-719 (between meals), 901-1439 (after lunch)
 */
export const closedTimeArbitrary = (): fc.Arbitrary<number> => {
  return fc.oneof(
    fc.integer({ min: 0, max: BREAKFAST_START_MINUTES - 1 }),           // Before breakfast
    fc.integer({ min: BREAKFAST_END_MINUTES + 1, max: LUNCH_START_MINUTES - 1 }), // Between meals
    fc.integer({ min: LUNCH_END_MINUTES + 1, max: MINUTES_IN_DAY - 1 })  // After lunch
  );
};

/**
 * Generates any random time in a day (0-1439 minutes)
 */
export const anyTimeArbitrary = (): fc.Arbitrary<number> => {
  return fc.integer({ min: 0, max: MINUTES_IN_DAY - 1 });
};

/**
 * Generates random times within meal periods (breakfast or lunch)
 */
export const mealPeriodTimeArbitrary = (): fc.Arbitrary<{ time: number; period: MealPeriod }> => {
  return fc.oneof(
    breakfastTimeArbitrary().map(time => ({ time, period: 'breakfast' as MealPeriod })),
    lunchTimeArbitrary().map(time => ({ time, period: 'lunch' as MealPeriod }))
  );
};

// ============================================================================
// Date Generators
// ============================================================================

/**
 * Generates random Saturday dates in 2025
 */
export const saturdayDateArbitrary = (): fc.Arbitrary<Date> => {
  // Saturdays in 2025: Jan 4, 11, 18, 25, Feb 1, 8, 15, 22, etc.
  const year = 2025;
  const saturdaysInYear: Date[] = [];
  
  for (let month = 0; month < 12; month++) {
    for (let day = 1; day <= 31; day++) {
      const date = new Date(year, month, day);
      if (date.getMonth() === month && date.getDay() === SATURDAY_DAY_OF_WEEK) {
        saturdaysInYear.push(date);
      }
    }
  }
  
  return fc.constantFrom(...saturdaysInYear);
};

/**
 * Generates random non-Saturday dates (Sunday-Friday)
 */
export const nonSaturdayDateArbitrary = (): fc.Arbitrary<Date> => {
  return fc.date({ min: new Date(2025, 0, 1), max: new Date(2025, 11, 31) })
    .filter(date => date.getDay() !== SATURDAY_DAY_OF_WEEK);
};

/**
 * Generates any random date in 2025
 */
export const anyDateArbitrary = (): fc.Arbitrary<Date> => {
  return fc.date({ min: new Date(2025, 0, 1), max: new Date(2025, 11, 31) });
};

// ============================================================================
// Menu Item Generators
// ============================================================================

export interface TestMenuItem {
  id: number;
  name: string;
  description: string;
  price: number;
  category: MenuCategory;
  image_url: string | null;
  is_available: number;
  is_deleted: number;
  stock: number;
}

/**
 * Generates a random menu item with specified category
 */
export const menuItemArbitrary = (category?: MenuCategory): fc.Arbitrary<TestMenuItem> => {
  const categoryArb = category 
    ? fc.constant(category)
    : fc.constantFrom<MenuCategory>('breakfast', 'lunch', 'snacks');
  
  return fc.record({
    id: fc.integer({ min: 1, max: 1000 }),
    name: fc.string({ minLength: 3, maxLength: 50 }),
    description: fc.string({ minLength: 10, maxLength: 200 }),
    price: fc.float({ min: 1, max: 50, noNaN: true }).map(p => Math.round(p * 100) / 100),
    category: categoryArb,
    image_url: fc.option(fc.webUrl(), { nil: null }),
    is_available: fc.constantFrom(0, 1),
    is_deleted: fc.constantFrom(0, 1),
    stock: fc.integer({ min: 0, max: 100 })
  });
};

/**
 * Generates a breakfast menu item
 */
export const breakfastItemArbitrary = (): fc.Arbitrary<TestMenuItem> => {
  return menuItemArbitrary('breakfast');
};

/**
 * Generates a lunch menu item
 */
export const lunchItemArbitrary = (): fc.Arbitrary<TestMenuItem> => {
  return menuItemArbitrary('lunch');
};

/**
 * Generates a snacks menu item
 */
export const snacksItemArbitrary = (): fc.Arbitrary<TestMenuItem> => {
  return menuItemArbitrary('snacks');
};

/**
 * Generates an array of menu items
 */
export const menuItemsArrayArbitrary = (
  minLength: number = 1,
  maxLength: number = 20,
  category?: MenuCategory
): fc.Arbitrary<TestMenuItem[]> => {
  return fc.array(menuItemArbitrary(category), { minLength, maxLength });
};

/**
 * Generates an available, non-deleted menu item
 */
export const availableMenuItemArbitrary = (category?: MenuCategory): fc.Arbitrary<TestMenuItem> => {
  return menuItemArbitrary(category).map(item => ({
    ...item,
    is_available: 1,
    is_deleted: 0
  }));
};

/**
 * Generates a menu item with mismatched category for a given meal period
 * (e.g., lunch item when breakfast period is expected)
 */
export const mismatchedCategoryItemArbitrary = (
  expectedPeriod: 'breakfast' | 'lunch'
): fc.Arbitrary<TestMenuItem> => {
  const wrongCategory = expectedPeriod === 'breakfast' ? 'lunch' : 'breakfast';
  return menuItemArbitrary(wrongCategory);
};

// ============================================================================
// Order Generators
// ============================================================================

export interface TestOrderItem {
  menu_item_id: number;
  quantity: number;
}

export interface TestOrder {
  items: TestOrderItem[];
  total_amount: number;
}

/**
 * Generates a random order with items
 */
export const orderArbitrary = (): fc.Arbitrary<TestOrder> => {
  return fc.array(
    fc.record({
      menu_item_id: fc.integer({ min: 1, max: 100 }),
      quantity: fc.integer({ min: 1, max: 5 })
    }),
    { minLength: 1, maxLength: 10 }
  ).map(items => ({
    items,
    total_amount: items.reduce((sum, item) => sum + (item.quantity * 10), 0) // Simplified pricing
  }));
};

// ============================================================================
// Helper Functions
// ============================================================================

/**
 * Determines the meal period for a given time in minutes
 */
export const getMealPeriodFromMinutes = (timeInMinutes: number): MealPeriod => {
  if (timeInMinutes >= BREAKFAST_START_MINUTES && timeInMinutes <= BREAKFAST_END_MINUTES) {
    return 'breakfast';
  }
  if (timeInMinutes >= LUNCH_START_MINUTES && timeInMinutes <= LUNCH_END_MINUTES) {
    return 'lunch';
  }
  return 'closed';
};

/**
 * Checks if a time is outside both meal periods
 */
export const isOutsideMealPeriods = (timeInMinutes: number): boolean => {
  return getMealPeriodFromMinutes(timeInMinutes) === 'closed';
};

/**
 * Checks if a time is within a meal period
 */
export const isWithinMealPeriod = (timeInMinutes: number): boolean => {
  return !isOutsideMealPeriods(timeInMinutes);
};

/**
 * Converts time in minutes to HH:MM format
 */
export const minutesToTimeString = (minutes: number): string => {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
};

/**
 * Converts Date to minutes since midnight
 */
export const dateToMinutes = (date: Date): number => {
  return date.getHours() * 60 + date.getMinutes();
};

/**
 * Checks if a date is Saturday
 */
export const isSaturday = (date: Date): boolean => {
  return date.getDay() === SATURDAY_DAY_OF_WEEK;
};

/**
 * Calculates the next meal period for a given time on Saturday
 */
export const getNextMealPeriod = (timeInMinutes: number): string => {
  if (timeInMinutes < BREAKFAST_START_MINUTES) {
    return `Breakfast starts at ${minutesToTimeString(BREAKFAST_START_MINUTES)}`;
  }
  if (timeInMinutes > BREAKFAST_END_MINUTES && timeInMinutes < LUNCH_START_MINUTES) {
    return `Lunch starts at ${minutesToTimeString(LUNCH_START_MINUTES)}`;
  }
  if (timeInMinutes > LUNCH_END_MINUTES) {
    return 'Next service: Saturday breakfast';
  }
  return 'Unknown';
};

/**
 * Validates if a menu item category matches the expected meal period
 */
export const validateCategoryForPeriod = (
  category: MenuCategory,
  period: MealPeriod
): boolean => {
  if (period === 'closed') return false;
  if (category === 'snacks') return false;
  return category === period;
};

// ============================================================================
// Test Configuration
// ============================================================================

/**
 * Default configuration for property-based tests
 */
export const PBT_CONFIG = {
  numRuns: 100,  // Minimum 100 iterations as per spec
  verbose: false,
  seed: undefined, // Can be set for reproducibility
};

/**
 * Creates a property test configuration with custom settings
 */
export const createPBTConfig = (overrides?: Partial<typeof PBT_CONFIG>) => {
  return { ...PBT_CONFIG, ...overrides };
};
