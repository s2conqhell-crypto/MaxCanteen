/**
 * Integration test for MealPeriodIndicator in EmployeeDashboard
 * Task 7.2: Verify meal period indicator integration
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import EmployeeDashboard from './EmployeeDashboard';
import * as saturdayUtils from '../lib/saturdayUtils';

// Mock fetch globally
global.fetch = vi.fn();

describe('EmployeeDashboard - MealPeriodIndicator Integration (Task 7.2)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    
    // Mock localStorage
    Storage.prototype.getItem = vi.fn(() => 'mock-token');
    
    // Mock fetch responses
    (global.fetch as any).mockImplementation((url: string) => {
      if (url === '/api/menu/today') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([])
        });
      }
      if (url === '/api/orders/my') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([])
        });
      }
      return Promise.reject(new Error('Unknown URL'));
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('should show MealPeriodIndicator on Saturday during breakfast period', async () => {
    // Mock Saturday 10:00 AM (breakfast period)
    const saturdayMorning = new Date('2025-01-04T10:00:00'); // Saturday
    vi.setSystemTime(saturdayMorning);
    
    // Spy on isSaturday to ensure it's called
    const isSaturdaySpy = vi.spyOn(saturdayUtils, 'isSaturday');
    
    render(<EmployeeDashboard />);
    
    // Wait for component to render
    await waitFor(() => {
      expect(isSaturdaySpy).toHaveBeenCalled();
    });
    
    // Check if MealPeriodIndicator is rendered
    await waitFor(() => {
      expect(screen.getByText('Canteen Open')).toBeInTheDocument();
    });
    
    // Verify breakfast period label is shown
    expect(screen.getByText(/Breakfast:/)).toBeInTheDocument();
  });

  it('should show MealPeriodIndicator on Saturday during lunch period', async () => {
    // Mock Saturday 1:00 PM (lunch period)
    const saturdayAfternoon = new Date('2025-01-04T13:00:00'); // Saturday
    vi.setSystemTime(saturdayAfternoon);
    
    render(<EmployeeDashboard />);
    
    // Wait for component to render
    await waitFor(() => {
      expect(screen.getByText('Canteen Open')).toBeInTheDocument();
    });
    
    // Verify lunch period label is shown
    expect(screen.getByText(/Lunch:/)).toBeInTheDocument();
  });

  it('should show MealPeriodIndicator as closed on Saturday outside meal periods', async () => {
    // Mock Saturday 8:00 AM (before breakfast)
    const saturdayEarly = new Date('2025-01-04T08:00:00'); // Saturday
    vi.setSystemTime(saturdayEarly);
    
    render(<EmployeeDashboard />);
    
    // Wait for component to render
    await waitFor(() => {
      expect(screen.getAllByText('Canteen Closed').length).toBeGreaterThan(0);
    });
    
    // Verify next period message is shown
    expect(screen.getByText(/Breakfast starts at/)).toBeInTheDocument();
  });

  it('should NOT show MealPeriodIndicator on non-Saturday days', async () => {
    // Mock Monday
    const monday = new Date('2025-01-06T10:00:00'); // Monday
    vi.setSystemTime(monday);
    
    render(<EmployeeDashboard />);
    
    // Wait for component to render
    await waitFor(() => {
      // Menu should be visible
      expect(screen.queryByText('Canteen Open')).not.toBeInTheDocument();
      expect(screen.queryByText('Canteen Closed')).not.toBeInTheDocument();
    });
  });

  it('should update meal period state on component mount', async () => {
    // Mock Saturday 10:00 AM (breakfast period)
    const saturdayMorning = new Date('2025-01-04T10:00:00'); // Saturday
    vi.setSystemTime(saturdayMorning);
    
    const getSaturdayMealPeriodSpy = vi.spyOn(saturdayUtils, 'getSaturdayMealPeriod');
    const getMealPeriodLabelSpy = vi.spyOn(saturdayUtils, 'getMealPeriodLabel');
    
    render(<EmployeeDashboard />);
    
    // Wait for meal period functions to be called
    await waitFor(() => {
      expect(getSaturdayMealPeriodSpy).toHaveBeenCalled();
      expect(getMealPeriodLabelSpy).toHaveBeenCalled();
    });
  });
});
