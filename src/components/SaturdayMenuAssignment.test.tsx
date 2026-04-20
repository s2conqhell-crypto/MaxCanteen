import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import SaturdayMenuAssignment from './SaturdayMenuAssignment';

/**
 * Unit tests for SaturdayMenuAssignment component
 * 
 * Tests cover:
 * - Component rendering
 * - Date picker functionality
 * - Saturday validation
 * - Menu item fetching and display
 * - Item selection
 * - Assignment submission
 * 
 * Requirements: 3.1, 3.2, 3.6
 */

// Mock fetch globally
global.fetch = vi.fn();

describe('SaturdayMenuAssignment', () => {
  const mockMenuItems = [
    {
      id: 1,
      name: 'Pancakes',
      description: 'Fluffy pancakes',
      price: 5.99,
      category: 'breakfast' as const,
      is_available: true,
      stock: 10
    },
    {
      id: 2,
      name: 'Omelette',
      description: 'Cheese omelette',
      price: 6.99,
      category: 'breakfast' as const,
      is_available: true,
      stock: 15
    },
    {
      id: 3,
      name: 'Burger',
      description: 'Beef burger',
      price: 8.99,
      category: 'lunch' as const,
      is_available: true,
      stock: 20
    },
    {
      id: 4,
      name: 'Pasta',
      description: 'Italian pasta',
      price: 9.99,
      category: 'lunch' as const,
      is_available: true,
      stock: 12
    }
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.setItem('token', 'mock-token');
    
    // Default mock for menu items fetch
    (global.fetch as any).mockImplementation((url: string) => {
      if (url === '/api/menu') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockMenuItems)
        });
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ items: [] })
      });
    });
  });

  it('renders the component with header and date picker', async () => {
    render(<SaturdayMenuAssignment />);
    
    expect(screen.getByText('Saturday Menu Assignment')).toBeInTheDocument();
    expect(screen.getByText('Assign breakfast and lunch items to Saturday dates')).toBeInTheDocument();
    expect(screen.getByLabelText(/Select Saturday Date/i)).toBeInTheDocument();
    expect(screen.getByText('Next Saturday')).toBeInTheDocument();
  });

  it('fetches and displays menu items separated by category', async () => {
    render(<SaturdayMenuAssignment />);
    
    // Select a Saturday date first
    const dateInput = screen.getByLabelText(/Select Saturday Date/i) as HTMLInputElement;
    await userEvent.type(dateInput, '2025-05-03');
    
    await waitFor(() => {
      expect(screen.getByText('Breakfast Items')).toBeInTheDocument();
      expect(screen.getByText('Lunch Items')).toBeInTheDocument();
    });

    // Check breakfast items
    expect(screen.getByText('Pancakes')).toBeInTheDocument();
    expect(screen.getByText('Omelette')).toBeInTheDocument();
    
    // Check lunch items
    expect(screen.getByText('Burger')).toBeInTheDocument();
    expect(screen.getByText('Pasta')).toBeInTheDocument();
  });

  it('shows menu items only after date is selected', async () => {
    render(<SaturdayMenuAssignment />);
    
    // Menu columns should not be visible initially
    expect(screen.queryByText('Breakfast Items')).not.toBeInTheDocument();
    expect(screen.queryByText('Lunch Items')).not.toBeInTheDocument();
    
    // Select a date
    const dateInput = screen.getByLabelText(/Select Saturday Date/i) as HTMLInputElement;
    await userEvent.type(dateInput, '2025-05-03'); // A Saturday
    
    // Menu columns should now be visible
    await waitFor(() => {
      expect(screen.getByText('Breakfast Items')).toBeInTheDocument();
      expect(screen.getByText('Lunch Items')).toBeInTheDocument();
    });
  });

  it('validates that selected date is a Saturday', async () => {
    render(<SaturdayMenuAssignment />);
    
    const dateInput = screen.getByLabelText(/Select Saturday Date/i) as HTMLInputElement;
    
    // Try to select a non-Saturday (2025-05-01 is a Thursday)
    await userEvent.type(dateInput, '2025-05-01');
    
    // Should show error feedback
    await waitFor(() => {
      expect(screen.getByText('Please select a Saturday date')).toBeInTheDocument();
    });
  });

  it('allows selecting breakfast and lunch items independently', async () => {
    render(<SaturdayMenuAssignment />);
    
    // Select a Saturday date
    const dateInput = screen.getByLabelText(/Select Saturday Date/i) as HTMLInputElement;
    await userEvent.type(dateInput, '2025-05-03');
    
    await waitFor(() => {
      expect(screen.getByText('Pancakes')).toBeInTheDocument();
    });
    
    // Select a breakfast item
    const pancakesCheckbox = screen.getByRole('checkbox', { name: /Pancakes/i });
    await userEvent.click(pancakesCheckbox);
    
    // Select a lunch item
    const burgerCheckbox = screen.getByRole('checkbox', { name: /Burger/i });
    await userEvent.click(burgerCheckbox);
    
    // Check selection counts
    await waitFor(() => {
      const selectedTexts = screen.getAllByText('1 selected');
      expect(selectedTexts).toHaveLength(2); // One for breakfast, one for lunch
    });
  });

  it('displays "Next Saturday" button that sets the date', async () => {
    render(<SaturdayMenuAssignment />);
    
    const nextSaturdayButton = screen.getByText('Next Saturday');
    await userEvent.click(nextSaturdayButton);
    
    const dateInput = screen.getByLabelText(/Select Saturday Date/i) as HTMLInputElement;
    
    // Should have a date value set
    expect(dateInput.value).toBeTruthy();
    
    // Verify it's a Saturday (day 6)
    const selectedDate = new Date(dateInput.value + 'T00:00:00');
    expect(selectedDate.getDay()).toBe(6);
  });

  it('shows assign button only when date is selected', async () => {
    render(<SaturdayMenuAssignment />);
    
    // Button should not be visible initially
    expect(screen.queryByText('Assign to Saturday')).not.toBeInTheDocument();
    
    // Select a date
    const dateInput = screen.getByLabelText(/Select Saturday Date/i) as HTMLInputElement;
    await userEvent.type(dateInput, '2025-05-03');
    
    // Button should now be visible
    await waitFor(() => {
      expect(screen.getByText('Assign to Saturday')).toBeInTheDocument();
    });
  });

  it('submits selected items when assign button is clicked', async () => {
    const mockPost = vi.fn((_url: string, _options?: any) =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ success: true, assigned: 2 })
      })
    );
    
    (global.fetch as any).mockImplementation((url: string, options?: any) => {
      if (url === '/api/menu') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockMenuItems)
        });
      }
      if (url === '/api/daily-menu' && options?.method === 'POST') {
        return mockPost(url, options);
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ items: [] })
      });
    });
    
    render(<SaturdayMenuAssignment />);
    
    // Select a date
    const dateInput = screen.getByLabelText(/Select Saturday Date/i) as HTMLInputElement;
    await userEvent.type(dateInput, '2025-05-03');
    
    await waitFor(() => {
      expect(screen.getByText('Pancakes')).toBeInTheDocument();
    });
    
    // Select items
    const pancakesCheckbox = screen.getByRole('checkbox', { name: /Pancakes/i });
    await userEvent.click(pancakesCheckbox);
    
    const burgerCheckbox = screen.getByRole('checkbox', { name: /Burger/i });
    await userEvent.click(burgerCheckbox);
    
    // Click assign button
    const assignButton = screen.getByText('Assign to Saturday');
    await userEvent.click(assignButton);
    
    // Verify API was called with correct data
    await waitFor(() => {
      expect(mockPost).toHaveBeenCalledWith(
        '/api/daily-menu',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            'Content-Type': 'application/json'
          }),
          body: JSON.stringify({
            date: '2025-05-03',
            menuItemIds: [1, 3]
          })
        })
      );
    });
    
    // Should show success message
    await waitFor(() => {
      expect(screen.getByText(/Successfully assigned 2 items/i)).toBeInTheDocument();
    });
  });

  it('shows error feedback when assignment fails', async () => {
    (global.fetch as any).mockImplementation((url: string, options?: any) => {
      if (url === '/api/menu') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockMenuItems)
        });
      }
      if (url === '/api/daily-menu' && options?.method === 'POST') {
        return Promise.resolve({
          ok: false,
          json: () => Promise.resolve({ 
            errors: ['Cannot assign snacks to Saturday'] 
          })
        });
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ items: [] })
      });
    });
    
    render(<SaturdayMenuAssignment />);
    
    // Select a date
    const dateInput = screen.getByLabelText(/Select Saturday Date/i) as HTMLInputElement;
    await userEvent.type(dateInput, '2025-05-03');
    
    await waitFor(() => {
      expect(screen.getByText('Pancakes')).toBeInTheDocument();
    });
    
    // Select an item
    const pancakesCheckbox = screen.getByRole('checkbox', { name: /Pancakes/i });
    await userEvent.click(pancakesCheckbox);
    
    // Click assign button
    const assignButton = screen.getByText('Assign to Saturday');
    await userEvent.click(assignButton);
    
    // Should show error message
    await waitFor(() => {
      expect(screen.getByText(/Cannot assign snacks to Saturday/i)).toBeInTheDocument();
    });
  });

  it('displays existing assignments with checkmark indicator', async () => {
    (global.fetch as any).mockImplementation((url: string) => {
      if (url === '/api/menu') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve(mockMenuItems)
        });
      }
      if (url.startsWith('/api/daily-menu/')) {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({
            items: [
              { menu_item_id: 1, category: 'breakfast', name: 'Pancakes' }
            ]
          })
        });
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ items: [] })
      });
    });
    
    render(<SaturdayMenuAssignment />);
    
    // Select a date
    const dateInput = screen.getByLabelText(/Select Saturday Date/i) as HTMLInputElement;
    await userEvent.type(dateInput, '2025-05-03');
    
    // Wait for existing assignments to load
    await waitFor(() => {
      expect(screen.getByText('Pancakes')).toBeInTheDocument();
    });
    
    // Pancakes should be pre-selected (checkbox checked)
    const pancakesCheckbox = screen.getByRole('checkbox', { name: /Pancakes/i });
    expect(pancakesCheckbox).toBeChecked();
  });
});
