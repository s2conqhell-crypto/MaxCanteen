import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import TimePeriodFilter from './TimePeriodFilter';

describe('TimePeriodFilter - Custom Date Range Validation', () => {
  const defaultProps = {
    selectedPeriod: 'custom' as const,
    onPeriodChange: vi.fn(),
    customStartDate: '',
    customEndDate: '',
    onCustomStartChange: vi.fn(),
    onCustomEndChange: vi.fn(),
    validationError: null,
    onValidationChange: vi.fn(),
  };

  it('should call onValidationChange with error when both dates are empty', () => {
    const onValidationChange = vi.fn();
    render(
      <TimePeriodFilter
        {...defaultProps}
        customStartDate=""
        customEndDate=""
        onValidationChange={onValidationChange}
      />
    );

    // Validation should be triggered on mount
    expect(onValidationChange).toHaveBeenCalledWith('Both start and end dates are required');
  });

  it('should call onValidationChange with error when start date is after end date', () => {
    const onValidationChange = vi.fn();
    render(
      <TimePeriodFilter
        {...defaultProps}
        customStartDate="2024-01-15"
        customEndDate="2024-01-10"
        onValidationChange={onValidationChange}
      />
    );

    expect(onValidationChange).toHaveBeenCalledWith('Start date must be before or equal to end date');
  });

  it('should call onValidationChange with null when dates are valid', () => {
    const onValidationChange = vi.fn();
    render(
      <TimePeriodFilter
        {...defaultProps}
        customStartDate="2024-01-10"
        customEndDate="2024-01-15"
        onValidationChange={onValidationChange}
      />
    );

    expect(onValidationChange).toHaveBeenCalledWith(null);
  });

  it('should call onValidationChange with error when dates are in the future', () => {
    const onValidationChange = vi.fn();
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + 10);
    const futureDateStr = futureDate.toISOString().split('T')[0];

    render(
      <TimePeriodFilter
        {...defaultProps}
        customStartDate={futureDateStr}
        customEndDate={futureDateStr}
        onValidationChange={onValidationChange}
      />
    );

    expect(onValidationChange).toHaveBeenCalledWith('Dates cannot be in the future');
  });

  it('should display validation error message when validationError prop is set', () => {
    render(
      <TimePeriodFilter
        {...defaultProps}
        validationError="Start date must be before or equal to end date"
      />
    );

    expect(screen.getByText('Start date must be before or equal to end date')).toBeInTheDocument();
  });

  it('should not display error message when validationError is null', () => {
    render(
      <TimePeriodFilter
        {...defaultProps}
        validationError={null}
      />
    );

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('should clear validation error when switching from custom to preset period', () => {
    const onValidationChange = vi.fn();
    const { rerender } = render(
      <TimePeriodFilter
        {...defaultProps}
        selectedPeriod="custom"
        customStartDate="2024-01-15"
        customEndDate="2024-01-10"
        onValidationChange={onValidationChange}
      />
    );

    // Should have validation error for invalid custom range
    expect(onValidationChange).toHaveBeenCalledWith('Start date must be before or equal to end date');

    // Switch to preset period
    onValidationChange.mockClear();
    rerender(
      <TimePeriodFilter
        {...defaultProps}
        selectedPeriod="last7"
        customStartDate="2024-01-15"
        customEndDate="2024-01-10"
        onValidationChange={onValidationChange}
      />
    );

    // Should clear validation error
    expect(onValidationChange).toHaveBeenCalledWith(null);
  });

  it('should allow same start and end date (single day range)', () => {
    const onValidationChange = vi.fn();
    render(
      <TimePeriodFilter
        {...defaultProps}
        customStartDate="2024-01-15"
        customEndDate="2024-01-15"
        onValidationChange={onValidationChange}
      />
    );

    expect(onValidationChange).toHaveBeenCalledWith(null);
  });

  it('should show custom date inputs only when Custom Range is selected', () => {
    const { rerender } = render(
      <TimePeriodFilter
        {...defaultProps}
        selectedPeriod="last7"
      />
    );

    // Should not show date inputs for preset period
    expect(screen.queryByLabelText('Start Date')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('End Date')).not.toBeInTheDocument();

    // Switch to custom range
    rerender(
      <TimePeriodFilter
        {...defaultProps}
        selectedPeriod="custom"
      />
    );

    // Should show date inputs
    expect(screen.getByLabelText('Start Date')).toBeInTheDocument();
    expect(screen.getByLabelText('End Date')).toBeInTheDocument();
  });

  it('should call onCustomStartChange when start date input changes', () => {
    const onCustomStartChange = vi.fn();
    render(
      <TimePeriodFilter
        {...defaultProps}
        onCustomStartChange={onCustomStartChange}
      />
    );

    const startDateInput = screen.getByLabelText('Start Date');
    fireEvent.change(startDateInput, { target: { value: '2024-01-10' } });

    expect(onCustomStartChange).toHaveBeenCalledWith('2024-01-10');
  });

  it('should call onCustomEndChange when end date input changes', () => {
    const onCustomEndChange = vi.fn();
    render(
      <TimePeriodFilter
        {...defaultProps}
        onCustomEndChange={onCustomEndChange}
      />
    );

    const endDateInput = screen.getByLabelText('End Date');
    fireEvent.change(endDateInput, { target: { value: '2024-01-15' } });

    expect(onCustomEndChange).toHaveBeenCalledWith('2024-01-15');
  });
});

describe('TimePeriodFilter - Integration Tests', () => {
  const defaultProps = {
    selectedPeriod: 'last7' as const,
    onPeriodChange: vi.fn(),
    customStartDate: '',
    customEndDate: '',
    onCustomStartChange: vi.fn(),
    onCustomEndChange: vi.fn(),
    validationError: null,
    onValidationChange: vi.fn(),
  };

  // ── Task 11.1: Filter UI interactions ──────────────────────────────────────

  it('should render all 6 period buttons', () => {
    render(<TimePeriodFilter {...defaultProps} />);

    expect(screen.getByRole('button', { name: 'Last 7 Days' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Last 30 Days' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'This Week' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'This Month' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Last Month' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Custom Range' })).toBeInTheDocument();
  });

  it('should call onPeriodChange with "last7" when "Last 7 Days" button is clicked', () => {
    const onPeriodChange = vi.fn();
    render(<TimePeriodFilter {...defaultProps} onPeriodChange={onPeriodChange} />);

    fireEvent.click(screen.getByRole('button', { name: 'Last 7 Days' }));

    expect(onPeriodChange).toHaveBeenCalledWith('last7');
  });

  it('should call onPeriodChange with "last30" when "Last 30 Days" button is clicked', () => {
    const onPeriodChange = vi.fn();
    render(<TimePeriodFilter {...defaultProps} onPeriodChange={onPeriodChange} />);

    fireEvent.click(screen.getByRole('button', { name: 'Last 30 Days' }));

    expect(onPeriodChange).toHaveBeenCalledWith('last30');
  });

  it('should call onPeriodChange with "thisWeek" when "This Week" button is clicked', () => {
    const onPeriodChange = vi.fn();
    render(<TimePeriodFilter {...defaultProps} onPeriodChange={onPeriodChange} />);

    fireEvent.click(screen.getByRole('button', { name: 'This Week' }));

    expect(onPeriodChange).toHaveBeenCalledWith('thisWeek');
  });

  it('should call onPeriodChange with "thisMonth" when "This Month" button is clicked', () => {
    const onPeriodChange = vi.fn();
    render(<TimePeriodFilter {...defaultProps} onPeriodChange={onPeriodChange} />);

    fireEvent.click(screen.getByRole('button', { name: 'This Month' }));

    expect(onPeriodChange).toHaveBeenCalledWith('thisMonth');
  });

  it('should call onPeriodChange with "lastMonth" when "Last Month" button is clicked', () => {
    const onPeriodChange = vi.fn();
    render(<TimePeriodFilter {...defaultProps} onPeriodChange={onPeriodChange} />);

    fireEvent.click(screen.getByRole('button', { name: 'Last Month' }));

    expect(onPeriodChange).toHaveBeenCalledWith('lastMonth');
  });

  it('should call onPeriodChange with "custom" when "Custom Range" button is clicked', () => {
    const onPeriodChange = vi.fn();
    render(<TimePeriodFilter {...defaultProps} onPeriodChange={onPeriodChange} />);

    fireEvent.click(screen.getByRole('button', { name: 'Custom Range' }));

    expect(onPeriodChange).toHaveBeenCalledWith('custom');
  });

  it('should apply active styling (bg-blue-500) to the currently selected period button', () => {
    render(<TimePeriodFilter {...defaultProps} selectedPeriod="last7" />);

    const activeButton = screen.getByRole('button', { name: 'Last 7 Days' });
    expect(activeButton).toHaveClass('bg-blue-500');
  });

  it('should apply active styling to "Last 30 Days" when it is the selected period', () => {
    render(<TimePeriodFilter {...defaultProps} selectedPeriod="last30" />);

    const activeButton = screen.getByRole('button', { name: 'Last 30 Days' });
    expect(activeButton).toHaveClass('bg-blue-500');

    // Other buttons should not have active styling
    const inactiveButton = screen.getByRole('button', { name: 'Last 7 Days' });
    expect(inactiveButton).not.toHaveClass('bg-blue-500');
  });

  it('should NOT show custom date inputs when a preset period is selected', () => {
    render(<TimePeriodFilter {...defaultProps} selectedPeriod="last7" />);

    expect(screen.queryByLabelText('Start Date')).not.toBeInTheDocument();
    expect(screen.queryByLabelText('End Date')).not.toBeInTheDocument();
  });

  it('should show custom date inputs when "Custom Range" is selected', () => {
    render(<TimePeriodFilter {...defaultProps} selectedPeriod="custom" />);

    expect(screen.getByLabelText('Start Date')).toBeInTheDocument();
    expect(screen.getByLabelText('End Date')).toBeInTheDocument();
  });

  it('should display validation error message when validationError prop is set', () => {
    render(
      <TimePeriodFilter
        {...defaultProps}
        selectedPeriod="custom"
        validationError="Start date must be before or equal to end date"
      />
    );

    expect(screen.getByText('Start date must be before or equal to end date')).toBeInTheDocument();
  });

  it('should not display any error message when validationError is null', () => {
    render(
      <TimePeriodFilter
        {...defaultProps}
        selectedPeriod="custom"
        validationError={null}
      />
    );

    expect(screen.queryByText(/start date must be/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/dates cannot be/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/both start and end/i)).not.toBeInTheDocument();
  });

  // ── Task 11.2: Filtered analytics updates ─────────────────────────────────

  it('should render without errors when all required props are provided', () => {
    expect(() =>
      render(<TimePeriodFilter {...defaultProps} />)
    ).not.toThrow();
  });

  it('should render the component with "Custom Range" selected and date inputs visible', () => {
    render(
      <TimePeriodFilter
        {...defaultProps}
        selectedPeriod="custom"
        customStartDate="2024-01-01"
        customEndDate="2024-01-31"
      />
    );

    expect(screen.getByRole('button', { name: 'Custom Range' })).toHaveClass('bg-blue-500');
    expect(screen.getByLabelText('Start Date')).toHaveValue('2024-01-01');
    expect(screen.getByLabelText('End Date')).toHaveValue('2024-01-31');
  });

  it('should call onCustomStartChange with the new value when start date input changes', () => {
    const onCustomStartChange = vi.fn();
    render(
      <TimePeriodFilter
        {...defaultProps}
        selectedPeriod="custom"
        onCustomStartChange={onCustomStartChange}
      />
    );

    const startDateInput = screen.getByLabelText('Start Date');
    fireEvent.change(startDateInput, { target: { value: '2024-03-01' } });

    expect(onCustomStartChange).toHaveBeenCalledWith('2024-03-01');
  });

  it('should call onCustomEndChange with the new value when end date input changes', () => {
    const onCustomEndChange = vi.fn();
    render(
      <TimePeriodFilter
        {...defaultProps}
        selectedPeriod="custom"
        onCustomEndChange={onCustomEndChange}
      />
    );

    const endDateInput = screen.getByLabelText('End Date');
    fireEvent.change(endDateInput, { target: { value: '2024-03-31' } });

    expect(onCustomEndChange).toHaveBeenCalledWith('2024-03-31');
  });

  it('should display "Both start and end dates are required" error for empty custom dates', () => {
    render(
      <TimePeriodFilter
        {...defaultProps}
        selectedPeriod="custom"
        customStartDate=""
        customEndDate=""
        validationError="Both start and end dates are required"
      />
    );

    expect(screen.getByText('Both start and end dates are required')).toBeInTheDocument();
  });

  it('should not show custom date inputs for any preset period', () => {
    const presetPeriods = ['last7', 'last30', 'thisWeek', 'thisMonth', 'lastMonth'] as const;

    presetPeriods.forEach((period) => {
      const { unmount } = render(
        <TimePeriodFilter {...defaultProps} selectedPeriod={period} />
      );
      expect(screen.queryByLabelText('Start Date')).not.toBeInTheDocument();
      expect(screen.queryByLabelText('End Date')).not.toBeInTheDocument();
      unmount();
    });
  });
});
