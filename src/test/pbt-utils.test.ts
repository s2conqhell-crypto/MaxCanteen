/**
 * Tests for Property-Based Testing Utilities
 * 
 * This file verifies that the PBT infrastructure is correctly set up
 * and that all generators produce valid data.
 */

import { describe, it, expect } from 'vitest';
import { fc, test } from '@fast-check/vitest';
import {
  // Time generators
  breakfastTimeArbitrary,
  lunchTimeArbitrary,
  closedTimeArbitrary,
  mealPeriodTimeArbitrary,
  
  // Date generators
  saturdayDateArbitrary,
  nonSaturdayDateArbitrary,
  
  // Menu item generators
  breakfastItemArbitrary,
  lunchItemArbitrary,
  snacksItemArbitrary,
  availableMenuItemArbitrary,
  mismatchedCategoryItemArbitrary,
  
  // Order generators
  orderArbitrary,
  
  // Helper functions
  getMealPeriodFromMinutes,
  isOutsideMealPeriods,
  isSaturday,
  validateCategoryForPeriod,
  minutesToTimeString,
  
  // Constants
  BREAKFAST_START_MINUTES,
  BREAKFAST_END_MINUTES,
  LUNCH_START_MINUTES,
  LUNCH_END_MINUTES,
  SATURDAY_DAY_OF_WEEK,
  PBT_CONFIG,
} from './pbt-utils';

describe('PBT Infrastructure - Time Generators', () => {
  test.prop([breakfastTimeArbitrary()], { numRuns: 100 })(
    'breakfastTimeArbitrary generates times within breakfast period',
    (time) => {
      expect(time).toBeGreaterThanOrEqual(BREAKFAST_START_MINUTES);
      expect(time).toBeLessThanOrEqual(BREAKFAST_END_MINUTES);
    }
  );

  test.prop([lunchTimeArbitrary()], { numRuns: 100 })(
    'lunchTimeArbitrary generates times within lunch period',
    (time) => {
      expect(time).toBeGreaterThanOrEqual(LUNCH_START_MINUTES);
      expect(time).toBeLessThanOrEqual(LUNCH_END_MINUTES);
    }
  );

  test.prop([closedTimeArbitrary()], { numRuns: 100 })(
    'closedTimeArbitrary generates times outside meal periods',
    (time) => {
      const isInBreakfast = time >= BREAKFAST_START_MINUTES && time <= BREAKFAST_END_MINUTES;
      const isInLunch = time >= LUNCH_START_MINUTES && time <= LUNCH_END_MINUTES;
      expect(isInBreakfast || isInLunch).toBe(false);
    }
  );

  test.prop([mealPeriodTimeArbitrary()], { numRuns: 100 })(
    'mealPeriodTimeArbitrary generates valid meal period times',
    ({ time, period }) => {
      const actualPeriod = getMealPeriodFromMinutes(time);
      expect(actualPeriod).toBe(period);
      expect(period).not.toBe('closed');
    }
  );
});

describe('PBT Infrastructure - Date Generators', () => {
  test.prop([saturdayDateArbitrary()], { numRuns: 100 })(
    'saturdayDateArbitrary generates only Saturday dates',
    (date) => {
      expect(date.getDay()).toBe(SATURDAY_DAY_OF_WEEK);
      expect(isSaturday(date)).toBe(true);
    }
  );

  test.prop([nonSaturdayDateArbitrary()], { numRuns: 100 })(
    'nonSaturdayDateArbitrary generates only non-Saturday dates',
    (date) => {
      expect(date.getDay()).not.toBe(SATURDAY_DAY_OF_WEEK);
      expect(isSaturday(date)).toBe(false);
    }
  );
});

describe('PBT Infrastructure - Menu Item Generators', () => {
  test.prop([breakfastItemArbitrary()], { numRuns: 100 })(
    'breakfastItemArbitrary generates breakfast items',
    (item) => {
      expect(item.category).toBe('breakfast');
      expect(item).toHaveProperty('id');
      expect(item).toHaveProperty('name');
      expect(item).toHaveProperty('price');
      expect(item.price).toBeGreaterThan(0);
    }
  );

  test.prop([lunchItemArbitrary()], { numRuns: 100 })(
    'lunchItemArbitrary generates lunch items',
    (item) => {
      expect(item.category).toBe('lunch');
      expect(item).toHaveProperty('id');
      expect(item).toHaveProperty('name');
      expect(item).toHaveProperty('price');
    }
  );

  test.prop([snacksItemArbitrary()], { numRuns: 100 })(
    'snacksItemArbitrary generates snacks items',
    (item) => {
      expect(item.category).toBe('snacks');
    }
  );

  test.prop([availableMenuItemArbitrary()], { numRuns: 100 })(
    'availableMenuItemArbitrary generates available, non-deleted items',
    (item) => {
      expect(item.is_available).toBe(1);
      expect(item.is_deleted).toBe(0);
    }
  );

  test.prop([mismatchedCategoryItemArbitrary('breakfast')], { numRuns: 100 })(
    'mismatchedCategoryItemArbitrary generates wrong category for breakfast',
    (item) => {
      expect(item.category).toBe('lunch');
    }
  );

  test.prop([mismatchedCategoryItemArbitrary('lunch')], { numRuns: 100 })(
    'mismatchedCategoryItemArbitrary generates wrong category for lunch',
    (item) => {
      expect(item.category).toBe('breakfast');
    }
  );
});

describe('PBT Infrastructure - Order Generators', () => {
  test.prop([orderArbitrary()], { numRuns: 100 })(
    'orderArbitrary generates valid orders',
    (order) => {
      expect(order.items.length).toBeGreaterThan(0);
      expect(order.total_amount).toBeGreaterThan(0);
      order.items.forEach(item => {
        expect(item.menu_item_id).toBeGreaterThan(0);
        expect(item.quantity).toBeGreaterThan(0);
      });
    }
  );
});

describe('PBT Infrastructure - Helper Functions', () => {
  it('getMealPeriodFromMinutes returns correct periods', () => {
    expect(getMealPeriodFromMinutes(540)).toBe('breakfast'); // 9:00 AM
    expect(getMealPeriodFromMinutes(600)).toBe('breakfast'); // 10:00 AM
    expect(getMealPeriodFromMinutes(690)).toBe('breakfast'); // 11:30 AM
    expect(getMealPeriodFromMinutes(695)).toBe('closed');    // 11:35 AM
    expect(getMealPeriodFromMinutes(720)).toBe('lunch');     // 12:00 PM
    expect(getMealPeriodFromMinutes(800)).toBe('lunch');     // 1:20 PM
    expect(getMealPeriodFromMinutes(900)).toBe('lunch');     // 3:00 PM
    expect(getMealPeriodFromMinutes(905)).toBe('closed');    // 3:05 PM
    expect(getMealPeriodFromMinutes(300)).toBe('closed');    // 5:00 AM
  });

  it('isOutsideMealPeriods works correctly', () => {
    expect(isOutsideMealPeriods(300)).toBe(true);  // 5:00 AM
    expect(isOutsideMealPeriods(540)).toBe(false); // 9:00 AM
    expect(isOutsideMealPeriods(695)).toBe(true);  // 11:35 AM
    expect(isOutsideMealPeriods(720)).toBe(false); // 12:00 PM
    expect(isOutsideMealPeriods(905)).toBe(true);  // 3:05 PM
  });

  it('validateCategoryForPeriod validates correctly', () => {
    expect(validateCategoryForPeriod('breakfast', 'breakfast')).toBe(true);
    expect(validateCategoryForPeriod('lunch', 'lunch')).toBe(true);
    expect(validateCategoryForPeriod('breakfast', 'lunch')).toBe(false);
    expect(validateCategoryForPeriod('lunch', 'breakfast')).toBe(false);
    expect(validateCategoryForPeriod('snacks', 'breakfast')).toBe(false);
    expect(validateCategoryForPeriod('snacks', 'lunch')).toBe(false);
    expect(validateCategoryForPeriod('breakfast', 'closed')).toBe(false);
  });

  it('minutesToTimeString formats correctly', () => {
    expect(minutesToTimeString(540)).toBe('09:00');
    expect(minutesToTimeString(690)).toBe('11:30');
    expect(minutesToTimeString(720)).toBe('12:00');
    expect(minutesToTimeString(900)).toBe('15:00');
    expect(minutesToTimeString(0)).toBe('00:00');
    expect(minutesToTimeString(1439)).toBe('23:59');
  });

  it('isSaturday detects Saturday correctly', () => {
    expect(isSaturday(new Date(2025, 0, 4))).toBe(true);   // Jan 4, 2025 (Saturday)
    expect(isSaturday(new Date(2025, 0, 5))).toBe(false);  // Jan 5, 2025 (Sunday)
    expect(isSaturday(new Date(2025, 0, 6))).toBe(false);  // Jan 6, 2025 (Monday)
  });
});

describe('PBT Infrastructure - Configuration', () => {
  it('PBT_CONFIG has minimum 100 iterations', () => {
    expect(PBT_CONFIG.numRuns).toBeGreaterThanOrEqual(100);
  });
});
