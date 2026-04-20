/**
 * Preservation Property Tests for Edit Menu Item Modal
 * 
 * **Validates: Requirements 3.1, 3.2, 3.3, 3.4, 3.5, 3.6**
 * 
 * This test suite follows the observation-first methodology:
 * 1. Observe behavior on UNFIXED code for non-buggy inputs (desktop, tablet, large mobile)
 * 2. Write property-based tests capturing observed behavior patterns
 * 3. Tests should PASS on unfixed code (confirms baseline behavior to preserve)
 * 
 * **Property 2: Preservation** - Desktop and Tablet Modal Behavior Unchanged
 * 
 * For any modal open event where the viewport width is ≥1024px OR viewport height is >667px,
 * the Edit Menu Item modal SHALL display exactly as it currently does, with all form fields,
 * buttons, and interactions functioning identically to the original implementation.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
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

describe('Preservation Property Tests: Desktop and Tablet Modal Behavior', () => {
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
   * Baseline observation tests on UNFIXED code
   * These tests document the expected behavior that must be preserved
   */

  it('Baseline: Desktop modal displays with all buttons visible (1920x1080)', async () => {
    // Simulate desktop viewport
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 1920 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 1080 });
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

    // Verify all form fields are present
    expect(screen.getByPlaceholderText('e.g. Masala Dosa')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Describe the item...')).toBeInTheDocument();
    
    // Find inputs by their labels (using text content, not aria-label)
    const priceLabel = screen.getByText(/Price \(₹\)/i);
    expect(priceLabel).toBeInTheDocument();
    const stockLabel = screen.getByText(/Stock/i, { selector: 'label' });
    expect(stockLabel).toBeInTheDocument();
    const categoryLabel = screen.getByText(/Category/i, { selector: 'label' });
    expect(categoryLabel).toBeInTheDocument();
    expect(screen.getByLabelText(/Show in Employee Menu/i)).toBeInTheDocument();

    // Verify buttons are visible
    const cancelButton = screen.getByRole('button', { name: /cancel/i });
    const saveButton = screen.getByRole('button', { name: /save item/i });
    
    expect(cancelButton).toBeInTheDocument();
    expect(saveButton).toBeInTheDocument();

    // Verify buttons are within viewport
    const cancelRect = cancelButton.getBoundingClientRect();
    const saveRect = saveButton.getBoundingClientRect();
    
    expect(cancelRect.bottom).toBeLessThanOrEqual(window.innerHeight);
    expect(saveRect.bottom).toBeLessThanOrEqual(window.innerHeight);
  });

  it('Baseline: Tablet modal displays identically (768x1024)', async () => {
    // Simulate tablet viewport
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 768 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 1024 });
    window.dispatchEvent(new Event('resize'));

    render(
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

    // Verify all form fields work
    expect(screen.getByPlaceholderText('e.g. Masala Dosa')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Describe the item...')).toBeInTheDocument();

    // Verify buttons are accessible
    const cancelButton = screen.getByRole('button', { name: /cancel/i });
    const saveButton = screen.getByRole('button', { name: /save item/i });
    
    expect(cancelButton).toBeInTheDocument();
    expect(saveButton).toBeInTheDocument();
  });

  it('Baseline: Large mobile modal displays correctly (414x896, iPhone 11)', async () => {
    // Simulate iPhone 11 viewport (height > 667px, so not affected by bug)
    Object.defineProperty(window, 'innerWidth', { writable: true, configurable: true, value: 414 });
    Object.defineProperty(window, 'innerHeight', { writable: true, configurable: true, value: 896 });
    window.dispatchEvent(new Event('resize'));

    render(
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

    // Verify buttons are visible
    const cancelButton = screen.getByRole('button', { name: /cancel/i });
    const saveButton = screen.getByRole('button', { name: /save item/i });
    
    const cancelRect = cancelButton.getBoundingClientRect();
    const saveRect = saveButton.getBoundingClientRect();
    
    expect(cancelRect.bottom).toBeLessThanOrEqual(window.innerHeight);
    expect(saveRect.bottom).toBeLessThanOrEqual(window.innerHeight);
  });

  /**
   * Property-Based Test: Modal behavior is preserved for all non-buggy viewports
   * 
   * This test generates random viewport dimensions where the bug does NOT occur
   * (viewport width ≥1024px OR viewport height >667px) and verifies that the
   * modal displays correctly with all buttons visible.
   */
  it('Property 2 (PBT): Modal displays correctly on all non-small-mobile viewports', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate viewport dimensions for non-buggy cases
        fc.oneof(
          // Desktop viewports (width ≥1024px)
          fc.record({
            width: fc.integer({ min: 1024, max: 1920 }),
            height: fc.integer({ min: 600, max: 1080 }),
          }),
          // Large mobile/tablet viewports (height >667px)
          fc.record({
            width: fc.integer({ min: 375, max: 768 }),
            height: fc.integer({ min: 668, max: 1024 }),
          })
        ),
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

          const { unmount } = render(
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

            // Verify all form fields are present (preservation of form functionality)
            expect(screen.getByPlaceholderText('e.g. Masala Dosa')).toBeInTheDocument();
            expect(screen.getByPlaceholderText('Describe the item...')).toBeInTheDocument();

            // Verify buttons are visible and accessible
            const cancelButton = screen.getByRole('button', { name: /cancel/i });
            const saveButton = screen.getByRole('button', { name: /save item/i });

            expect(cancelButton).toBeInTheDocument();
            expect(saveButton).toBeInTheDocument();

            const cancelRect = cancelButton.getBoundingClientRect();
            const saveRect = saveButton.getBoundingClientRect();

            // Assert buttons are fully visible within viewport (preservation property)
            expect(cancelRect.bottom).toBeLessThanOrEqual(viewport.height);
            expect(cancelRect.top).toBeGreaterThanOrEqual(0);
            expect(saveRect.bottom).toBeLessThanOrEqual(viewport.height);
            expect(saveRect.top).toBeGreaterThanOrEqual(0);
          } finally {
            unmount();
          }
        }
      ),
      { 
        numRuns: 30, // Run 30 random test cases for strong guarantees
        verbose: true,
      }
    );
  });

  /**
   * Property-Based Test: Form field interactions work identically
   * 
   * Verifies that all input fields, textarea, select, and checkbox work correctly
   * across different viewport sizes (preservation of form functionality).
   */
  it('Property 2 (PBT): Form field interactions work identically across viewports', async () => {
    await fc.assert(
      fc.asyncProperty(
        // Generate viewport dimensions for non-buggy cases
        fc.record({
          width: fc.integer({ min: 768, max: 1920 }),
          height: fc.integer({ min: 668, max: 1080 }),
        }),
        async (viewport) => {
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

          const { unmount } = render(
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

            // Verify all form fields are editable
            const nameInput = screen.getByPlaceholderText('e.g. Masala Dosa') as HTMLInputElement;
            const descriptionTextarea = screen.getByPlaceholderText('Describe the item...') as HTMLTextAreaElement;
            
            // Find inputs by their container structure (labels don't have 'for' attribute)
            const priceLabel = screen.getByText(/Price \(₹\)/i);
            const stockLabel = screen.getByText(/Stock/i, { selector: 'label' });
            const categoryLabel = screen.getByText(/Category/i, { selector: 'label' });
            const availabilityCheckbox = screen.getByLabelText(/Show in Employee Menu/i) as HTMLInputElement;

            // All fields should be present
            expect(nameInput).toBeInTheDocument();
            expect(descriptionTextarea).toBeInTheDocument();
            expect(priceLabel).toBeInTheDocument();
            expect(stockLabel).toBeInTheDocument();
            expect(categoryLabel).toBeInTheDocument();
            expect(availabilityCheckbox).toBeInTheDocument();

            // Verify fields are not disabled
            expect(nameInput).not.toBeDisabled();
            expect(descriptionTextarea).not.toBeDisabled();
            expect(availabilityCheckbox).not.toBeDisabled();
          } finally {
            unmount();
          }
        }
      ),
      { 
        numRuns: 20,
        verbose: true,
      }
    );
  });

  /**
   * Property-Based Test: Modal close operations work identically
   * 
   * Verifies that clicking X button, Cancel button, and backdrop close the modal
   * identically across different viewport sizes.
   */
  it('Property 2 (PBT): Modal close operations work identically across viewports', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          width: fc.integer({ min: 768, max: 1920 }),
          height: fc.integer({ min: 668, max: 1080 }),
        }),
        async (viewport) => {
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

          const { unmount } = render(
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

            // Verify Cancel button is present and clickable
            const cancelButton = screen.getByRole('button', { name: /cancel/i });
            expect(cancelButton).toBeInTheDocument();
            expect(cancelButton).not.toBeDisabled();

            // Verify X button is present
            const closeButtons = screen.getAllByRole('button');
            const xButton = closeButtons.find(btn => {
              const svg = btn.querySelector('svg');
              return svg && btn.className.includes('hover:bg-slate-100');
            });
            expect(xButton).toBeInTheDocument();
          } finally {
            unmount();
          }
        }
      ),
      { 
        numRuns: 15,
        verbose: true,
      }
    );
  });

  /**
   * Baseline: Delete Confirmation modal displays correctly
   * 
   * Verifies that the Delete Confirmation modal (separate from Edit Menu Item modal)
   * continues to display correctly with all buttons visible.
   */
  it('Baseline: Delete Confirmation modal displays correctly on all devices', async () => {
    // Test on small mobile (where Edit Menu Item bug occurs)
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

    // Wait for menu items to load
    await waitFor(() => {
      const deleteButtons = screen.getAllByRole('button');
      const trashButton = deleteButtons.find(btn => {
        const svg = btn.querySelector('svg');
        return svg && btn.className.includes('hover:text-red-500');
      });
      expect(trashButton).toBeInTheDocument();
    });

    // Click delete button on a menu item
    const deleteButtons = screen.getAllByRole('button');
    const trashButton = deleteButtons.find(btn => {
      const svg = btn.querySelector('svg');
      return svg && btn.className.includes('hover:text-red-500');
    });
    
    if (trashButton) {
      trashButton.click();

      // Wait for delete confirmation modal
      await waitFor(() => {
        expect(screen.getByText('Delete Item?')).toBeInTheDocument();
      });

      // Verify both buttons are visible
      const cancelButton = screen.getByRole('button', { name: /cancel/i });
      const deleteButton = screen.getAllByRole('button').find(btn =>
        btn.textContent?.toLowerCase().includes('delete') &&
        btn.className.includes('bg-red')
      ) ?? screen.getAllByRole('button', { name: /delete/i })[0];

      expect(cancelButton).toBeInTheDocument();
      expect(deleteButton).toBeDefined();

      const cancelRect = cancelButton.getBoundingClientRect();
      const deleteRect = deleteButton.getBoundingClientRect();

      // Buttons should be fully visible
      expect(cancelRect.bottom).toBeLessThanOrEqual(window.innerHeight);
      expect(deleteRect.bottom).toBeLessThanOrEqual(window.innerHeight);
    }
  });

  /**
   * Property-Based Test: Viewport height boundary condition (exactly 668px)
   * 
   * Tests the boundary condition where viewport height is exactly 668px
   * (just above the bug threshold of 667px). Modal should work correctly.
   */
  it('Property 2 (PBT): Modal works correctly at viewport height boundary (668px)', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.record({
          width: fc.integer({ min: 375, max: 768 }),
          height: fc.constant(668), // Exactly at boundary
        }),
        async (viewport) => {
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

          const { unmount } = render(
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

            const cancelRect = cancelButton.getBoundingClientRect();
            const saveRect = saveButton.getBoundingClientRect();

            // At height=668px (just above bug threshold), buttons should be visible
            expect(cancelRect.bottom).toBeLessThanOrEqual(viewport.height);
            expect(saveRect.bottom).toBeLessThanOrEqual(viewport.height);
          } finally {
            unmount();
          }
        }
      ),
      { 
        numRuns: 10,
        verbose: true,
      }
    );
  });
});
