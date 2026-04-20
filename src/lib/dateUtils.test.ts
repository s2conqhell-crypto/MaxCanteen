/**
 * Property-based tests for date utility functions
 * Feature: admin-reports-time-period-filter
 */

import { describe, it, expect } from 'vitest';
import { fc, test } from '@fast-check/vitest';
import { getDateRange, validateCustomRange, filterOrdersByDateRange, calculateSummaryMetrics, type FilterState } from './dateUtils';

/**
 * Feature: admin-reports-time-period-filter, Property 1: Date Range Calculation Correctness
 * 
 * **Validates: Requirements 2.2, 2.3, 2.4, 2.5, 2.6**
 * 
 * For any current date and any period type (last7, last30, thisWeek, thisMonth, lastMonth),
 * the calculated date range SHALL have a start date before or equal to the end date,
 * and the end date SHALL be less than or equal to the current date.
 */
describe('Property 1: Date Range Calculation Correctness', () => {
  test.prop([
    fc.integer({ min: new Date('2020-01-01').getTime(), max: new Date('2030-12-31').getTime() })
      .map(ts => new Date(ts))
      .filter(d => !isNaN(d.getTime())),
    fc.constantFrom('last7', 'last30', 'thisWeek', 'thisMonth', 'lastMonth') as fc.Arbitrary<Exclude<FilterState['period'], 'custom'>>
  ], { numRuns: 100 })('should produce valid date ranges for all period types', (currentDate, period) => {
    const range = getDateRange(period, undefined, undefined, currentDate);
    
    // Start date should be before or equal to end date
    expect(range.startDate.getTime()).toBeLessThanOrEqual(range.endDate.getTime());
    
    // End date should not be in the future (relative to currentDate)
    // Set both to midnight for fair comparison
    const currentDateMidnight = new Date(currentDate.getFullYear(), currentDate.getMonth(), currentDate.getDate());
    const endDateMidnight = new Date(range.endDate.getFullYear(), range.endDate.getMonth(), range.endDate.getDate());
    expect(endDateMidnight.getTime()).toBeLessThanOrEqual(currentDateMidnight.getTime());
  });
});

/**
 * Unit tests for specific date range calculations
 */
describe('getDateRange - Unit Tests', () => {
  const testDate = new Date('2024-01-15T12:00:00'); // Monday, January 15, 2024
  
  it('should calculate last 7 days correctly', () => {
    const range = getDateRange('last7', undefined, undefined, testDate);
    
    // Should be 7 days total (6 days back + today)
    const expectedStart = new Date('2024-01-09T00:00:00');
    const expectedEnd = new Date('2024-01-15T00:00:00');
    
    expect(range.startDate.getTime()).toBe(expectedStart.getTime());
    expect(range.endDate.getTime()).toBe(expectedEnd.getTime());
  });
  
  it('should calculate last 30 days correctly', () => {
    const range = getDateRange('last30', undefined, undefined, testDate);
    
    // Should be 30 days total (29 days back + today)
    const expectedStart = new Date('2023-12-17T00:00:00');
    const expectedEnd = new Date('2024-01-15T00:00:00');
    
    expect(range.startDate.getTime()).toBe(expectedStart.getTime());
    expect(range.endDate.getTime()).toBe(expectedEnd.getTime());
  });
  
  it('should calculate this week correctly (starting Sunday)', () => {
    const range = getDateRange('thisWeek', undefined, undefined, testDate);
    
    // January 15, 2024 is a Monday, so week starts on Sunday January 14
    const expectedStart = new Date('2024-01-14T00:00:00');
    const expectedEnd = new Date('2024-01-15T00:00:00');
    
    expect(range.startDate.getTime()).toBe(expectedStart.getTime());
    expect(range.endDate.getTime()).toBe(expectedEnd.getTime());
  });
  
  it('should calculate this week correctly when current day is Sunday', () => {
    const sundayDate = new Date('2024-01-14T12:00:00'); // Sunday
    const range = getDateRange('thisWeek', undefined, undefined, sundayDate);
    
    // Should start and end on the same day (Sunday)
    const expectedStart = new Date('2024-01-14T00:00:00');
    const expectedEnd = new Date('2024-01-14T00:00:00');
    
    expect(range.startDate.getTime()).toBe(expectedStart.getTime());
    expect(range.endDate.getTime()).toBe(expectedEnd.getTime());
  });
  
  it('should calculate this month correctly', () => {
    const range = getDateRange('thisMonth', undefined, undefined, testDate);
    
    // Should be from January 1 to January 15
    const expectedStart = new Date('2024-01-01T00:00:00');
    const expectedEnd = new Date('2024-01-15T00:00:00');
    
    expect(range.startDate.getTime()).toBe(expectedStart.getTime());
    expect(range.endDate.getTime()).toBe(expectedEnd.getTime());
  });
  
  it('should calculate last month correctly', () => {
    const range = getDateRange('lastMonth', undefined, undefined, testDate);
    
    // Should be December 1-31, 2023
    const expectedStart = new Date('2023-12-01T00:00:00');
    const expectedEnd = new Date('2023-12-31T00:00:00');
    
    expect(range.startDate.getTime()).toBe(expectedStart.getTime());
    expect(range.endDate.getTime()).toBe(expectedEnd.getTime());
  });
  
  it('should handle last month correctly when current month is January', () => {
    const januaryDate = new Date('2024-01-15T12:00:00');
    const range = getDateRange('lastMonth', undefined, undefined, januaryDate);
    
    // Should be December 2023
    const expectedStart = new Date('2023-12-01T00:00:00');
    const expectedEnd = new Date('2023-12-31T00:00:00');
    
    expect(range.startDate.getTime()).toBe(expectedStart.getTime());
    expect(range.endDate.getTime()).toBe(expectedEnd.getTime());
  });
  
  it('should handle last month correctly for February (28 days)', () => {
    const marchDate = new Date('2024-03-15T12:00:00');
    const range = getDateRange('lastMonth', undefined, undefined, marchDate);
    
    // Should be February 2024 (29 days - leap year)
    const expectedStart = new Date('2024-02-01T00:00:00');
    const expectedEnd = new Date('2024-02-29T00:00:00');
    
    expect(range.startDate.getTime()).toBe(expectedStart.getTime());
    expect(range.endDate.getTime()).toBe(expectedEnd.getTime());
  });
  
  it('should calculate custom range correctly', () => {
    const range = getDateRange('custom', '2024-01-01', '2024-01-10', testDate);
    
    // When parsing ISO date strings, Date constructor uses local timezone
    const expectedStart = new Date('2024-01-01');
    const expectedEnd = new Date('2024-01-10');
    
    expect(range.startDate.getTime()).toBe(expectedStart.getTime());
    expect(range.endDate.getTime()).toBe(expectedEnd.getTime());
  });
  
  it('should fallback to today for custom range without dates', () => {
    const range = getDateRange('custom', undefined, undefined, testDate);
    
    // Should fallback to midnight of the test date
    const expectedDate = new Date('2024-01-15T00:00:00');
    
    expect(range.startDate.getTime()).toBe(expectedDate.getTime());
    expect(range.endDate.getTime()).toBe(expectedDate.getTime());
  });
});

/**
 * Feature: admin-reports-time-period-filter, Property 6: Date Range Validation Correctness
 * 
 * **Validates: Requirements 6.2, 6.4**
 * 
 * For any pair of dates, validation SHALL fail if and only if the start date is after the end date,
 * and SHALL pass when start date equals or precedes end date.
 */
describe('Property 6: Date Range Validation Correctness', () => {
  // Use integer timestamps to avoid NaN dates from fc.date()
  const validDateArb = fc.integer({ min: new Date('2020-01-01').getTime(), max: new Date('2024-12-31').getTime() })
    .map(ts => new Date(ts))
    .filter(d => !isNaN(d.getTime()));

  test.prop([
    validDateArb,
    validDateArb,
  ], { numRuns: 100 })('should fail if and only if start date > end date', (date1, date2) => {
    // Convert dates to ISO date strings (YYYY-MM-DD format)
    const dateStr1 = date1.toISOString().split('T')[0];
    const dateStr2 = date2.toISOString().split('T')[0];
    
    // Determine which date is earlier
    const startDate = date1 <= date2 ? dateStr1 : dateStr2;
    const endDate = date1 <= date2 ? dateStr2 : dateStr1;
    
    // Test valid range (start <= end)
    const validResult = validateCustomRange(startDate, endDate);
    // Should pass (return null) when start <= end, unless dates are in the future
    if (date1 <= new Date() && date2 <= new Date()) {
      expect(validResult).toBeNull();
    }
    
    // Test invalid range (start > end)
    if (startDate !== endDate) {
      const invalidResult = validateCustomRange(endDate, startDate);
      // Should fail (return error message) when start > end
      expect(invalidResult).toBe('Start date must be before or equal to end date');
    }
  });
});

/**
 * Unit tests for custom date range validation
 */
describe('validateCustomRange - Unit Tests', () => {
  it('should return error when start date is missing', () => {
    const error = validateCustomRange('', '2024-01-15');
    expect(error).toBe('Both start and end dates are required');
  });
  
  it('should return error when end date is missing', () => {
    const error = validateCustomRange('2024-01-01', '');
    expect(error).toBe('Both start and end dates are required');
  });
  
  it('should return error when both dates are missing', () => {
    const error = validateCustomRange('', '');
    expect(error).toBe('Both start and end dates are required');
  });
  
  it('should return error when start date is after end date', () => {
    const error = validateCustomRange('2024-01-15', '2024-01-10');
    expect(error).toBe('Start date must be before or equal to end date');
  });
  
  it('should return null when start date equals end date', () => {
    const error = validateCustomRange('2024-01-15', '2024-01-15');
    expect(error).toBeNull();
  });
  
  it('should return null when start date is before end date', () => {
    const error = validateCustomRange('2024-01-01', '2024-01-15');
    expect(error).toBeNull();
  });
  
  it('should return error for invalid date format', () => {
    const error = validateCustomRange('invalid-date', '2024-01-15');
    expect(error).toBe('Invalid date format');
  });
  
  it('should return error when dates are in the future', () => {
    const futureDate = new Date();
    futureDate.setFullYear(futureDate.getFullYear() + 1);
    const futureDateStr = futureDate.toISOString().split('T')[0];
    
    const error = validateCustomRange(futureDateStr, futureDateStr);
    expect(error).toBe('Dates cannot be in the future');
  });
});

/**
 * Feature: admin-reports-time-period-filter, Property 2: Order Filtering Inclusivity
 *
 * **Validates: Requirements 2.1, 2.7**
 *
 * For any set of orders and any valid date range, filtering orders by that date range
 * SHALL include all and only those orders where the order creation timestamp falls
 * within the range boundaries (inclusive of both start and end).
 */
describe('Property 2: Order Filtering Inclusivity', () => {
  const orderArb = fc.record({
    id: fc.integer({ min: 1, max: 100000 }),
    created_at: fc
      .integer({ min: new Date('2020-01-01').getTime(), max: new Date('2030-12-31').getTime() })
      .map(ts => new Date(ts).toISOString()),
    total_amount: fc.integer({ min: 0, max: 10000 }),
    status: fc.constantFrom('pending', 'paid', 'completed', 'cancelled'),
  });

  const dateArb = fc.integer({
    min: new Date('2020-01-01').getTime(),
    max: new Date('2030-12-31').getTime(),
  }).map(ts => new Date(ts));

  test.prop(
    [fc.array(orderArb, { maxLength: 50 }), dateArb, dateArb],
    { numRuns: 100 }
  )(
    'should include all and only orders within date range boundaries',
    (orders, date1, date2) => {
      // Ensure start <= end
      const startDate = date1 <= date2 ? date1 : date2;
      const endDate = date1 <= date2 ? date2 : date1;

      const filtered = filterOrdersByDateRange(orders, startDate, endDate);

      // Compute the effective boundaries (start of startDate day, end of endDate day)
      const effectiveStart = new Date(startDate);
      effectiveStart.setHours(0, 0, 0, 0);
      const effectiveEnd = new Date(endDate);
      effectiveEnd.setHours(23, 59, 59, 999);

      // All filtered orders must be within the effective range
      for (const order of filtered) {
        const orderDate = new Date(order.created_at);
        expect(orderDate.getTime()).toBeGreaterThanOrEqual(effectiveStart.getTime());
        expect(orderDate.getTime()).toBeLessThanOrEqual(effectiveEnd.getTime());
      }

      // All orders within the effective range must be included in filtered
      // Use object reference equality to avoid false matches from duplicate IDs
      for (const order of orders) {
        const orderDate = new Date(order.created_at);
        const isInRange =
          orderDate.getTime() >= effectiveStart.getTime() &&
          orderDate.getTime() <= effectiveEnd.getTime();
        const isFiltered = filtered.includes(order);
        expect(isInRange).toBe(isFiltered);
      }
    }
  );
});

/**
 * Feature: admin-reports-time-period-filter, Property 3: Summary Metrics Calculation
 *
 * **Validates: Requirements 3.2, 3.3, 3.4, 3.5**
 *
 * For any set of filtered orders, the calculated summary metrics SHALL satisfy:
 * - Total revenue equals the sum of total_amount for orders with status "paid" or "completed"
 * - Completed count equals the number of orders with status "completed"
 * - Pending count equals the number of orders with status "paid"
 * - Average order value equals total of all orders / count, or 0 if no orders exist
 */
describe('Property 3: Summary Metrics Calculation', () => {
  const orderArb = fc.record({
    id: fc.integer({ min: 1, max: 100000 }),
    total_amount: fc.integer({ min: 0, max: 10000 }),
    status: fc.constantFrom('pending', 'paid', 'completed', 'cancelled'),
  });

  test.prop([
    fc.array(orderArb, { maxLength: 100 }),
  ], { numRuns: 100 })(
    'should calculate metrics correctly from filtered orders',
    (orders) => {
      const metrics = calculateSummaryMetrics(orders);

      // Total revenue = sum of paid + completed orders (Requirement 3.2)
      const expectedRevenue = orders
        .filter(o => ['paid', 'completed'].includes(o.status))
        .reduce((sum, o) => sum + o.total_amount, 0);
      expect(metrics.totalRevenue).toBe(expectedRevenue);

      // Completed count = count of completed orders (Requirement 3.3)
      const expectedCompleted = orders.filter(o => o.status === 'completed').length;
      expect(metrics.completedCount).toBe(expectedCompleted);

      // Pending count = count of paid orders (Requirement 3.4)
      const expectedPending = orders.filter(o => o.status === 'paid').length;
      expect(metrics.pendingCount).toBe(expectedPending);

      // Average = total of all orders / count, or 0 if no orders (Requirement 3.5)
      const expectedAvg = orders.length > 0
        ? orders.reduce((sum, o) => sum + o.total_amount, 0) / orders.length
        : 0;
      expect(metrics.averageOrderValue).toBe(expectedAvg);
    }
  );
});

/**
 * Feature: admin-reports-time-period-filter, Property 4: Daily Revenue Aggregation Completeness
 *
 * **Validates: Requirements 4.2, 4.4, 4.5**
 *
 * For any set of orders and any date range (≤ 90 days), aggregating orders by calendar day
 * SHALL produce a data point for every day in the range (including days with zero orders),
 * with each day's value equal to the sum of total_amount for orders created on that day.
 */
import { getDailyRevenueData, getWeeklyRevenueData, getOrderStatusData, prepareExportData, type DateRange } from './dateUtils';

describe('Property 4: Daily Revenue Aggregation Completeness', () => {
  // Generate a date range of at most 90 days (to test daily aggregation path)
  const shortDateRangeArb = fc
    .integer({ min: new Date('2022-01-01').getTime(), max: new Date('2024-12-01').getTime() })
    .chain(startTs => {
      // Range length: 0 to 90 days
      return fc.integer({ min: 0, max: 90 }).map(days => {
        const startDate = new Date(startTs);
        startDate.setHours(0, 0, 0, 0);
        const endDate = new Date(startDate.getTime() + days * 24 * 60 * 60 * 1000);
        endDate.setHours(0, 0, 0, 0);
        return { startDate, endDate } as DateRange;
      });
    });

  // Generate orders with created_at within a given date range
  const ordersWithinRangeArb = (dateRange: DateRange) =>
    fc.array(
      fc.record({
        id: fc.integer({ min: 1, max: 100000 }),
        created_at: fc
          .integer({
            min: dateRange.startDate.getTime(),
            max: dateRange.endDate.getTime() + 24 * 60 * 60 * 1000 - 1,
          })
          .map(ts => new Date(ts).toISOString()),
        total_amount: fc.integer({ min: 0, max: 10000 }),
        status: fc.constantFrom('pending', 'paid', 'completed', 'cancelled'),
      }),
      { maxLength: 50 }
    );

  test.prop(
    [shortDateRangeArb],
    { numRuns: 100 }
  )(
    'should produce a data point for every day in range with correct sum',
    (dateRange) => {
      // Generate orders inline using fc.sample for a fixed range
      const orders = fc.sample(
        fc.array(
          fc.record({
            id: fc.integer({ min: 1, max: 100000 }),
            created_at: fc
              .integer({
                min: dateRange.startDate.getTime(),
                max: dateRange.endDate.getTime() + 24 * 60 * 60 * 1000 - 1,
              })
              .map(ts => new Date(ts).toISOString()),
            total_amount: fc.integer({ min: 0, max: 10000 }),
            status: fc.constantFrom('pending', 'paid', 'completed', 'cancelled'),
          }),
          { maxLength: 20 }
        ),
        1
      )[0];

      const result = getDailyRevenueData(orders, dateRange);

      // Calculate expected number of days in range
      const start = new Date(dateRange.startDate);
      start.setHours(0, 0, 0, 0);
      const end = new Date(dateRange.endDate);
      end.setHours(0, 0, 0, 0);
      const expectedDays = Math.round((end.getTime() - start.getTime()) / (24 * 60 * 60 * 1000)) + 1;

      // Requirement 4.5: one data point per day in range
      expect(result.length).toBe(expectedDays);

      // Requirement 4.4: each day's value equals sum of orders on that day
      result.forEach(point => {
        const expectedSum = orders
          .filter(order => {
            const orderDate = new Date(order.created_at);
            return orderDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) === point.name;
          })
          .reduce((sum, order) => sum + order.total_amount, 0);
        expect(point.value).toBe(expectedSum);
      });

      // Requirement 4.2: all values are non-negative numbers
      result.forEach(point => {
        expect(point.value).toBeGreaterThanOrEqual(0);
      });
    }
  );
});

/**
 * Feature: admin-reports-time-period-filter, Property 8: Aggregation Strategy Switching
 *
 * **Validates: Requirements 9.5**
 *
 * For any date range, if the range spans more than 90 days, getDailyRevenueData SHALL
 * aggregate data by week (fewer data points than days), and if the range spans 90 days
 * or fewer, it SHALL aggregate by day (exactly daysDiff + 1 data points).
 */
describe('Property 8: Aggregation Strategy Switching', () => {
  // Arbitrary for date ranges ≤ 90 days
  const shortRangeArb = fc
    .integer({ min: new Date('2022-01-01').getTime(), max: new Date('2024-06-01').getTime() })
    .chain(startTs =>
      fc.integer({ min: 0, max: 90 }).map(days => {
        const startDate = new Date(startTs);
        startDate.setHours(0, 0, 0, 0);
        const endDate = new Date(startDate.getTime() + days * 24 * 60 * 60 * 1000);
        endDate.setHours(0, 0, 0, 0);
        return { startDate, endDate, days } as DateRange & { days: number };
      })
    );

  // Arbitrary for date ranges > 90 days
  const longRangeArb = fc
    .integer({ min: new Date('2022-01-01').getTime(), max: new Date('2023-06-01').getTime() })
    .chain(startTs =>
      fc.integer({ min: 91, max: 365 }).map(days => {
        const startDate = new Date(startTs);
        startDate.setHours(0, 0, 0, 0);
        const endDate = new Date(startDate.getTime() + days * 24 * 60 * 60 * 1000);
        endDate.setHours(0, 0, 0, 0);
        return { startDate, endDate, days } as DateRange & { days: number };
      })
    );

  const emptyOrders: Array<{ created_at: string; total_amount: number }> = [];

  test.prop(
    [shortRangeArb],
    { numRuns: 100 }
  )(
    'should use daily aggregation for ranges ≤ 90 days',
    ({ startDate, endDate, days }) => {
      const result = getDailyRevenueData(emptyOrders, { startDate, endDate });

      // For ≤ 90 days, should have exactly (days + 1) data points
      const expectedPoints = days + 1;
      expect(result.length).toBe(expectedPoints);
    }
  );

  test.prop(
    [longRangeArb],
    { numRuns: 100 }
  )(
    'should use weekly aggregation for ranges > 90 days',
    ({ startDate, endDate, days }) => {
      const result = getDailyRevenueData(emptyOrders, { startDate, endDate });

      // For > 90 days, should have fewer data points than days (weekly buckets)
      expect(result.length).toBeLessThan(days + 1);

      // Weekly aggregation: number of weeks = ceil(days / 7)
      const expectedWeeks = Math.ceil((days + 1) / 7);
      expect(result.length).toBe(expectedWeeks);
    }
  );
});

/**
 * Feature: admin-reports-time-period-filter, Property 5: Status Distribution Accuracy
 *
 * **Validates: Requirements 5.2, 5.3**
 *
 * For any set of orders, grouping by status and counting SHALL produce counts where
 * the sum of all status counts equals the total number of orders, and each status
 * count equals the number of orders with that status.
 */
describe('Property 5: Status Distribution Accuracy', () => {
  const orderArb = fc.record({
    id: fc.integer({ min: 1, max: 100000 }),
    status: fc.constantFrom('pending', 'paid', 'completed', 'cancelled'),
    total_amount: fc.integer({ min: 0, max: 10000 }),
  });

  test.prop([
    fc.array(orderArb, { maxLength: 100 }),
  ], { numRuns: 100 })(
    'sum of status counts equals total orders and each count is correct',
    (orders) => {
      const result = getOrderStatusData(orders);

      // Requirement 5.2: sum of all status counts equals total number of orders
      const totalCount = result.reduce((sum, point) => sum + point.value, 0);
      expect(totalCount).toBe(orders.length);

      // Requirement 5.3: each status count equals the number of orders with that status
      result.forEach(point => {
        const expectedCount = orders.filter(o => o.status === point.name).length;
        expect(point.value).toBe(expectedCount);
      });

      // Every status present in orders should appear in the result
      const uniqueStatuses = [...new Set(orders.map(o => o.status))];
      uniqueStatuses.forEach(status => {
        const found = result.find(p => p.name === status);
        expect(found).toBeDefined();
      });
    }
  );
});

/**
 * Feature: admin-reports-time-period-filter, Property 7: Export Data Consistency
 *
 * **Validates: Requirements 7.5**
 *
 * For any filtered order dataset, the data exported to Excel or PDF SHALL contain
 * exactly the same orders and calculated metrics as displayed in the UI summary
 * cards and charts.
 */
describe('Property 7: Export Data Consistency', () => {
  const orderArb = fc.record({
    id: fc.integer({ min: 1, max: 100000 }),
    user_name: fc.string({ minLength: 1, maxLength: 30 }),
    total_amount: fc.integer({ min: 0, max: 10000 }),
    status: fc.constantFrom('pending', 'paid', 'completed', 'cancelled'),
    created_at: fc
      .integer({ min: new Date('2020-01-01').getTime(), max: new Date('2030-12-31').getTime() })
      .map(ts => new Date(ts).toISOString()),
  });

  test.prop([
    fc.array(orderArb, { maxLength: 100 }),
  ], { numRuns: 100 })(
    'exported data contains exactly the same orders as the filtered dataset',
    (filteredOrders) => {
      const exportedData = prepareExportData(filteredOrders);

      // The exported data must have the same number of rows as the filtered orders (Requirement 7.5)
      expect(exportedData.length).toBe(filteredOrders.length);

      // Each exported row must correspond to exactly one order in the filtered set
      exportedData.forEach((exportedRow, index) => {
        const sourceOrder = filteredOrders[index];
        expect(exportedRow.id).toBe(sourceOrder.id);
        expect(exportedRow.user_name).toBe(sourceOrder.user_name);
        expect(exportedRow.total_amount).toBe(sourceOrder.total_amount);
        expect(exportedRow.status).toBe(sourceOrder.status);
        expect(exportedRow.created_at).toBe(sourceOrder.created_at);
      });

      // The order IDs in the export must match the order IDs in the filtered set
      const exportedIds = exportedData.map(r => r.id);
      const filteredIds = filteredOrders.map(o => o.id);
      expect(exportedIds).toEqual(filteredIds);
    }
  );
});
