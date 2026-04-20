# Design Document: Admin Reports Time Period Filter

## Overview

This feature enhances the Admin Dashboard Reports section by adding comprehensive time period filtering capabilities. Currently, the Reports tab displays analytics for all orders with the daily revenue chart showing only the last 7 days. This enhancement introduces a flexible filtering system that allows administrators to analyze sales data across predefined time periods (Last 7/30 Days, This Week/Month, Last Month) and custom date ranges.

The design follows a client-side filtering approach to maintain performance and responsiveness, leveraging the existing orders data already loaded in the component. The filter state will be preserved during tab navigation but reset on page refresh, providing a balance between usability and predictable behavior.

### Key Design Principles

1. **Client-Side Performance**: All filtering operations occur on the client side using the existing orders array, avoiding additional API requests
2. **Responsive UI**: Filter updates trigger immediate visual feedback with loading indicators
3. **State Preservation**: Filter selections persist during tab navigation within the same session
4. **Graceful Degradation**: Charts and metrics handle empty datasets appropriately
5. **Export Consistency**: Exported data reflects the currently applied filter

## Architecture

### Component Structure

The implementation will extend the existing `AdminDashboard.tsx` component with the following additions:

```
AdminDashboard
├── TimePeriodFilter (new component)
│   ├── Preset Options (buttons/tabs)
│   └── Custom Range Picker (conditional)
├── Summary Cards (existing, enhanced with filtering)
├── Export Buttons (existing, enhanced with filtered data)
└── Charts Section (existing, enhanced with filtering)
    ├── Daily Revenue Chart
    └── Order Status Chart
```

### State Management

New state variables to be added to `AdminDashboard`:

```typescript
// Filter state
const [timePeriod, setTimePeriod] = useState<'last7' | 'last30' | 'thisWeek' | 'thisMonth' | 'lastMonth' | 'custom'>('last7');
const [customStartDate, setCustomStartDate] = useState<string>('');
const [customEndDate, setCustomEndDate] = useState<string>('');
const [isFilterLoading, setIsFilterLoading] = useState(false);
```

### Data Flow

1. User selects a time period option
2. `timePeriod` state updates
3. `filteredOrders` computed value recalculates based on date range
4. All analytics components (cards, charts) consume `filteredOrders`
5. Export functions use `filteredOrders` for data generation

## Components and Interfaces

### TimePeriodFilter Component

A new component that renders the filter UI and manages filter state.

**Props Interface:**
```typescript
interface TimePeriodFilterProps {
  selectedPeriod: 'last7' | 'last30' | 'thisWeek' | 'thisMonth' | 'lastMonth' | 'custom';
  onPeriodChange: (period: string) => void;
  customStartDate: string;
  customEndDate: string;
  onCustomStartChange: (date: string) => void;
  onCustomEndChange: (date: string) => void;
  validationError: string | null;
}
```

**Visual Design:**
- Horizontal button group for preset options
- Conditional date picker inputs for custom range
- Error message display for validation issues
- Responsive layout (stacks on mobile)

**Styling:**
- Matches existing design system (rounded-2xl, border styles)
- Active state indication with blue accent color
- Smooth transitions for state changes

### Date Range Calculation Utility

A utility function to compute date ranges based on the selected period:

```typescript
interface DateRange {
  startDate: Date;
  endDate: Date;
}

function getDateRange(
  period: string,
  customStart?: string,
  customEnd?: string
): DateRange {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  
  switch (period) {
    case 'last7':
      return {
        startDate: new Date(today.getTime() - 6 * 24 * 60 * 60 * 1000),
        endDate: today
      };
    case 'last30':
      return {
        startDate: new Date(today.getTime() - 29 * 24 * 60 * 60 * 1000),
        endDate: today
      };
    case 'thisWeek':
      const dayOfWeek = today.getDay();
      return {
        startDate: new Date(today.getTime() - dayOfWeek * 24 * 60 * 60 * 1000),
        endDate: today
      };
    case 'thisMonth':
      return {
        startDate: new Date(today.getFullYear(), today.getMonth(), 1),
        endDate: today
      };
    case 'lastMonth':
      const firstDayLastMonth = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const lastDayLastMonth = new Date(today.getFullYear(), today.getMonth(), 0);
      return {
        startDate: firstDayLastMonth,
        endDate: lastDayLastMonth
      };
    case 'custom':
      return {
        startDate: customStart ? new Date(customStart) : today,
        endDate: customEnd ? new Date(customEnd) : today
      };
    default:
      return { startDate: today, endDate: today };
  }
}
```

### Order Filtering Logic

A computed value that filters orders based on the selected date range:

```typescript
const filteredOrders = useMemo(() => {
  const { startDate, endDate } = getDateRange(
    timePeriod,
    customStartDate,
    customEndDate
  );
  
  // Set time to start/end of day for inclusive comparison
  startDate.setHours(0, 0, 0, 0);
  endDate.setHours(23, 59, 59, 999);
  
  return orders.filter(order => {
    const orderDate = new Date(order.created_at);
    return orderDate >= startDate && orderDate <= endDate;
  });
}, [orders, timePeriod, customStartDate, customEndDate]);
```

### Chart Data Aggregation

Enhanced chart data preparation functions that work with filtered orders:

**Daily Revenue Chart:**
```typescript
const getDailyRevenueData = (orders: Order[], dateRange: DateRange) => {
  const { startDate, endDate } = dateRange;
  const daysDiff = Math.ceil((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
  
  // If range > 90 days, aggregate by week
  if (daysDiff > 90) {
    return getWeeklyRevenueData(orders, dateRange);
  }
  
  // Create map of all days in range with 0 revenue
  const dailyData: Record<string, number> = {};
  for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
    const key = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    dailyData[key] = 0;
  }
  
  // Aggregate order amounts by day
  orders.forEach(order => {
    const date = new Date(order.created_at).toLocaleDateString('en-US', { 
      month: 'short', 
      day: 'numeric' 
    });
    if (dailyData.hasOwnProperty(date)) {
      dailyData[date] += order.total_amount;
    }
  });
  
  return Object.entries(dailyData).map(([name, value]) => ({ name, value }));
};
```

**Order Status Chart:**
```typescript
const getOrderStatusData = (orders: Order[]) => {
  const statusData: Record<string, number> = {};
  orders.forEach(order => {
    statusData[order.status] = (statusData[order.status] || 0) + 1;
  });
  return Object.entries(statusData).map(([name, value]) => ({ name, value }));
};
```

## Data Models

### Filter State Model

```typescript
interface FilterState {
  period: 'last7' | 'last30' | 'thisWeek' | 'thisMonth' | 'lastMonth' | 'custom';
  customStartDate: string; // ISO date string (YYYY-MM-DD)
  customEndDate: string;   // ISO date string (YYYY-MM-DD)
}
```

### Date Range Model

```typescript
interface DateRange {
  startDate: Date;
  endDate: Date;
}
```

### Chart Data Models

```typescript
interface ChartDataPoint {
  name: string;  // Date label or status name
  value: number; // Revenue amount or count
}

interface DailyRevenueData extends ChartDataPoint {
  name: string;  // e.g., "Jan 15"
  value: number; // Revenue in rupees
}

interface OrderStatusData extends ChartDataPoint {
  name: string;  // e.g., "paid", "completed"
  value: number; // Order count
}
```

## Error Handling

### Custom Date Range Validation

**Validation Rules:**
1. Both start and end dates must be provided
2. Start date must be before or equal to end date
3. Dates cannot be in the future

**Error States:**
```typescript
interface ValidationError {
  field: 'startDate' | 'endDate' | 'range';
  message: string;
}

const validateCustomRange = (
  startDate: string,
  endDate: string
): ValidationError | null => {
  if (!startDate || !endDate) {
    return {
      field: 'range',
      message: 'Both start and end dates are required'
    };
  }
  
  const start = new Date(startDate);
  const end = new Date(endDate);
  const today = new Date();
  
  if (start > end) {
    return {
      field: 'range',
      message: 'Start date must be before or equal to end date'
    };
  }
  
  if (start > today || end > today) {
    return {
      field: 'range',
      message: 'Dates cannot be in the future'
    };
  }
  
  return null;
};
```

### Empty Data Handling

**No Orders in Range:**
- Summary cards display "₹0" or "0" values
- Daily Revenue Chart shows empty bars with axis labels
- Order Status Chart displays message: "No orders in selected period"

**Chart Fallback UI:**
```typescript
{filteredOrders.length === 0 ? (
  <div className="h-[220px] flex items-center justify-center text-slate-400">
    <div className="text-center">
      <BarChart3 className="h-12 w-12 mx-auto mb-2 opacity-30" />
      <p className="text-sm font-medium">No data for selected period</p>
    </div>
  </div>
) : (
  <ResponsiveContainer width="100%" height="100%">
    {/* Chart component */}
  </ResponsiveContainer>
)}
```

### Loading States

**Filter Change Loading:**
- Brief loading indicator (spinner or skeleton) during recalculation
- Prevents UI flicker with 100ms debounce
- Maintains previous data visibility during transition

```typescript
const handlePeriodChange = async (newPeriod: string) => {
  setIsFilterLoading(true);
  setTimePeriod(newPeriod);
  
  // Allow React to batch state updates
  await new Promise(resolve => setTimeout(resolve, 0));
  
  setIsFilterLoading(false);
};
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

This feature contains pure logic for date calculations and data filtering that can be validated through property-based testing. The UI rendering and interaction aspects will be tested through example-based integration tests.

### Property 1: Date Range Calculation Correctness

*For any* current date and any period type (last7, last30, thisWeek, thisMonth, lastMonth), the calculated date range SHALL have a start date before or equal to the end date, and the end date SHALL be less than or equal to the current date.

**Validates: Requirements 2.2, 2.3, 2.4, 2.5, 2.6**

### Property 2: Order Filtering Inclusivity

*For any* set of orders and any valid date range, filtering orders by that date range SHALL include all and only those orders where the order creation timestamp falls within the range boundaries (inclusive of both start and end).

**Validates: Requirements 2.1, 2.7**

### Property 3: Summary Metrics Calculation

*For any* set of filtered orders, the calculated summary metrics SHALL satisfy:
- Total revenue equals the sum of total_amount for orders with status "paid" or "completed"
- Completed count equals the number of orders with status "completed"
- Pending count equals the number of orders with status "paid"
- Average order value equals total revenue divided by order count, or 0 if no orders exist

**Validates: Requirements 3.2, 3.3, 3.4, 3.5**

### Property 4: Daily Revenue Aggregation Completeness

*For any* set of orders and any date range, aggregating orders by calendar day SHALL produce a data point for every day in the range (including days with zero orders), with each day's value equal to the sum of total_amount for orders created on that day.

**Validates: Requirements 4.2, 4.4, 4.5**

### Property 5: Status Distribution Accuracy

*For any* set of orders, grouping by status and counting SHALL produce counts where the sum of all status counts equals the total number of orders, and each status count equals the number of orders with that status.

**Validates: Requirements 5.2, 5.3**

### Property 6: Date Range Validation Correctness

*For any* pair of dates, validation SHALL fail if and only if the start date is after the end date, and SHALL pass when start date equals or precedes end date.

**Validates: Requirements 6.2, 6.4**

### Property 7: Export Data Consistency

*For any* filtered order dataset, the data exported to Excel or PDF SHALL contain exactly the same orders and calculated metrics as displayed in the UI summary cards and charts.

**Validates: Requirements 7.5**

### Property 8: Aggregation Strategy Switching

*For any* date range, if the range spans more than 90 days, the daily revenue chart SHALL aggregate data by week instead of by day, and if the range spans 90 days or fewer, it SHALL aggregate by day.

**Validates: Requirements 9.5**

## Testing Strategy

This feature involves UI interactions, date calculations, and data transformations. The testing strategy combines property-based tests for pure logic, unit tests for specific scenarios, and integration tests for UI behavior.

### Property-Based Testing

The pure logic functions (date calculations, filtering, aggregation) will be tested using property-based testing with **fast-check** (JavaScript/TypeScript PBT library). Each property test will run a minimum of 100 iterations to validate correctness across a wide range of inputs.

**Property Test Implementation Requirements:**
- Use fast-check library for property-based testing
- Minimum 100 iterations per property test
- Each test must reference its design document property using the tag format:
  - **Feature: admin-reports-time-period-filter, Property {number}: {property_text}**

**Property Test Examples:**

```typescript
import fc from 'fast-check';

// Feature: admin-reports-time-period-filter, Property 1: Date Range Calculation Correctness
describe('Property 1: Date Range Calculation', () => {
  it('should produce valid date ranges for all period types', () => {
    fc.assert(
      fc.property(
        fc.date({ min: new Date('2020-01-01'), max: new Date('2030-12-31') }),
        fc.constantFrom('last7', 'last30', 'thisWeek', 'thisMonth', 'lastMonth'),
        (currentDate, period) => {
          const range = getDateRange(period, undefined, undefined, currentDate);
          
          // Start date should be before or equal to end date
          expect(range.startDate.getTime()).toBeLessThanOrEqual(range.endDate.getTime());
          
          // End date should not be in the future
          expect(range.endDate.getTime()).toBeLessThanOrEqual(currentDate.getTime());
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Feature: admin-reports-time-period-filter, Property 2: Order Filtering Inclusivity
describe('Property 2: Order Filtering', () => {
  it('should include only orders within date range boundaries', () => {
    fc.assert(
      fc.property(
        fc.array(fc.record({
          id: fc.integer(),
          created_at: fc.date({ min: new Date('2020-01-01'), max: new Date('2030-12-31') }).map(d => d.toISOString()),
          total_amount: fc.integer({ min: 0, max: 10000 }),
          status: fc.constantFrom('pending', 'paid', 'completed', 'cancelled')
        })),
        fc.date({ min: new Date('2020-01-01'), max: new Date('2029-12-31') }),
        fc.date({ min: new Date('2020-01-02'), max: new Date('2030-12-31') }),
        (orders, startDate, endDate) => {
          // Ensure start <= end
          if (startDate > endDate) [startDate, endDate] = [endDate, startDate];
          
          const filtered = filterOrdersByDateRange(orders, startDate, endDate);
          
          // All filtered orders should be within range
          filtered.forEach(order => {
            const orderDate = new Date(order.created_at);
            expect(orderDate.getTime()).toBeGreaterThanOrEqual(startDate.getTime());
            expect(orderDate.getTime()).toBeLessThanOrEqual(endDate.getTime());
          });
          
          // All orders within range should be included
          orders.forEach(order => {
            const orderDate = new Date(order.created_at);
            const isInRange = orderDate >= startDate && orderDate <= endDate;
            const isFiltered = filtered.some(f => f.id === order.id);
            expect(isInRange).toBe(isFiltered);
          });
        }
      ),
      { numRuns: 100 }
    );
  });
});

// Feature: admin-reports-time-period-filter, Property 3: Summary Metrics Calculation
describe('Property 3: Summary Metrics', () => {
  it('should calculate metrics correctly from filtered orders', () => {
    fc.assert(
      fc.property(
        fc.array(fc.record({
          id: fc.integer(),
          total_amount: fc.integer({ min: 0, max: 10000 }),
          status: fc.constantFrom('pending', 'paid', 'completed', 'cancelled')
        })),
        (orders) => {
          const metrics = calculateSummaryMetrics(orders);
          
          // Total revenue = sum of paid + completed orders
          const expectedRevenue = orders
            .filter(o => ['paid', 'completed'].includes(o.status))
            .reduce((sum, o) => sum + o.total_amount, 0);
          expect(metrics.totalRevenue).toBe(expectedRevenue);
          
          // Completed count
          const expectedCompleted = orders.filter(o => o.status === 'completed').length;
          expect(metrics.completedCount).toBe(expectedCompleted);
          
          // Pending count
          const expectedPending = orders.filter(o => o.status === 'paid').length;
          expect(metrics.pendingCount).toBe(expectedPending);
          
          // Average
          const expectedAvg = orders.length > 0 
            ? orders.reduce((sum, o) => sum + o.total_amount, 0) / orders.length 
            : 0;
          expect(metrics.averageOrderValue).toBe(expectedAvg);
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

### Unit Testing

**Date Range Calculation Tests:**
- Test each preset period calculation (last7, last30, thisWeek, thisMonth, lastMonth)
- Test custom range handling
- Test edge cases (month boundaries, year boundaries, leap years)
- Test timezone handling

**Order Filtering Tests:**
- Test filtering with various date ranges
- Test inclusive boundary conditions
- Test empty order arrays
- Test orders at exact boundary times

**Data Aggregation Tests:**
- Test daily revenue aggregation
- Test weekly aggregation for large ranges
- Test status distribution calculation
- Test handling of missing days in range

**Validation Tests:**
- Test custom range validation rules
- Test error message generation
- Test edge cases (same day range, future dates)

### Integration Testing

**Filter UI Interaction Tests:**
- Test preset button selection
- Test custom range input
- Test validation error display
- Test filter state persistence during tab navigation
- Test filter reset on page refresh

**Data Update Tests:**
- Test summary cards update with filtered data
- Test chart data updates
- Test export functions with filtered data
- Test loading states during filter changes

**Example-Based Tests:**

```typescript
describe('TimePeriodFilter', () => {
  it('should display "Last 7 Days" as default selection', () => {
    render(<AdminDashboard />);
    expect(screen.getByText('Last 7 Days')).toHaveClass('active');
  });
  
  it('should show custom date inputs when "Custom Range" is selected', () => {
    render(<AdminDashboard />);
    fireEvent.click(screen.getByText('Custom Range'));
    expect(screen.getByLabelText('Start Date')).toBeInTheDocument();
    expect(screen.getByLabelText('End Date')).toBeInTheDocument();
  });
  
  it('should display error when start date is after end date', () => {
    render(<AdminDashboard />);
    fireEvent.click(screen.getByText('Custom Range'));
    fireEvent.change(screen.getByLabelText('Start Date'), { 
      target: { value: '2024-01-15' } 
    });
    fireEvent.change(screen.getByLabelText('End Date'), { 
      target: { value: '2024-01-10' } 
    });
    expect(screen.getByText(/start date must be before/i)).toBeInTheDocument();
  });
});

describe('Filtered Analytics', () => {
  it('should update summary cards when filter changes', () => {
    const orders = [
      { id: 1, total_amount: 100, status: 'paid', created_at: '2024-01-15' },
      { id: 2, total_amount: 200, status: 'completed', created_at: '2024-01-20' }
    ];
    
    render(<AdminDashboard orders={orders} />);
    
    // Default: Last 7 Days (assuming today is 2024-01-22)
    expect(screen.getByText('₹200')).toBeInTheDocument(); // Only order 2
    
    // Change to Last 30 Days
    fireEvent.click(screen.getByText('Last 30 Days'));
    expect(screen.getByText('₹300')).toBeInTheDocument(); // Both orders
  });
  
  it('should show "No data" message when no orders in range', () => {
    const orders = [
      { id: 1, total_amount: 100, status: 'paid', created_at: '2024-01-01' }
    ];
    
    render(<AdminDashboard orders={orders} />);
    fireEvent.click(screen.getByText('Custom Range'));
    fireEvent.change(screen.getByLabelText('Start Date'), { 
      target: { value: '2024-02-01' } 
    });
    fireEvent.change(screen.getByLabelText('End Date'), { 
      target: { value: '2024-02-28' } 
    });
    
    expect(screen.getByText(/no data for selected period/i)).toBeInTheDocument();
  });
});

describe('Export with Filters', () => {
  it('should export only filtered orders to Excel', async () => {
    const orders = [
      { id: 1, total_amount: 100, status: 'paid', created_at: '2024-01-15' },
      { id: 2, total_amount: 200, status: 'completed', created_at: '2024-01-20' }
    ];
    
    render(<AdminDashboard orders={orders} />);
    fireEvent.click(screen.getByText('Last 7 Days'));
    
    const exportButton = screen.getByText('Excel');
    fireEvent.click(exportButton);
    
    // Verify only orders within last 7 days are exported
    // (Implementation depends on mocking ExcelJS)
  });
});
```

### Performance Testing

**Considerations:**
- Test with large order datasets (1000+ orders)
- Measure filter change response time (target: <500ms)
- Test chart rendering performance with large date ranges
- Test memory usage during repeated filter changes

### Browser Compatibility Testing

**Target Browsers:**
- Chrome/Edge (latest)
- Firefox (latest)
- Safari (latest)
- Mobile browsers (iOS Safari, Chrome Mobile)

**Date Input Considerations:**
- Native date picker support varies by browser
- Fallback to text input with format validation
- Test date format parsing across browsers

## Implementation Plan

### Phase 1: Core Filter Component
1. Create `TimePeriodFilter` component
2. Implement preset period buttons
3. Add custom range date inputs
4. Implement validation logic

### Phase 2: Data Filtering
1. Add filter state to `AdminDashboard`
2. Implement `getDateRange` utility
3. Create `filteredOrders` computed value
4. Update summary cards to use filtered data

### Phase 3: Chart Updates
1. Update daily revenue chart data preparation
2. Add weekly aggregation for large ranges
3. Update order status chart
4. Implement empty state handling

### Phase 4: Export Enhancement
1. Update Excel export to use filtered data
2. Update PDF export to use filtered data
3. Add time period header to exports

### Phase 5: State Persistence
1. Implement filter state preservation during tab navigation
2. Add reset on page refresh
3. Test state management edge cases

### Phase 6: Polish & Testing
1. Add loading indicators
2. Implement smooth transitions
3. Write comprehensive tests
4. Perform cross-browser testing
5. Optimize performance

## Future Enhancements

### Potential Improvements (Out of Scope)
1. **Comparison Mode**: Compare two time periods side-by-side
2. **Saved Filters**: Allow users to save frequently used custom ranges
3. **Relative Ranges**: Add "Last 90 Days", "Last Year" options
4. **Chart Zoom**: Allow users to zoom into specific date ranges on charts
5. **Export Scheduling**: Schedule automated report exports
6. **Filter Presets**: Admin-defined custom presets for common reporting periods
7. **URL State**: Persist filter state in URL for shareable links
8. **Advanced Filters**: Filter by order status, amount range, customer
