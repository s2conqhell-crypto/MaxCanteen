/**
 * Saturday Menu Schedule Utility Functions
 * 
 * This module provides shared functions for Saturday meal period calculations
 * used by both frontend components (employee dashboard, vendor dashboard) and tests.
 * 
 * Requirements: 1.1, 1.2, 1.3, 1.4, 5.2
 */

// ============================================================================
// Constants - Meal Period Boundaries
// ============================================================================

/**
 * Saturday breakfast start time in minutes since midnight (9:00 AM)
 * Requirement 1.1
 */
export const BREAKFAST_START = 540;

/**
 * Saturday breakfast end time in minutes since midnight (11:30 AM)
 * Requirement 1.1
 */
export const BREAKFAST_END = 690;

/**
 * Saturday lunch start time in minutes since midnight (12:00 PM)
 * Requirement 1.2
 */
export const LUNCH_START = 720;

/**
 * Saturday lunch end time in minutes since midnight (3:00 PM)
 * Requirement 1.2
 */
export const LUNCH_END = 900;

/**
 * Day of week constant for Saturday (0 = Sunday, 6 = Saturday)
 */
export const SATURDAY_DAY_OF_WEEK = 6;

// ============================================================================
// Type Definitions
// ============================================================================

/**
 * Represents the current meal period on Saturday
 */
export type MealPeriod = 'breakfast' | 'lunch' | 'closed';

// ============================================================================
// Core Functions
// ============================================================================

/**
 * Checks if a given date is Saturday
 * 
 * @param date - The date to check
 * @returns true if the date is Saturday, false otherwise
 * 
 * Requirement 1.4
 */
export function isSaturday(date: Date): boolean {
  return date.getDay() === SATURDAY_DAY_OF_WEEK;
}

/**
 * Converts a Date object to minutes since midnight
 * 
 * @param date - The date to convert
 * @returns Number of minutes since midnight (0-1439)
 * 
 * Helper function for time calculations
 */
export function timeToMinutes(date: Date): number {
  return date.getHours() * 60 + date.getMinutes();
}

/**
 * Converts minutes since midnight to HH:MM format string
 * 
 * @param minutes - Minutes since midnight (0-1439)
 * @returns Time string in HH:MM format
 * 
 * Helper function for display purposes
 */
export function minutesToTimeString(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hours.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}`;
}

/**
 * Determines the current meal period for a given date/time on Saturday
 * 
 * @param date - The date/time to check
 * @returns 'breakfast' if within breakfast period (9:00-11:30 AM),
 *          'lunch' if within lunch period (12:00-3:00 PM),
 *          'closed' if outside both periods
 * 
 * Requirements: 1.1, 1.2, 1.3, 1.4
 */
export function getSaturdayMealPeriod(date: Date): MealPeriod {
  // Only apply Saturday logic if it's actually Saturday
  if (!isSaturday(date)) {
    return 'closed';
  }

  const timeInMinutes = timeToMinutes(date);

  // Check if within breakfast period (9:00-11:30 AM)
  if (timeInMinutes >= BREAKFAST_START && timeInMinutes <= BREAKFAST_END) {
    return 'breakfast';
  }

  // Check if within lunch period (12:00-3:00 PM)
  if (timeInMinutes >= LUNCH_START && timeInMinutes <= LUNCH_END) {
    return 'lunch';
  }

  // Outside both meal periods
  return 'closed';
}

/**
 * Calculates the next meal period and its start time for a given date/time on Saturday
 * 
 * @param date - The date/time to check
 * @returns Object containing:
 *   - period: The next meal period ('breakfast' | 'lunch' | null)
 *   - startTime: The start time of the next period in HH:MM format
 *   - message: A human-readable message about the next period
 * 
 * Returns null period if after lunch period ends (no more service today)
 * 
 * Requirement 5.2
 */
export function getNextMealPeriod(date: Date): {
  period: 'breakfast' | 'lunch' | null;
  startTime: string;
  message: string;
} {
  // Only calculate next period if it's Saturday
  if (!isSaturday(date)) {
    return {
      period: null,
      startTime: '',
      message: 'Saturday service only'
    };
  }

  const timeInMinutes = timeToMinutes(date);

  // Before breakfast starts
  if (timeInMinutes < BREAKFAST_START) {
    return {
      period: 'breakfast',
      startTime: minutesToTimeString(BREAKFAST_START),
      message: `Breakfast starts at ${minutesToTimeString(BREAKFAST_START)}`
    };
  }

  // Between breakfast and lunch (closed window)
  if (timeInMinutes > BREAKFAST_END && timeInMinutes < LUNCH_START) {
    return {
      period: 'lunch',
      startTime: minutesToTimeString(LUNCH_START),
      message: `Lunch starts at ${minutesToTimeString(LUNCH_START)}`
    };
  }

  // After lunch ends
  if (timeInMinutes > LUNCH_END) {
    return {
      period: null,
      startTime: '',
      message: 'Next service: Saturday breakfast'
    };
  }

  // Currently within a meal period (shouldn't call this function in this case)
  const currentPeriod = getSaturdayMealPeriod(date);
  if (currentPeriod === 'breakfast') {
    return {
      period: 'lunch',
      startTime: minutesToTimeString(LUNCH_START),
      message: `Lunch starts at ${minutesToTimeString(LUNCH_START)}`
    };
  }

  // Currently in lunch period
  return {
    period: null,
    startTime: '',
    message: 'Next service: Saturday breakfast'
  };
}

/**
 * Gets a human-readable label for the current meal period
 * 
 * @param period - The meal period
 * @returns A formatted string describing the meal period and its time range
 * 
 * Used for display in the employee dashboard
 */
export function getMealPeriodLabel(period: MealPeriod): string {
  switch (period) {
    case 'breakfast':
      return `Breakfast: ${minutesToTimeString(BREAKFAST_START)}-${minutesToTimeString(BREAKFAST_END)}`;
    case 'lunch':
      return `Lunch: ${minutesToTimeString(LUNCH_START)}-${minutesToTimeString(LUNCH_END)}`;
    case 'closed':
      return 'Canteen Closed';
  }
}

/**
 * Checks if a given time is within any meal period on Saturday
 * 
 * @param date - The date/time to check
 * @returns true if within breakfast or lunch period, false if closed
 * 
 * Helper function for validation logic
 */
export function isWithinMealPeriod(date: Date): boolean {
  const period = getSaturdayMealPeriod(date);
  return period !== 'closed';
}

/**
 * Validates if a menu item category matches the current meal period
 * 
 * @param category - The menu item category ('breakfast' | 'lunch' | 'snacks')
 * @param period - The current meal period
 * @returns true if the category is valid for the period, false otherwise
 * 
 * Note: Snacks are never valid on Saturday (Requirement 2.4)
 * 
 * Requirements: 1.4, 2.4
 */
export function validateCategoryForPeriod(
  category: string,
  period: MealPeriod
): boolean {
  // Snacks are never allowed on Saturday
  if (category === 'snacks') {
    return false;
  }

  // Closed period - no items allowed
  if (period === 'closed') {
    return false;
  }

  // Category must match the meal period
  return category === period;
}
