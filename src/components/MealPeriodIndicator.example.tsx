/**
 * Example usage of MealPeriodIndicator component
 * 
 * This file demonstrates how to integrate the MealPeriodIndicator
 * into the EmployeeDashboard component (Task 7.2).
 * 
 * DO NOT DELETE - This is a reference for Task 7.2 implementation.
 */

import { useState, useEffect } from 'react';
import MealPeriodIndicator from './MealPeriodIndicator';
import { 
  getSaturdayMealPeriod, 
  getMealPeriodLabel, 
  getNextMealPeriod,
  isSaturday 
} from '../lib/saturdayUtils';

/**
 * Example integration in EmployeeDashboard
 */
export function EmployeeDashboardWithMealPeriodIndicator() {
  const [currentPeriod, setCurrentPeriod] = useState<'breakfast' | 'lunch' | 'closed'>('closed');
  const [periodLabel, setPeriodLabel] = useState('');
  const [nextPeriod, setNextPeriod] = useState<string | undefined>(undefined);

  useEffect(() => {
    const updateMealPeriod = () => {
      const now = new Date();
      
      // Only show indicator on Saturdays
      if (!isSaturday(now)) {
        return;
      }

      const period = getSaturdayMealPeriod(now);
      const label = getMealPeriodLabel(period);
      
      setCurrentPeriod(period);
      setPeriodLabel(label);

      // If closed, get next meal period info
      if (period === 'closed') {
        const next = getNextMealPeriod(now);
        setNextPeriod(next.message);
      } else {
        setNextPeriod(undefined);
      }
    };

    // Update immediately
    updateMealPeriod();

    // Update every 60 seconds
    const interval = setInterval(updateMealPeriod, 60000);

    return () => clearInterval(interval);
  }, []);

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Show meal period indicator only on Saturdays */}
      {isSaturday(new Date()) && (
        <MealPeriodIndicator
          currentPeriod={currentPeriod}
          periodLabel={periodLabel}
          nextPeriod={nextPeriod}
        />
      )}

      {/* Rest of the dashboard content */}
      <div>
        {/* Menu items, cart, etc. */}
      </div>
    </div>
  );
}

/**
 * Integration Steps for Task 7.2:
 * 
 * 1. Import the necessary utilities and component:
 *    import MealPeriodIndicator from './MealPeriodIndicator';
 *    import { getSaturdayMealPeriod, getMealPeriodLabel, getNextMealPeriod, isSaturday } from '../lib/saturdayUtils';
 * 
 * 2. Add state for meal period tracking:
 *    const [currentPeriod, setCurrentPeriod] = useState<'breakfast' | 'lunch' | 'closed'>('closed');
 *    const [periodLabel, setPeriodLabel] = useState('');
 *    const [nextPeriod, setNextPeriod] = useState<string | undefined>(undefined);
 * 
 * 3. Add useEffect to update meal period every 60 seconds (see example above)
 * 
 * 4. Add the MealPeriodIndicator component before the menu display:
 *    {isSaturday(new Date()) && (
 *      <MealPeriodIndicator
 *        currentPeriod={currentPeriod}
 *        periodLabel={periodLabel}
 *        nextPeriod={nextPeriod}
 *      />
 *    )}
 * 
 * 5. The indicator will automatically show/hide based on whether it's Saturday
 *    and will update its display based on the current time.
 */
