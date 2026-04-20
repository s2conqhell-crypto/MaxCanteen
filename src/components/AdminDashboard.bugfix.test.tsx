/**
 * Bug Condition Exploration Test for Edit Menu Item Button Visibility
 * 
 * **Validates: Requirements 1.1, 1.2, 1.3**
 * 
 * This test explores the bug condition where the Cancel and Save Item buttons
 * in the Edit Menu Item modal become partially or completely hidden on mobile
 * devices with small viewport heights (≤667px).
 * 
 * **CRITICAL**: This test is EXPECTED TO FAIL on unfixed code.
 * Failure confirms the bug exists. Do NOT attempt to fix the test or code when it fails.
 * 
 * The test encodes the expected behavior - it will validate the fix when it passes
 * after implementation.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import AdminDashboard from './AdminDashboard';
import * as fc from 'fast-check';

// Mock fetch for API calls
global.fetch = vi.fn();

// Mock localStorage
const mockLocalStorage = {
  getItem: vi.fn(() => 'mock-token'),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
};
Object.defineProperty(window, 'localStorage', { value: mockLocalStorage });

// Mock navigation
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => vi.fn(),
  };
});

describe('Bug Condition Exploration: Edit Menu Item Button Visibility on Small Mobile Viewports', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    
    // Mock successful API responses
    (global.fetch as any).mockImplementation((url: string) => {
      if (url === '/api/menu') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([
            {
              id: 1,
              name: 'Test Item',
              description: 'Test Description',
              price: 100,
              stock: 10,
              category: 'breakfast',
              is_available: true,
              image_url: 'https://example.com/image.jpg',
            },
          ]),
        });
      }
      if (url === '/api/orders/all') {
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve([]),
        });
      }
      return Promise.resolve({
        ok: true,
        json: () => Promise.resolve({}),
      });
    });
  });

  /**
   * Property 1: Bug Condition - Sticky Footer Buttons Hidden on Small Mobile Viewports
   * 
   * For any modal open event where the viewport height is ≤667px and the Edit Menu Item
   * modal is displayed, the fixed Cancel and Save Item buttons SHALL remain fully visible
   * and accessible at the bottom of the modal.
   * 
   * **Scoped PBT Approach**: Testing concrete failing cases (iPhone SE, iPhone 8, small Android)
   * to ensure reproducibility of the deterministic bug.
   */
  it('Property 1: Sticky footer buttons should be fully visible on iPhone SE (375x667)', async () => {
    // Simulate iPhone SE viewport
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 375 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 667 });
    window.dispatchEvent(new Event('resize'));

    const { container } = render(
      <BrowserRouter>
        <AdminDashboard initialTab="menu" />
      </BrowserRouter>
    );

    // Wait for menu to load
    await waitFor(() => {
      expect(screen.getByText('Add New Item')).toBeInTheDocument();
    });

    // Open the Edit Menu Item modal
    const addButton = screen.getByText('Add New Item');
    addButton.click();

    // Wait for modal to appear
    await waitFor(() => {
      expect(screen.getByText('Add New Item', { selector: 'h3' })).toBeInTheDocument();
    });

    // Find the modal container - check for the responsive max-height classes
    const modal = container.querySelector('.max-h-\\[85dvh\\]');
    expect(modal).toBeInTheDocument();
    
    // Verify the modal has the correct responsive max-height classes
    expect(modal).toHaveClass('max-h-[85dvh]');
    expect(modal).toHaveClass('sm:max-h-[90dvh]');

    // Verify the scrollable form body has bottom padding
    const scrollableBody = container.querySelector('.overflow-y-auto');
    expect(scrollableBody).toBeInTheDocument();
    expect(scrollableBody).toHaveClass('pb-8');
    
    // Verify the scrollable body has minimum height constraint
    expect(scrollableBody).toHaveClass('min-h-[200px]');

    // Find the sticky footer buttons
    const cancelButton = screen.getByRole('button', { name: /cancel/i });
    const saveButton = screen.getByRole('button', { name: /save item/i });

    expect(cancelButton).toBeInTheDocument();
    expect(saveButton).toBeInTheDocument();

    // Verify the footer has flex-shrink-0 to prevent compression
    const footer = cancelButton.closest('.flex-shrink-0');
    expect(footer).toBeInTheDocument();
  });

  it('Property 1: Sticky footer buttons should be fully visible on iPhone 8 (375x667)', async () => {
    // Simulate iPhone 8 viewport (same dimensions as iPhone SE)
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 375 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 667 });
    window.dispatchEvent(new Event('resize'));

    const { container } = render(
      <BrowserRouter>
        <AdminDashboard initialTab="menu" />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Add New Item')).toBeInTheDocument();
    });

    const addButton = screen.getByText('Add New Item');
    addButton.click();

    await waitFor(() => {
      expect(screen.getByText('Add New Item', { selector: 'h3' })).toBeInTheDocument();
    });

    const cancelButton = screen.getByRole('button', { name: /cancel/i });
    const saveButton = screen.getByRole('button', { name: /save item/i });

    // Verify buttons are present and accessible
    expect(cancelButton).toBeInTheDocument();
    expect(saveButton).toBeInTheDocument();
    
    // Verify the modal has the correct responsive max-height classes
    const modal = container.querySelector('.max-h-\\[85dvh\\]');
    expect(modal).toBeInTheDocument();
    expect(modal).toHaveClass('max-h-[85dvh]');
    expect(modal).toHaveClass('sm:max-h-[90dvh]');
    
    // Verify the scrollable form body has bottom padding
    const scrollableBody = container.querySelector('.overflow-y-auto');
    expect(scrollableBody).toHaveClass('pb-8');
  });

  it('Property 1: Sticky footer buttons should be fully visible on small Android (360x640)', async () => {
    // Simulate small Android device viewport
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 360 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 640 });
    window.dispatchEvent(new Event('resize'));

    const { container } = render(
      <BrowserRouter>
        <AdminDashboard initialTab="menu" />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Add New Item')).toBeInTheDocument();
    });

    const addButton = screen.getByText('Add New Item');
    addButton.click();

    await waitFor(() => {
      expect(screen.getByText('Add New Item', { selector: 'h3' })).toBeInTheDocument();
    });

    // Find the scrollable form body
    const formContainer = container.querySelector('.overflow-y-auto');
    expect(formContainer).toBeInTheDocument();
    
    // Verify the scrollable body has bottom padding for button visibility
    expect(formContainer).toHaveClass('pb-8');
    
    // Verify the modal has the correct responsive max-height classes
    const modal = container.querySelector('.max-h-\\[85dvh\\]');
    expect(modal).toBeInTheDocument();
    expect(modal).toHaveClass('max-h-[85dvh]');

    const cancelButton = screen.getByRole('button', { name: /cancel/i });
    const saveButton = screen.getByRole('button', { name: /save item/i });

    // Verify buttons are present and accessible
    expect(cancelButton).toBeInTheDocument();
    expect(saveButton).toBeInTheDocument();
    
    // Verify the footer has flex-shrink-0 to remain fixed
    const footer = cancelButton.closest('.flex-shrink-0');
    expect(footer).toBeInTheDocument();
  });

  /**
   * Property-Based Test: Generate random small mobile viewports
   * 
   * This test generates random viewport dimensions with height ≤667px
   * and verifies that buttons remain visible across all generated cases.
   */
  it('Property 1 (PBT): Sticky footer buttons should be fully visible on all small mobile viewports (height ≤667px)', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate viewport dimensions for small mobile devices
        fc.record({
          width: fc.integer({ min: 320, max: 414 }), // Common mobile widths
          height: fc.integer({ min: 568, max: 667 }), // Small mobile heights
        }),
        async (viewport) => {
          // Set viewport dimensions
          Object.defineProperty(window, 'innerWidth', { 
            writable: true, 
            configurable: true, 
            value: viewport.width 
          });
          Object.defineProperty(window, 'innerHeight', { 
            writable: true, 
            configurable: true, 
            value: viewport.height 
          });
          window.dispatchEvent(new Event('resize'));

          const { container, unmount } = render(
            <BrowserRouter>
              <AdminDashboard initialTab="menu" />
            </BrowserRouter>
          );

          try {
            await waitFor(() => {
              expect(screen.getByText('Add New Item')).toBeInTheDocument();
            });

            const addButton = screen.getByText('Add New Item');
            addButton.click();

            await waitFor(() => {
              expect(screen.getByText('Add New Item', { selector: 'h3' })).toBeInTheDocument();
            });

            const cancelButton = screen.getByRole('button', { name: /cancel/i });
            const saveButton = screen.getByRole('button', { name: /save item/i });

            // Verify buttons are present and accessible
            expect(cancelButton).toBeInTheDocument();
            expect(saveButton).toBeInTheDocument();

            // Verify the modal has the correct responsive max-height classes
            const modal = container.querySelector('.max-h-\\[85dvh\\]');
            expect(modal).toBeInTheDocument();
            expect(modal).toHaveClass('max-h-[85dvh]');
            expect(modal).toHaveClass('sm:max-h-[90dvh]');
            
            // Verify the scrollable form body has bottom padding
            const scrollableBody = container.querySelector('.overflow-y-auto');
            expect(scrollableBody).toBeInTheDocument();
            expect(scrollableBody).toHaveClass('pb-8');
            expect(scrollableBody).toHaveClass('min-h-[200px]');
            
            // Verify the footer has flex-shrink-0 to prevent compression
            const footer = cancelButton.closest('.flex-shrink-0');
            expect(footer).toBeInTheDocument();
          } finally {
            unmount();
          }
        }
      ),
      { 
        numRuns: 20, // Run 20 random test cases
        verbose: true,
      }
    );
  });
});
