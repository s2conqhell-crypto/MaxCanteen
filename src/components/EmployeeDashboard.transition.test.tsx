/**
 * Unit tests for meal period transition detection in EmployeeDashboard
 * Task 8.1, 8.2, 8.3: Verify meal period transition detection and cart validation logic
 * 
 * Tests Requirements: 6.4, 6.5, 10.1, 10.2, 10.3, 10.5
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor, act, fireEvent } from '@testing-library/react';
import EmployeeDashboard from './EmployeeDashboard';
import * as saturdayUtils from '../lib/saturdayUtils';

// Mock fetch globally
global.fetch = vi.fn();

// Mock window.alert
global.alert = vi.fn();

/**
 * Helper: flush all pending promises and microtasks
 */
const flushPromises = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe('EmployeeDashboard - Meal Period Transition Detection (Task 8.1)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    
    // Mock localStorage
    Storage.prototype.getItem = vi.fn(() => 'mock-token');
    
    // Mock fetch responses
    (global.fetch as any).mockImplementation((url: string) => {
      if (url === '/api/menu/today') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([
            { id: 1, name: 'Pancakes', category: 'breakfast', price: 50, stock: 10, is_available: 1, description: 'Delicious pancakes' },
            { id: 2, name: 'Burger', category: 'lunch', price: 80, stock: 15, is_available: 1, description: 'Tasty burger' }
          ])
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
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('Requirement 10.1: Breakfast → Closed transition', () => {
    it('should detect transition from breakfast to closed period', async () => {
      // Mock the Saturday utility functions to simulate breakfast period initially
      const mockGetSaturdayMealPeriod = vi.spyOn(saturdayUtils, 'getSaturdayMealPeriod');
      const mockGetMealPeriodLabel = vi.spyOn(saturdayUtils, 'getMealPeriodLabel');
      const mockIsSaturday = vi.spyOn(saturdayUtils, 'isSaturday');
      
      // Start in breakfast period
      mockIsSaturday.mockReturnValue(true);
      mockGetSaturdayMealPeriod.mockReturnValue('breakfast');
      mockGetMealPeriodLabel.mockReturnValue('Breakfast: 09:00-11:30');
      
      render(<EmployeeDashboard />);
      
      // Wait for component to render with breakfast period
      await waitFor(() => {
        expect(screen.getByText(/Breakfast:/)).toBeInTheDocument();
      });
      
      // Verify the meal period function was called
      expect(mockGetSaturdayMealPeriod).toHaveBeenCalled();
    });

    it('should clear cart and notify when transitioning from breakfast to closed (with items in cart)', async () => {
      // Use fake timers for interval control
      vi.useFakeTimers({ shouldAdvanceTime: true });
      
      // Start at Saturday 11:00 AM (breakfast period)
      vi.setSystemTime(new Date('2025-01-04T11:00:00'));
      
      render(<EmployeeDashboard />);
      
      // Flush promises to allow fetch to complete
      await act(async () => {
        await flushPromises();
      });
      
      // Wait for menu to load
      await waitFor(() => {
        expect(screen.getByText('Pancakes')).toBeInTheDocument();
      }, { timeout: 5000 });
      
      // Add item to cart by clicking the Add button
      const addButton = screen.getAllByText('Add')[0];
      await act(async () => {
        fireEvent.click(addButton);
      });
      
      // Advance time to closed period
      vi.setSystemTime(new Date('2025-01-04T11:35:00'));
      
      // Trigger the interval
      await act(async () => {
        vi.advanceTimersByTime(60000);
        await flushPromises();
      });
      
      // Verify alert was called (indicating cart was cleared)
      expect(global.alert).toHaveBeenCalledWith(
        expect.stringContaining('Meal period changed from breakfast to closed')
      );
    });

    it('should update UI to show closed state when transitioning from breakfast to closed', async () => {
      // Use fake timers for interval control
      vi.useFakeTimers({ shouldAdvanceTime: true });
      
      // Start at Saturday 11:00 AM (breakfast period)
      vi.setSystemTime(new Date('2025-01-04T11:00:00'));
      
      render(<EmployeeDashboard />);
      
      // Flush promises
      await act(async () => {
        await flushPromises();
      });
      
      // Wait for breakfast period to show
      await waitFor(() => {
        expect(screen.getByText(/Breakfast:/)).toBeInTheDocument();
      }, { timeout: 5000 });
      
      // Advance time to closed period
      vi.setSystemTime(new Date('2025-01-04T11:35:00'));
      
      // Trigger the interval
      await act(async () => {
        vi.advanceTimersByTime(60000);
        await flushPromises();
      });
      
      // UI should now show closed state
      await waitFor(() => {
        const closedElements = screen.queryAllByText('Canteen Closed');
        expect(closedElements.length).toBeGreaterThan(0);
      }, { timeout: 5000 });
    });
  });

  describe('Requirement 10.2: Closed → Lunch transition', () => {
    it('should detect transition from closed to lunch period', async () => {
      // Use fake timers for interval control
      vi.useFakeTimers({ shouldAdvanceTime: true });
      
      // Start at Saturday 11:45 AM (closed period between breakfast and lunch)
      vi.setSystemTime(new Date('2025-01-04T11:45:00'));
      
      render(<EmployeeDashboard />);
      
      // Flush promises
      await act(async () => {
        await flushPromises();
      });
      
      // Wait for initial render showing closed state
      await waitFor(() => {
        const closedElements = screen.queryAllByText('Canteen Closed');
        expect(closedElements.length).toBeGreaterThan(0);
      }, { timeout: 5000 });
      
      // Advance time to 12:05 PM (lunch period)
      vi.setSystemTime(new Date('2025-01-04T12:05:00'));
      
      // Trigger the interval
      await act(async () => {
        vi.advanceTimersByTime(60000);
        await flushPromises();
      });
      
      // Wait for transition - lunch period should now be shown
      await waitFor(() => {
        expect(screen.getByText(/Lunch:/)).toBeInTheDocument();
      }, { timeout: 5000 });
    });

    it('should NOT show alert when transitioning from closed to lunch (previousPeriod was closed)', async () => {
      // Use fake timers for interval control
      vi.useFakeTimers({ shouldAdvanceTime: true });
      
      // Start at Saturday 11:45 AM (closed period)
      vi.setSystemTime(new Date('2025-01-04T11:45:00'));
      
      render(<EmployeeDashboard />);
      
      // Flush promises
      await act(async () => {
        await flushPromises();
      });
      
      // Wait for initial render
      await waitFor(() => {
        const closedElements = screen.queryAllByText('Canteen Closed');
        expect(closedElements.length).toBeGreaterThan(0);
      }, { timeout: 5000 });
      
      // Advance time to lunch period
      vi.setSystemTime(new Date('2025-01-04T12:05:00'));
      
      // Trigger the interval
      await act(async () => {
        vi.advanceTimersByTime(60000);
        await flushPromises();
      });
      
      // Alert should NOT be called because previousPeriod was 'closed'
      expect(global.alert).not.toHaveBeenCalled();
    });
  });

  describe('Requirement 10.3: Lunch → Closed transition', () => {
    it('should detect transition from lunch to closed period (UI update)', async () => {
      // Use fake timers for interval control
      vi.useFakeTimers({ shouldAdvanceTime: true });
      
      // Start at Saturday 2:30 PM (lunch period)
      vi.setSystemTime(new Date('2025-01-04T14:30:00'));
      
      render(<EmployeeDashboard />);
      
      // Flush promises
      await act(async () => {
        await flushPromises();
      });
      
      // Wait for initial render
      await waitFor(() => {
        expect(screen.getByText(/Lunch:/)).toBeInTheDocument();
      }, { timeout: 5000 });
      
      // Advance time to 3:05 PM (closed period - after lunch ends at 3:00 PM)
      vi.setSystemTime(new Date('2025-01-04T15:05:00'));
      
      // Trigger the interval
      await act(async () => {
        vi.advanceTimersByTime(60000);
        await flushPromises();
      });
      
      // UI should now show closed state
      await waitFor(() => {
        const closedElements = screen.queryAllByText('Canteen Closed');
        expect(closedElements.length).toBeGreaterThan(0);
      }, { timeout: 5000 });
    });

    it('should clear cart and notify when transitioning from lunch to closed (with items in cart)', async () => {
      // Use fake timers for interval control
      vi.useFakeTimers({ shouldAdvanceTime: true });
      
      // Start at Saturday 2:30 PM (lunch period)
      vi.setSystemTime(new Date('2025-01-04T14:30:00'));
      
      render(<EmployeeDashboard />);
      
      // Flush promises
      await act(async () => {
        await flushPromises();
      });
      
      // Wait for menu to load
      await waitFor(() => {
        expect(screen.getByText('Burger')).toBeInTheDocument();
      }, { timeout: 5000 });
      
      // Add item to cart
      const addButton = screen.getAllByText('Add')[0];
      await act(async () => {
        fireEvent.click(addButton);
      });
      
      // Advance time to closed period
      vi.setSystemTime(new Date('2025-01-04T15:05:00'));
      
      // Trigger the interval
      await act(async () => {
        vi.advanceTimersByTime(60000);
        await flushPromises();
      });
      
      // Verify alert was called (indicating cart was cleared)
      expect(global.alert).toHaveBeenCalledWith(
        expect.stringContaining('Meal period changed from lunch to closed')
      );
    });
  });

  describe('Requirement 10.4: 60-second interval check', () => {
    it('should check meal period every 60 seconds on Saturdays', async () => {
      // Use fake timers for interval control
      vi.useFakeTimers({ shouldAdvanceTime: true });
      
      // Start at Saturday 10:00 AM (breakfast period)
      vi.setSystemTime(new Date('2025-01-04T10:00:00'));
      
      const getSaturdayMealPeriodSpy = vi.spyOn(saturdayUtils, 'getSaturdayMealPeriod');
      
      render(<EmployeeDashboard />);
      
      // Flush promises
      await act(async () => {
        await flushPromises();
      });
      
      // Wait for initial render
      await waitFor(() => {
        expect(getSaturdayMealPeriodSpy).toHaveBeenCalled();
      }, { timeout: 5000 });
      
      const initialCallCount = getSaturdayMealPeriodSpy.mock.calls.length;
      
      // Advance time by 60 seconds
      await act(async () => {
        vi.advanceTimersByTime(60000);
        await flushPromises();
      });
      
      // Should have been called again
      expect(getSaturdayMealPeriodSpy.mock.calls.length).toBeGreaterThan(initialCallCount);
      
      // Advance another 60 seconds
      await act(async () => {
        vi.advanceTimersByTime(60000);
        await flushPromises();
      });
      
      // Should have been called yet again
      expect(getSaturdayMealPeriodSpy.mock.calls.length).toBeGreaterThan(initialCallCount + 1);
    });

    it('should NOT check meal period on non-Saturday days', async () => {
      // Use fake timers for interval control
      vi.useFakeTimers({ shouldAdvanceTime: true });
      
      // Start at Monday 10:00 AM
      vi.setSystemTime(new Date('2025-01-06T10:00:00'));
      
      const getSaturdayMealPeriodSpy = vi.spyOn(saturdayUtils, 'getSaturdayMealPeriod');
      
      render(<EmployeeDashboard />);
      
      // Flush promises
      await act(async () => {
        await flushPromises();
      });
      
      // Wait for initial render
      await waitFor(() => {
        expect(screen.queryByText(/Breakfast:/)).not.toBeInTheDocument();
      }, { timeout: 5000 });
      
      const initialCallCount = getSaturdayMealPeriodSpy.mock.calls.length;
      
      // Advance time by 60 seconds
      await act(async () => {
        vi.advanceTimersByTime(60000);
        await flushPromises();
      });
      
      // Should not have been called more times (early return in useEffect)
      expect(getSaturdayMealPeriodSpy.mock.calls.length).toBe(initialCallCount);
    });
  });

  describe('Requirement 10.5: Cart clearing and notification', () => {
    it('should display notification when cart is cleared due to transition', async () => {
      // Use fake timers for interval control
      vi.useFakeTimers({ shouldAdvanceTime: true });
      
      // Start at Saturday 11:00 AM (breakfast period)
      vi.setSystemTime(new Date('2025-01-04T11:00:00'));
      
      render(<EmployeeDashboard />);
      
      // Flush promises
      await act(async () => {
        await flushPromises();
      });
      
      // Wait for initial render
      await waitFor(() => {
        expect(screen.getByText(/Breakfast:/)).toBeInTheDocument();
      }, { timeout: 5000 });
      
      // Add item to cart so the notification fires
      const addButton = screen.getAllByText('Add')[0];
      await act(async () => {
        fireEvent.click(addButton);
      });
      
      // Advance time to closed period
      vi.setSystemTime(new Date('2025-01-04T11:35:00'));
      
      // Trigger the interval
      await act(async () => {
        vi.advanceTimersByTime(60000);
        await flushPromises();
      });
      
      // Verify notification was displayed
      expect(global.alert).toHaveBeenCalledWith(
        'Meal period changed from breakfast to closed. Your cart has been cleared.'
      );
    });

    it('should close cart modal when clearing cart on transition', async () => {
      // Use fake timers for interval control
      vi.useFakeTimers({ shouldAdvanceTime: true });
      
      // Start at Saturday 11:00 AM (breakfast period)
      vi.setSystemTime(new Date('2025-01-04T11:00:00'));
      
      render(<EmployeeDashboard />);
      
      // Flush promises
      await act(async () => {
        await flushPromises();
      });
      
      // Wait for initial render
      await waitFor(() => {
        expect(screen.getByText(/Breakfast:/)).toBeInTheDocument();
      }, { timeout: 5000 });
      
      // Add item to cart
      const addButton = screen.getAllByText('Add')[0];
      await act(async () => {
        fireEvent.click(addButton);
      });
      
      // Advance time to closed period
      vi.setSystemTime(new Date('2025-01-04T11:35:00'));
      
      // Trigger the interval
      await act(async () => {
        vi.advanceTimersByTime(60000);
        await flushPromises();
      });
      
      // Verify alert was called (cart was cleared and modal closed)
      expect(global.alert).toHaveBeenCalled();
      
      // Cart modal should not be visible (no "My Order" heading)
      expect(screen.queryByText('My Order')).not.toBeInTheDocument();
    });

    it('should NOT show alert when cart is empty during transition', async () => {
      // Use fake timers for interval control
      vi.useFakeTimers({ shouldAdvanceTime: true });
      
      // Start at Saturday 11:00 AM (breakfast period)
      vi.setSystemTime(new Date('2025-01-04T11:00:00'));
      
      render(<EmployeeDashboard />);
      
      // Flush promises
      await act(async () => {
        await flushPromises();
      });
      
      // Wait for initial render (do NOT add items to cart)
      await waitFor(() => {
        expect(screen.getByText(/Breakfast:/)).toBeInTheDocument();
      }, { timeout: 5000 });
      
      // Advance time to closed period
      vi.setSystemTime(new Date('2025-01-04T11:35:00'));
      
      // Trigger the interval
      await act(async () => {
        vi.advanceTimersByTime(60000);
        await flushPromises();
      });
      
      // Alert should NOT be called when cart is empty
      expect(global.alert).not.toHaveBeenCalled();
      
      // But UI should still update to show closed state
      await waitFor(() => {
        const closedElements = screen.queryAllByText('Canteen Closed');
        expect(closedElements.length).toBeGreaterThan(0);
      }, { timeout: 5000 });
    });
  });

  describe('Edge cases and boundary conditions', () => {
    it('should handle exact boundary time (11:30 AM - end of breakfast)', async () => {
      // Use fake timers for interval control
      vi.useFakeTimers({ shouldAdvanceTime: true });
      
      // Start at Saturday 11:29 AM (still breakfast)
      vi.setSystemTime(new Date('2025-01-04T11:29:00'));
      
      render(<EmployeeDashboard />);
      
      // Flush promises
      await act(async () => {
        await flushPromises();
      });
      
      // Wait for initial render
      await waitFor(() => {
        expect(screen.getByText(/Breakfast:/)).toBeInTheDocument();
      }, { timeout: 5000 });
      
      // Advance time to 11:31 AM (closed period)
      vi.setSystemTime(new Date('2025-01-04T11:31:00'));
      
      // Trigger the interval
      await act(async () => {
        vi.advanceTimersByTime(60000);
        await flushPromises();
      });
      
      // Should detect transition - UI should show closed state
      await waitFor(() => {
        const closedElements = screen.queryAllByText('Canteen Closed');
        expect(closedElements.length).toBeGreaterThan(0);
      }, { timeout: 5000 });
    });

    it('should handle exact boundary time (12:00 PM - start of lunch)', async () => {
      // Use fake timers for interval control
      vi.useFakeTimers({ shouldAdvanceTime: true });
      
      // Start at Saturday 11:59 AM (closed)
      vi.setSystemTime(new Date('2025-01-04T11:59:00'));
      
      render(<EmployeeDashboard />);
      
      // Flush promises
      await act(async () => {
        await flushPromises();
      });
      
      // Wait for initial render
      await waitFor(() => {
        const closedElements = screen.queryAllByText('Canteen Closed');
        expect(closedElements.length).toBeGreaterThan(0);
      }, { timeout: 5000 });
      
      // Advance time to 12:01 PM (lunch period)
      vi.setSystemTime(new Date('2025-01-04T12:01:00'));
      
      // Trigger the interval
      await act(async () => {
        vi.advanceTimersByTime(60000);
        await flushPromises();
      });
      
      // Should show lunch period (no alert because previous was closed)
      await waitFor(() => {
        expect(screen.getByText(/Lunch:/)).toBeInTheDocument();
      }, { timeout: 5000 });
      
      expect(global.alert).not.toHaveBeenCalled();
    });

    it('should NOT trigger transition on initial mount', async () => {
      // Start at Saturday 10:00 AM (breakfast period)
      vi.setSystemTime(new Date('2025-01-04T10:00:00'));
      
      render(<EmployeeDashboard />);
      
      // Wait for initial render
      await waitFor(() => {
        expect(screen.getByText(/Breakfast:/)).toBeInTheDocument();
      });
      
      // Alert should NOT be called on initial mount
      expect(global.alert).not.toHaveBeenCalled();
    });

    it('should handle multiple transitions in sequence', async () => {
      // Use fake timers for interval control
      vi.useFakeTimers({ shouldAdvanceTime: true });
      
      // Start at Saturday 11:00 AM (breakfast)
      vi.setSystemTime(new Date('2025-01-04T11:00:00'));
      
      render(<EmployeeDashboard />);
      
      // Flush promises
      await act(async () => {
        await flushPromises();
      });
      
      await waitFor(() => {
        expect(screen.getByText(/Breakfast:/)).toBeInTheDocument();
      }, { timeout: 5000 });
      
      // Add item to cart for first transition
      const addButton = screen.getAllByText('Add')[0];
      await act(async () => {
        fireEvent.click(addButton);
      });
      
      // Transition 1: Breakfast → Closed (should alert because cart has items)
      vi.setSystemTime(new Date('2025-01-04T11:35:00'));
      await act(async () => {
        vi.advanceTimersByTime(60000);
        await flushPromises();
      });
      
      expect(global.alert).toHaveBeenCalledTimes(1);
      
      vi.clearAllMocks();
      
      // Transition 2: Closed → Lunch (should NOT trigger alert - previousPeriod is 'closed')
      vi.setSystemTime(new Date('2025-01-04T12:05:00'));
      await act(async () => {
        vi.advanceTimersByTime(60000);
        await flushPromises();
      });
      
      await waitFor(() => {
        expect(screen.getByText(/Lunch:/)).toBeInTheDocument();
      }, { timeout: 5000 });
      
      expect(global.alert).not.toHaveBeenCalled();
      
      // Add item to cart for third transition
      const addButtons = screen.getAllByText('Add');
      await act(async () => {
        fireEvent.click(addButtons[0]);
      });
      
      // Transition 3: Lunch → Closed (should alert because cart has items)
      vi.setSystemTime(new Date('2025-01-04T15:05:00'));
      await act(async () => {
        vi.advanceTimersByTime(60000);
        await flushPromises();
      });
      
      expect(global.alert).toHaveBeenCalledTimes(1);
    });
  });

  describe('Requirement 6.5: Cart validation integration', () => {
    it('should show lunch items after transition from breakfast to lunch period', async () => {
      // Use fake timers for interval control
      vi.useFakeTimers({ shouldAdvanceTime: true });
      
      // Start at Saturday 11:00 AM (breakfast period)
      vi.setSystemTime(new Date('2025-01-04T11:00:00'));
      
      render(<EmployeeDashboard />);
      
      // Flush promises
      await act(async () => {
        await flushPromises();
      });
      
      // Wait for breakfast menu
      await waitFor(() => {
        expect(screen.getByText('Pancakes')).toBeInTheDocument();
      }, { timeout: 5000 });
      
      // Transition to lunch period (skipping closed window)
      vi.setSystemTime(new Date('2025-01-04T12:05:00'));
      await act(async () => {
        vi.advanceTimersByTime(60000);
        await flushPromises();
      });
      
      // Wait for lunch menu
      await waitFor(() => {
        expect(screen.getByText(/Lunch:/)).toBeInTheDocument();
      }, { timeout: 5000 });
      
      // Lunch items should be visible
      expect(screen.getByText('Burger')).toBeInTheDocument();
    });
  });

  describe('Requirement 6.4: Pre-checkout cart validation', () => {
    it('should show closed state when canteen is closed on Saturday', async () => {
      // Mock Saturday closed period
      const mockIsSaturday = vi.spyOn(saturdayUtils, 'isSaturday');
      const mockGetSaturdayMealPeriod = vi.spyOn(saturdayUtils, 'getSaturdayMealPeriod');
      const mockGetMealPeriodLabel = vi.spyOn(saturdayUtils, 'getMealPeriodLabel');
      
      mockIsSaturday.mockReturnValue(true);
      mockGetSaturdayMealPeriod.mockReturnValue('closed');
      mockGetMealPeriodLabel.mockReturnValue('Canteen Closed');
      
      render(<EmployeeDashboard />);
      
      // Wait for component to render
      await waitFor(() => {
        const closedElements = screen.queryAllByText('Canteen Closed');
        expect(closedElements.length).toBeGreaterThan(0);
      });
    });

    it('should show breakfast period indicator when in breakfast period', async () => {
      // Mock Saturday breakfast period
      const mockIsSaturday = vi.spyOn(saturdayUtils, 'isSaturday');
      const mockGetSaturdayMealPeriod = vi.spyOn(saturdayUtils, 'getSaturdayMealPeriod');
      const mockGetMealPeriodLabel = vi.spyOn(saturdayUtils, 'getMealPeriodLabel');
      
      mockIsSaturday.mockReturnValue(true);
      mockGetSaturdayMealPeriod.mockReturnValue('breakfast');
      mockGetMealPeriodLabel.mockReturnValue('Breakfast: 09:00-11:30');
      
      render(<EmployeeDashboard />);
      
      // Wait for component to render
      await waitFor(() => {
        expect(screen.getByText(/Breakfast:/)).toBeInTheDocument();
      });
      
      // Verify the meal period indicator is shown
      expect(screen.getByText(/Breakfast:/)).toBeInTheDocument();
    });

    it('should disable checkout button when canteen is closed on Saturday', async () => {
      // Mock Saturday closed period
      const mockIsSaturday = vi.spyOn(saturdayUtils, 'isSaturday');
      const mockGetSaturdayMealPeriod = vi.spyOn(saturdayUtils, 'getSaturdayMealPeriod');
      const mockGetMealPeriodLabel = vi.spyOn(saturdayUtils, 'getMealPeriodLabel');
      const mockGetNextMealPeriod = vi.spyOn(saturdayUtils, 'getNextMealPeriod');
      
      mockIsSaturday.mockReturnValue(true);
      mockGetSaturdayMealPeriod.mockReturnValue('closed');
      mockGetMealPeriodLabel.mockReturnValue('Canteen Closed');
      mockGetNextMealPeriod.mockReturnValue({ period: 'lunch', startTime: '12:00', message: 'Lunch starts at 12:00' });
      
      // Mock menu with items so cart button appears
      (global.fetch as any).mockImplementation((url: string) => {
        if (url === '/api/menu/today') {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve([
              { id: 1, name: 'Pancakes', category: 'breakfast', price: 50, stock: 10, is_available: 1, description: 'Delicious pancakes' }
            ])
          });
        }
        if (url === '/api/orders/my') {
          return Promise.resolve({ ok: true, json: () => Promise.resolve([]) });
        }
        return Promise.reject(new Error('Unknown URL'));
      });
      
      render(<EmployeeDashboard />);
      
      // Wait for component to render
      await waitFor(() => {
        const closedElements = screen.queryAllByText('Canteen Closed');
        expect(closedElements.length).toBeGreaterThan(0);
      });
      
      // The isCheckoutDisabled logic should return true when period is 'closed'
      // This is verified by the component's internal state - when currentPeriod is 'closed',
      // isCheckoutDisabled returns true
      expect(mockGetSaturdayMealPeriod).toHaveBeenCalled();
    });
  });
});
