/**
 * Unit Tests for Saturday Menu Schedule Utilities
 * 
 * Tests the core functions for Saturday meal period calculations
 */

import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';
import {
  BREAKFAST_START,
  BREAKFAST_END,
  LUNCH_START,
  LUNCH_END,
  SATURDAY_DAY_OF_WEEK,
  isSaturday,
  timeToMinutes,
  minutesToTimeString,
  getSaturdayMealPeriod,
  getNextMealPeriod,
  getMealPeriodLabel,
  isWithinMealPeriod,
  validateCategoryForPeriod,
  type MealPeriod
} from './saturdayUtils';
import {
  closedTimeArbitrary,
  PBT_CONFIG,
  saturdayDateArbitrary
} from '../test/pbt-utils';

describe('saturdayUtils', () => {
  describe('Constants', () => {
    it('should have correct meal period boundaries', () => {
      expect(BREAKFAST_START).toBe(540); // 9:00 AM
      expect(BREAKFAST_END).toBe(690);   // 11:30 AM
      expect(LUNCH_START).toBe(720);     // 12:00 PM
      expect(LUNCH_END).toBe(900);       // 3:00 PM
      expect(SATURDAY_DAY_OF_WEEK).toBe(6);
    });
  });

  describe('isSaturday', () => {
    it('should return true for Saturday dates', () => {
      const saturday = new Date('2025-05-03'); // A Saturday
      expect(isSaturday(saturday)).toBe(true);
    });

    it('should return false for non-Saturday dates', () => {
      const sunday = new Date('2025-05-04');
      const monday = new Date('2025-05-05');
      const friday = new Date('2025-05-09');
      
      expect(isSaturday(sunday)).toBe(false);
      expect(isSaturday(monday)).toBe(false);
      expect(isSaturday(friday)).toBe(false);
    });
  });

  describe('timeToMinutes', () => {
    it('should convert midnight to 0 minutes', () => {
      const midnight = new Date('2025-05-03T00:00:00');
      expect(timeToMinutes(midnight)).toBe(0);
    });

    it('should convert 9:00 AM to 540 minutes', () => {
      const nineAM = new Date('2025-05-03T09:00:00');
      expect(timeToMinutes(nineAM)).toBe(540);
    });

    it('should convert 12:00 PM to 720 minutes', () => {
      const noon = new Date('2025-05-03T12:00:00');
      expect(timeToMinutes(noon)).toBe(720);
    });

    it('should convert 11:59 PM to 1439 minutes', () => {
      const almostMidnight = new Date('2025-05-03T23:59:00');
      expect(timeToMinutes(almostMidnight)).toBe(1439);
    });
  });

  describe('minutesToTimeString', () => {
    it('should convert 0 minutes to 00:00', () => {
      expect(minutesToTimeString(0)).toBe('00:00');
    });

    it('should convert 540 minutes to 09:00', () => {
      expect(minutesToTimeString(540)).toBe('09:00');
    });

    it('should convert 720 minutes to 12:00', () => {
      expect(minutesToTimeString(720)).toBe('12:00');
    });

    it('should convert 1439 minutes to 23:59', () => {
      expect(minutesToTimeString(1439)).toBe('23:59');
    });

    it('should pad single digit hours and minutes', () => {
      expect(minutesToTimeString(65)).toBe('01:05'); // 1:05 AM
    });
  });

  describe('getSaturdayMealPeriod', () => {
    describe('Breakfast period (9:00-11:30 AM)', () => {
      it('should return breakfast at 9:00 AM (start boundary)', () => {
        const date = new Date('2025-05-03T09:00:00');
        expect(getSaturdayMealPeriod(date)).toBe('breakfast');
      });

      it('should return breakfast at 10:15 AM (middle of period)', () => {
        const date = new Date('2025-05-03T10:15:00');
        expect(getSaturdayMealPeriod(date)).toBe('breakfast');
      });

      it('should return breakfast at 11:30 AM (end boundary)', () => {
        const date = new Date('2025-05-03T11:30:00');
        expect(getSaturdayMealPeriod(date)).toBe('breakfast');
      });
    });

    describe('Lunch period (12:00-3:00 PM)', () => {
      it('should return lunch at 12:00 PM (start boundary)', () => {
        const date = new Date('2025-05-03T12:00:00');
        expect(getSaturdayMealPeriod(date)).toBe('lunch');
      });

      it('should return lunch at 1:30 PM (middle of period)', () => {
        const date = new Date('2025-05-03T13:30:00');
        expect(getSaturdayMealPeriod(date)).toBe('lunch');
      });

      it('should return lunch at 3:00 PM (end boundary)', () => {
        const date = new Date('2025-05-03T15:00:00');
        expect(getSaturdayMealPeriod(date)).toBe('lunch');
      });
    });

    describe('Closed periods', () => {
      it('should return closed before breakfast (8:00 AM)', () => {
        const date = new Date('2025-05-03T08:00:00');
        expect(getSaturdayMealPeriod(date)).toBe('closed');
      });

      it('should return closed between breakfast and lunch (11:31 AM)', () => {
        const date = new Date('2025-05-03T11:31:00');
        expect(getSaturdayMealPeriod(date)).toBe('closed');
      });

      it('should return closed between breakfast and lunch (11:59 AM)', () => {
        const date = new Date('2025-05-03T11:59:00');
        expect(getSaturdayMealPeriod(date)).toBe('closed');
      });

      it('should return closed after lunch (3:01 PM)', () => {
        const date = new Date('2025-05-03T15:01:00');
        expect(getSaturdayMealPeriod(date)).toBe('closed');
      });

      it('should return closed at midnight', () => {
        const date = new Date('2025-05-03T00:00:00');
        expect(getSaturdayMealPeriod(date)).toBe('closed');
      });
    });

    describe('Non-Saturday dates', () => {
      it('should return closed for non-Saturday dates', () => {
        const sunday = new Date('2025-05-04T10:00:00');
        const monday = new Date('2025-05-05T12:00:00');
        
        expect(getSaturdayMealPeriod(sunday)).toBe('closed');
        expect(getSaturdayMealPeriod(monday)).toBe('closed');
      });
    });
  });

  describe('getNextMealPeriod', () => {
    it('should return breakfast when before 9:00 AM', () => {
      const date = new Date('2025-05-03T08:00:00');
      const result = getNextMealPeriod(date);
      
      expect(result.period).toBe('breakfast');
      expect(result.startTime).toBe('09:00');
      expect(result.message).toBe('Breakfast starts at 09:00');
    });

    it('should return lunch when between breakfast and lunch', () => {
      const date = new Date('2025-05-03T11:45:00');
      const result = getNextMealPeriod(date);
      
      expect(result.period).toBe('lunch');
      expect(result.startTime).toBe('12:00');
      expect(result.message).toBe('Lunch starts at 12:00');
    });

    it('should return null period when after lunch ends', () => {
      const date = new Date('2025-05-03T16:00:00');
      const result = getNextMealPeriod(date);
      
      expect(result.period).toBe(null);
      expect(result.startTime).toBe('');
      expect(result.message).toBe('Next service: Saturday breakfast');
    });

    it('should return lunch when currently in breakfast period', () => {
      const date = new Date('2025-05-03T10:00:00');
      const result = getNextMealPeriod(date);
      
      expect(result.period).toBe('lunch');
      expect(result.startTime).toBe('12:00');
      expect(result.message).toBe('Lunch starts at 12:00');
    });

    it('should return null when currently in lunch period', () => {
      const date = new Date('2025-05-03T13:00:00');
      const result = getNextMealPeriod(date);
      
      expect(result.period).toBe(null);
      expect(result.startTime).toBe('');
      expect(result.message).toBe('Next service: Saturday breakfast');
    });

    it('should return Saturday service message for non-Saturday dates', () => {
      const sunday = new Date('2025-05-04T10:00:00');
      const result = getNextMealPeriod(sunday);
      
      expect(result.period).toBe(null);
      expect(result.message).toBe('Saturday service only');
    });
  });

  describe('getMealPeriodLabel', () => {
    it('should return correct label for breakfast', () => {
      expect(getMealPeriodLabel('breakfast')).toBe('Breakfast: 09:00-11:30');
    });

    it('should return correct label for lunch', () => {
      expect(getMealPeriodLabel('lunch')).toBe('Lunch: 12:00-15:00');
    });

    it('should return correct label for closed', () => {
      expect(getMealPeriodLabel('closed')).toBe('Canteen Closed');
    });
  });

  describe('isWithinMealPeriod', () => {
    it('should return true during breakfast period', () => {
      const date = new Date('2025-05-03T10:00:00');
      expect(isWithinMealPeriod(date)).toBe(true);
    });

    it('should return true during lunch period', () => {
      const date = new Date('2025-05-03T13:00:00');
      expect(isWithinMealPeriod(date)).toBe(true);
    });

    it('should return false during closed periods', () => {
      const beforeBreakfast = new Date('2025-05-03T08:00:00');
      const betweenMeals = new Date('2025-05-03T11:45:00');
      const afterLunch = new Date('2025-05-03T16:00:00');
      
      expect(isWithinMealPeriod(beforeBreakfast)).toBe(false);
      expect(isWithinMealPeriod(betweenMeals)).toBe(false);
      expect(isWithinMealPeriod(afterLunch)).toBe(false);
    });

    it('should return false for non-Saturday dates', () => {
      const sunday = new Date('2025-05-04T10:00:00');
      expect(isWithinMealPeriod(sunday)).toBe(false);
    });
  });

  describe('validateCategoryForPeriod', () => {
    it('should return true for breakfast category during breakfast period', () => {
      expect(validateCategoryForPeriod('breakfast', 'breakfast')).toBe(true);
    });

    it('should return true for lunch category during lunch period', () => {
      expect(validateCategoryForPeriod('lunch', 'lunch')).toBe(true);
    });

    it('should return false for lunch category during breakfast period', () => {
      expect(validateCategoryForPeriod('lunch', 'breakfast')).toBe(false);
    });

    it('should return false for breakfast category during lunch period', () => {
      expect(validateCategoryForPeriod('breakfast', 'lunch')).toBe(false);
    });

    it('should return false for snacks category during any period', () => {
      expect(validateCategoryForPeriod('snacks', 'breakfast')).toBe(false);
      expect(validateCategoryForPeriod('snacks', 'lunch')).toBe(false);
      expect(validateCategoryForPeriod('snacks', 'closed')).toBe(false);
    });

    it('should return false for any category during closed period', () => {
      expect(validateCategoryForPeriod('breakfast', 'closed')).toBe(false);
      expect(validateCategoryForPeriod('lunch', 'closed')).toBe(false);
      expect(validateCategoryForPeriod('snacks', 'closed')).toBe(false);
    });
  });

  describe('Edge cases and boundary conditions', () => {
    it('should handle exact boundary times correctly', () => {
      // Breakfast start (9:00 AM = 540 minutes)
      const breakfastStart = new Date('2025-05-03T09:00:00');
      expect(getSaturdayMealPeriod(breakfastStart)).toBe('breakfast');

      // Breakfast end (11:30 AM = 690 minutes)
      const breakfastEnd = new Date('2025-05-03T11:30:00');
      expect(getSaturdayMealPeriod(breakfastEnd)).toBe('breakfast');

      // One minute after breakfast end (11:31 AM = 691 minutes)
      const afterBreakfast = new Date('2025-05-03T11:31:00');
      expect(getSaturdayMealPeriod(afterBreakfast)).toBe('closed');

      // Lunch start (12:00 PM = 720 minutes)
      const lunchStart = new Date('2025-05-03T12:00:00');
      expect(getSaturdayMealPeriod(lunchStart)).toBe('lunch');

      // Lunch end (3:00 PM = 900 minutes)
      const lunchEnd = new Date('2025-05-03T15:00:00');
      expect(getSaturdayMealPeriod(lunchEnd)).toBe('lunch');

      // One minute after lunch end (3:01 PM = 901 minutes)
      const afterLunch = new Date('2025-05-03T15:01:00');
      expect(getSaturdayMealPeriod(afterLunch)).toBe('closed');
    });

    it('should handle dates with seconds and milliseconds', () => {
      const dateWithSeconds = new Date('2025-05-03T10:15:30.500');
      expect(getSaturdayMealPeriod(dateWithSeconds)).toBe('breakfast');
    });
  });

  // ============================================================================
  // Property-Based Tests
  // ============================================================================

  describe('Property-Based Tests', () => {
    // Feature: saturday-menu-schedule, Property 1: Closed Window Detection
    it('should return closed for any time outside meal periods on Saturday', () => {
      fc.assert(
        fc.property(
          saturdayDateArbitrary(),
          closedTimeArbitrary(),
          (saturdayDate, timeInMinutes) => {
            // Create a date with the Saturday date and the random time
            const testDate = new Date(saturdayDate);
            testDate.setHours(Math.floor(timeInMinutes / 60));
            testDate.setMinutes(timeInMinutes % 60);
            testDate.setSeconds(0);
            testDate.setMilliseconds(0);

            // Assert that the meal period is 'closed'
            const result = getSaturdayMealPeriod(testDate);
            expect(result).toBe('closed');
          }
        ),
        PBT_CONFIG
      );
    });

    // Feature: saturday-menu-schedule, Property 5: Next Meal Period Calculation
    it('should correctly calculate next meal period for any time in closed windows', () => {
      fc.assert(
        fc.property(
          saturdayDateArbitrary(),
          closedTimeArbitrary(),
          (saturdayDate, timeInMinutes) => {
            // Create a date with the Saturday date and the random time
            const testDate = new Date(saturdayDate);
            testDate.setHours(Math.floor(timeInMinutes / 60));
            testDate.setMinutes(timeInMinutes % 60);
            testDate.setSeconds(0);
            testDate.setMilliseconds(0);

            // Get the next meal period
            const result = getNextMealPeriod(testDate);

            // Assert correct next period based on time
            if (timeInMinutes < BREAKFAST_START) {
              // Before breakfast starts (before 9:00 AM)
              expect(result.period).toBe('breakfast');
              expect(result.startTime).toBe('09:00');
              expect(result.message).toBe('Breakfast starts at 09:00');
            } else if (timeInMinutes > BREAKFAST_END && timeInMinutes < LUNCH_START) {
              // Between breakfast and lunch (11:31 AM - 11:59 AM)
              expect(result.period).toBe('lunch');
              expect(result.startTime).toBe('12:00');
              expect(result.message).toBe('Lunch starts at 12:00');
            } else if (timeInMinutes > LUNCH_END) {
              // After lunch ends (after 3:00 PM)
              expect(result.period).toBe(null);
              expect(result.startTime).toBe('');
              expect(result.message).toBe('Next service: Saturday breakfast');
            }
          }
        ),
        PBT_CONFIG
      );
    });
  });
});
