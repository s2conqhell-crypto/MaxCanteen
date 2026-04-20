# Requirements Document

## Introduction

This feature enhances the Admin Dashboard Reports section by adding time period filtering capabilities. Currently, the Reports tab displays analytics for all orders in the system, with the daily revenue chart showing only the last 7 days. This enhancement will allow administrators to filter and analyze sales data across different time periods (weekly, monthly, and custom date ranges), enabling better business insights and trend analysis over various timeframes.

## Glossary

- **Reports_Section**: The "Reports" tab within the Admin Dashboard that displays sales analytics, summary cards, and charts
- **Time_Period_Filter**: A UI component that allows users to select different time ranges for data analysis
- **Summary_Cards**: The four metric cards displaying Total Revenue, Completed Orders, Pending Orders, and Average Order Value
- **Daily_Revenue_Chart**: A bar chart showing revenue aggregated by day
- **Order_Status_Chart**: A pie chart showing the distribution of orders by status
- **Date_Range**: A continuous period defined by a start date and end date
- **Filter_State**: The currently selected time period option (weekly, monthly, or custom)
- **Analytics_Data**: The aggregated order data displayed in charts and summary cards
- **Admin_User**: A user with administrative privileges who can access the Reports section

## Requirements

### Requirement 1: Time Period Filter UI

**User Story:** As an Admin_User, I want to select different time periods for viewing reports, so that I can analyze sales trends over various timeframes.

#### Acceptance Criteria

1. THE Reports_Section SHALL display a Time_Period_Filter component with options for "Last 7 Days", "Last 30 Days", "This Week", "This Month", "Last Month", and "Custom Range"
2. WHEN an Admin_User selects a time period option, THE Time_Period_Filter SHALL visually indicate the selected option
3. WHERE the "Custom Range" option is selected, THE Time_Period_Filter SHALL display date picker inputs for start date and end date
4. THE Time_Period_Filter SHALL be positioned above the Summary_Cards and below the export buttons
5. WHEN the Reports_Section is first loaded, THE Time_Period_Filter SHALL default to "Last 7 Days"

### Requirement 2: Filter Data by Selected Time Period

**User Story:** As an Admin_User, I want the reports data to update when I change the time period, so that I see analytics relevant to my selected timeframe.

#### Acceptance Criteria

1. WHEN an Admin_User selects a time period option, THE Reports_Section SHALL filter all Analytics_Data to include only orders within the selected Date_Range
2. WHEN the "Last 7 Days" option is selected, THE Reports_Section SHALL include orders from the last 7 calendar days including today
3. WHEN the "Last 30 Days" option is selected, THE Reports_Section SHALL include orders from the last 30 calendar days including today
4. WHEN the "This Week" option is selected, THE Reports_Section SHALL include orders from the current week starting on Sunday
5. WHEN the "This Month" option is selected, THE Reports_Section SHALL include orders from the first day of the current month to today
6. WHEN the "Last Month" option is selected, THE Reports_Section SHALL include orders from the first day to the last day of the previous calendar month
7. WHEN the "Custom Range" option is selected with valid start and end dates, THE Reports_Section SHALL include orders where the order creation date falls within the Date_Range inclusive of both boundaries

### Requirement 3: Update Summary Cards with Filtered Data

**User Story:** As an Admin_User, I want the summary cards to reflect the selected time period, so that I can see key metrics for my chosen timeframe.

#### Acceptance Criteria

1. WHEN the Filter_State changes, THE Summary_Cards SHALL recalculate and display metrics based only on orders within the selected Date_Range
2. THE "Total Revenue" card SHALL display the sum of total_amount for all orders with status "paid" or "completed" within the Date_Range
3. THE "Completed" card SHALL display the count of orders with status "completed" within the Date_Range
4. THE "Pending" card SHALL display the count of orders with status "paid" within the Date_Range
5. THE "Avg Order" card SHALL display the average total_amount of all orders within the Date_Range, or "₹0" if no orders exist

### Requirement 4: Update Daily Revenue Chart with Filtered Data

**User Story:** As an Admin_User, I want the daily revenue chart to show data for my selected time period, so that I can visualize revenue trends over that timeframe.

#### Acceptance Criteria

1. WHEN the Filter_State changes, THE Daily_Revenue_Chart SHALL display daily revenue aggregated from orders within the selected Date_Range
2. THE Daily_Revenue_Chart SHALL group orders by calendar day based on the order creation timestamp
3. THE Daily_Revenue_Chart SHALL display each day within the Date_Range on the x-axis in chronological order
4. THE Daily_Revenue_Chart SHALL display the sum of total_amount for each day on the y-axis
5. WHEN no orders exist for a day within the Date_Range, THE Daily_Revenue_Chart SHALL display that day with a value of zero
6. THE Daily_Revenue_Chart title SHALL update to reflect the selected time period (e.g., "Daily Revenue (Last 30 Days)" or "Daily Revenue (Custom Range)")

### Requirement 5: Update Order Status Chart with Filtered Data

**User Story:** As an Admin_User, I want the order status pie chart to reflect my selected time period, so that I can understand order distribution for that timeframe.

#### Acceptance Criteria

1. WHEN the Filter_State changes, THE Order_Status_Chart SHALL display the distribution of order statuses for orders within the selected Date_Range
2. THE Order_Status_Chart SHALL group orders by their status field
3. THE Order_Status_Chart SHALL calculate the count of orders for each status within the Date_Range
4. THE Order_Status_Chart SHALL display each status as a segment with size proportional to its count
5. WHEN no orders exist within the Date_Range, THE Order_Status_Chart SHALL display a message indicating no data is available

### Requirement 6: Custom Date Range Validation

**User Story:** As an Admin_User, I want to receive feedback when I enter invalid date ranges, so that I can correct my input and view valid reports.

#### Acceptance Criteria

1. WHEN an Admin_User selects the "Custom Range" option, THE Time_Period_Filter SHALL require both start date and end date to be provided
2. IF the start date is after the end date, THEN THE Time_Period_Filter SHALL display an error message "Start date must be before or equal to end date"
3. IF the start date is after the end date, THEN THE Reports_Section SHALL not update the Analytics_Data
4. WHEN both start date and end date are valid and start date is before or equal to end date, THE Time_Period_Filter SHALL apply the custom Date_Range
5. THE Time_Period_Filter SHALL allow start date and end date to be the same day (single day range)

### Requirement 7: Export Filtered Data

**User Story:** As an Admin_User, I want to export reports that reflect my selected time period, so that I can share or archive filtered analytics data.

#### Acceptance Criteria

1. WHEN an Admin_User clicks the Excel export button, THE Reports_Section SHALL export only the orders within the currently selected Date_Range
2. WHEN an Admin_User clicks the PDF export button, THE Reports_Section SHALL export only the orders within the currently selected Date_Range
3. THE exported Excel file SHALL include a header row indicating the selected time period
4. THE exported PDF file SHALL include a header indicating the selected time period
5. THE exported files SHALL include the same filtered Analytics_Data displayed in the Summary_Cards and charts

### Requirement 8: Filter State Persistence

**User Story:** As an Admin_User, I want my selected time period to persist when I switch tabs, so that I can return to the Reports tab without losing my filter selection.

#### Acceptance Criteria

1. WHEN an Admin_User selects a time period and switches to a different tab, THE Reports_Section SHALL preserve the Filter_State
2. WHEN an Admin_User returns to the Reports tab, THE Reports_Section SHALL display the previously selected Filter_State
3. WHEN an Admin_User refreshes the browser page, THE Reports_Section SHALL reset the Filter_State to the default "Last 7 Days"
4. WHERE the "Custom Range" option was selected, THE Reports_Section SHALL preserve both the start date and end date when switching tabs

### Requirement 9: Loading and Performance

**User Story:** As an Admin_User, I want the reports to update quickly when I change time periods, so that I can efficiently analyze different timeframes.

#### Acceptance Criteria

1. WHEN an Admin_User changes the Filter_State, THE Reports_Section SHALL update all Analytics_Data within 500 milliseconds
2. THE Reports_Section SHALL perform date filtering on the client side using the existing orders data
3. WHEN the Filter_State changes, THE Reports_Section SHALL display a visual loading indicator while recalculating Analytics_Data
4. THE Reports_Section SHALL not make additional API requests when the Filter_State changes
5. WHEN the Date_Range includes more than 90 days, THE Daily_Revenue_Chart SHALL aggregate data by week instead of by day to maintain chart readability
