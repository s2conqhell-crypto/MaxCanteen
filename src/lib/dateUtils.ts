/**
 * Date utility functions for time period filtering in Admin Reports
 */

/**
 * Represents a date range with start and end dates
 */
export interface DateRange {
  startDate: Date;
  endDate: Date;
}

/**
 * Represents the filter state for time period selection
 */
export interface FilterState {
  period: 'last7' | 'last30' | 'thisWeek' | 'thisMonth' | 'lastMonth' | 'custom';
  customStartDate: string; // ISO date string (YYYY-MM-DD)
  customEndDate: string;   // ISO date string (YYYY-MM-DD)
}

/**
 * Calculates the date range based on the selected time period
 * 
 * @param period - The time period type
 * @param customStart - Custom start date (ISO string, required for 'custom' period)
 * @param customEnd - Custom end date (ISO string, required for 'custom' period)
 * @param currentDate - Optional current date for testing purposes (defaults to now)
 * @returns DateRange object with startDate and endDate
 * 
 * Requirements: 2.2, 2.3, 2.4, 2.5, 2.6
 */
export function getDateRange(
  period: FilterState['period'],
  customStart?: string,
  customEnd?: string,
  currentDate: Date = new Date()
): DateRange {
  // Create a date at midnight for today to ensure consistent comparisons
  const now = new Date(currentDate);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  
  switch (period) {
    case 'last7':
      // Last 7 days including today (Requirement 2.2)
      return {
        startDate: new Date(today.getTime() - 6 * 24 * 60 * 60 * 1000),
        endDate: new Date(today)
      };
    
    case 'last30':
      // Last 30 days including today (Requirement 2.3)
      return {
        startDate: new Date(today.getTime() - 29 * 24 * 60 * 60 * 1000),
        endDate: new Date(today)
      };
    
    case 'thisWeek':
      // Current week starting on Sunday (Requirement 2.4)
      const dayOfWeek = today.getDay(); // 0 = Sunday, 6 = Saturday
      return {
        startDate: new Date(today.getTime() - dayOfWeek * 24 * 60 * 60 * 1000),
        endDate: new Date(today)
      };
    
    case 'thisMonth':
      // Current month from first day to today (Requirement 2.5)
      return {
        startDate: new Date(today.getFullYear(), today.getMonth(), 1),
        endDate: new Date(today)
      };
    
    case 'lastMonth':
      // Previous calendar month from first to last day (Requirement 2.6)
      const firstDayLastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const lastDayLastMonth = new Date(today.getFullYear(), today.getMonth(), 0);
      return {
        startDate: firstDayLastMonth,
        endDate: lastDayLastMonth
      };
    
    case 'custom':
      // Custom date range (Requirement 2.7)
      if (customStart && customEnd) {
        return {
          startDate: new Date(customStart),
          endDate: new Date(customEnd)
        };
      }
      // Fallback to today if custom dates not provided
      return {
        startDate: new Date(today),
        endDate: new Date(today)
      };
    
    default:
      // Default fallback to today
      return {
        startDate: new Date(today),
        endDate: new Date(today)
      };
  }
}

/**
 * Validates a custom date range
 * 
 * @param startDate - Start date string (YYYY-MM-DD)
 * @param endDate - End date string (YYYY-MM-DD)
 * @returns Validation error message or null if valid
 * 
 * Requirements: 6.1, 6.2, 6.4, 6.5
 */
export function validateCustomRange(
  startDate: string,
  endDate: string
): string | null {
  // Both dates must be provided (Requirement 6.1)
  if (!startDate || !endDate) {
    return 'Both start and end dates are required';
  }
  
  const start = new Date(startDate);
  const end = new Date(endDate);
  const today = new Date();
  today.setHours(23, 59, 59, 999); // End of today
  
  // Check for invalid dates
  if (isNaN(start.getTime()) || isNaN(end.getTime())) {
    return 'Invalid date format';
  }
  
  // Start date must be before or equal to end date (Requirement 6.2)
  if (start > end) {
    return 'Start date must be before or equal to end date';
  }
  
  // Dates cannot be in the future
  if (start > today || end > today) {
    return 'Dates cannot be in the future';
  }
  
  // Valid range (Requirement 6.4, 6.5)
  return null;
}

/**
 * Filters orders by a date range with inclusive boundaries.
 * Sets time to start/end of day for proper comparison.
 *
 * @param orders - Array of orders with created_at timestamps
 * @param startDate - Start of the date range (inclusive)
 * @param endDate - End of the date range (inclusive)
 * @returns Filtered array of orders within the date range
 *
 * Requirements: 2.1, 2.7
 */
export function filterOrdersByDateRange(
  orders: Array<{ created_at: string; [key: string]: any }>,
  startDate: Date,
  endDate: Date
): Array<{ created_at: string; [key: string]: any }> {
  const start = new Date(startDate);
  const end = new Date(endDate);
  start.setHours(0, 0, 0, 0);
  end.setHours(23, 59, 59, 999);

  return orders.filter(order => {
    const orderDate = new Date(order.created_at);
    return orderDate >= start && orderDate <= end;
  });
}

/**
 * Represents a single data point for chart rendering
 */
export interface ChartDataPoint {
  name: string;
  value: number;
}

/**
 * Aggregates orders into daily revenue data points for chart rendering.
 * For date ranges > 90 days, delegates to getWeeklyRevenueData() for readability.
 *
 * @param orders - Array of orders with created_at timestamps and total_amount
 * @param dateRange - The date range to aggregate over
 * @returns Array of ChartDataPoint with one entry per day (or week for large ranges)
 *
 * Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 9.5
 */
export function getDailyRevenueData(
  orders: Array<{ created_at: string; total_amount: number; [key: string]: any }>,
  dateRange: DateRange
): ChartDataPoint[] {
  const { startDate, endDate } = dateRange;
  const daysDiff = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));

  // If range > 90 days, aggregate by week (Requirement 9.5)
  if (daysDiff > 90) {
    return getWeeklyRevenueData(orders, dateRange);
  }

  // Create map of all days in range with 0 revenue (Requirement 4.5)
  const dailyData: Record<string, number> = {};
  const current = new Date(startDate);
  current.setHours(0, 0, 0, 0);
  const end = new Date(endDate);
  end.setHours(23, 59, 59, 999);

  while (current <= end) {
    const key = current.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    dailyData[key] = 0;
    current.setDate(current.getDate() + 1);
  }

  // Aggregate order amounts by day (Requirements 4.2, 4.4)
  orders.forEach(order => {
    const orderDate = new Date(order.created_at);
    const date = orderDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    if (date in dailyData) {
      dailyData[date] += order.total_amount;
    }
  });

  return Object.entries(dailyData).map(([name, value]) => ({ name, value }));
}

/**
 * Aggregates orders into weekly revenue data points for chart rendering.
 * Used when the date range exceeds 90 days.
 *
 * @param orders - Array of orders with created_at timestamps and total_amount
 * @param dateRange - The date range to aggregate over
 * @returns Array of ChartDataPoint with one entry per week
 *
 * Requirements: 9.5
 */
export function getWeeklyRevenueData(
  orders: Array<{ created_at: string; total_amount: number; [key: string]: any }>,
  dateRange: DateRange
): ChartDataPoint[] {
  const { startDate, endDate } = dateRange;
  const weeklyData: Record<string, number> = {};

  // Create weekly buckets starting from startDate
  const current = new Date(startDate);
  current.setHours(0, 0, 0, 0);
  const end = new Date(endDate);
  end.setHours(23, 59, 59, 999);

  while (current <= end) {
    const key = current.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    weeklyData[key] = 0;
    current.setDate(current.getDate() + 7);
  }

  // Aggregate orders into weekly buckets
  const weekKeys = Object.keys(weeklyData);
  orders.forEach(order => {
    const orderDate = new Date(order.created_at);
    // Find the week bucket this order belongs to (last week start <= orderDate)
    for (let i = weekKeys.length - 1; i >= 0; i--) {
      const weekStart = new Date(weekKeys[i] + ', ' + orderDate.getFullYear());
      if (orderDate >= weekStart) {
        weeklyData[weekKeys[i]] += order.total_amount;
        break;
      }
    }
  });

  return Object.entries(weeklyData).map(([name, value]) => ({ name, value }));
}

/**
 * Returns a human-readable label for the selected time period.
 *
 * @param period - The selected filter period
 * @returns A display label string
 *
 * Requirements: 4.6
 */
export function getTimePeriodLabel(period: FilterState['period']): string {
  const labels: Record<FilterState['period'], string> = {
    last7: 'Last 7 Days',
    last30: 'Last 30 Days',
    thisWeek: 'This Week',
    thisMonth: 'This Month',
    lastMonth: 'Last Month',
    custom: 'Custom Range',
  };
  return labels[period] || 'Selected Period';
}

/**
 * Groups orders by status and returns count for each status.
 *
 * @param orders - Array of orders with a status field
 * @returns Array of ChartDataPoint with one entry per status
 *
 * Requirements: 5.1, 5.2, 5.3, 5.4
 */
export function getOrderStatusData(
  orders: Array<{ status: string; [key: string]: any }>
): ChartDataPoint[] {
  const statusData: Record<string, number> = {};
  orders.forEach(order => {
    statusData[order.status] = (statusData[order.status] || 0) + 1;
  });
  return Object.entries(statusData).map(([name, value]) => ({ name, value }));
}

/**
 * Calculates summary metrics from a set of orders.
 *
 * @param orders - Array of orders with total_amount and status fields
 * @returns Object containing totalRevenue, completedCount, pendingCount, averageOrderValue
 *
 * Requirements: 3.2, 3.3, 3.4, 3.5
 */
export function calculateSummaryMetrics(orders: Array<{ total_amount: number; status: string }>) {
  const totalRevenue = orders
    .filter(o => ['paid', 'completed'].includes(o.status))
    .reduce((sum, o) => sum + o.total_amount, 0);
  const completedCount = orders.filter(o => o.status === 'completed').length;
  const pendingCount = orders.filter(o => o.status === 'paid').length;
  const averageOrderValue = orders.length > 0
    ? orders.reduce((sum, o) => sum + o.total_amount, 0) / orders.length
    : 0;
  return { totalRevenue, completedCount, pendingCount, averageOrderValue };
}

/**
 * Prepares order data for export (Excel or PDF).
 * Returns a normalized array of order records suitable for export.
 *
 * @param orders - Array of orders to prepare for export
 * @returns Array of plain objects with the fields needed for export
 *
 * Requirements: 7.1, 7.2, 7.5
 */
export function prepareExportData(
  orders: Array<{ id: number; user_name: string; total_amount: number; status: string; created_at: string }>
): Array<{ id: number; user_name: string; total_amount: number; status: string; created_at: string }> {
  return orders.map(o => ({
    id: o.id,
    user_name: o.user_name,
    total_amount: o.total_amount,
    status: o.status,
    created_at: o.created_at,
  }));
}
