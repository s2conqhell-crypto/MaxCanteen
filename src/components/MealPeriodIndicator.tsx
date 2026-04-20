import { Clock, AlertCircle } from 'lucide-react';
import { cn } from '../lib/utils';
import { motion } from 'motion/react';

/**
 * MealPeriodIndicator Component
 * 
 * Displays the current Saturday meal period status to employees.
 * Shows open periods with green indicator and time range,
 * or closed periods with red indicator and next opening time.
 * 
 * Requirements: 5.1, 5.2, 5.3, 5.4
 */

export interface MealPeriodIndicatorProps {
  /** Current meal period: 'breakfast', 'lunch', or 'closed' */
  currentPeriod: 'breakfast' | 'lunch' | 'closed';
  
  /** Formatted label for the current period (e.g., "Breakfast: 9:00-11:30 AM") */
  periodLabel: string;
  
  /** Optional message about the next meal period (e.g., "Lunch starts at 12:00 PM") */
  nextPeriod?: string;
}

export default function MealPeriodIndicator({
  currentPeriod,
  periodLabel,
  nextPeriod
}: MealPeriodIndicatorProps) {
  const isOpen = currentPeriod !== 'closed';

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={cn(
        "rounded-2xl border-2 p-4 flex items-center gap-4 shadow-sm transition-all",
        isOpen 
          ? "bg-green-50 border-green-200" 
          : "bg-red-50 border-red-200"
      )}
    >
      {/* Icon indicator */}
      <div className={cn(
        "w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0",
        isOpen 
          ? "bg-green-100" 
          : "bg-red-100"
      )}>
        {isOpen ? (
          <Clock className={cn(
            "h-6 w-6",
            "text-green-600"
          )} />
        ) : (
          <AlertCircle className={cn(
            "h-6 w-6",
            "text-red-600"
          )} />
        )}
      </div>

      {/* Text content */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          {/* Status indicator dot */}
          <div className={cn(
            "w-2 h-2 rounded-full",
            isOpen ? "bg-green-500" : "bg-red-500"
          )} />
          
          <h3 className={cn(
            "text-base font-bold leading-tight",
            isOpen ? "text-green-900" : "text-red-900"
          )}>
            {isOpen ? 'Canteen Open' : 'Canteen Closed'}
          </h3>
        </div>

        {/* Period label */}
        <p className={cn(
          "text-sm font-semibold",
          isOpen ? "text-green-700" : "text-red-700"
        )}>
          {periodLabel}
        </p>

        {/* Next period information (only shown when closed) */}
        {!isOpen && nextPeriod && (
          <p className="text-xs text-red-600 mt-1 font-medium">
            {nextPeriod}
          </p>
        )}
      </div>

      {/* Visual accent */}
      <div className={cn(
        "w-1 h-12 rounded-full flex-shrink-0",
        isOpen ? "bg-green-400" : "bg-red-400"
      )} />
    </motion.div>
  );
}
