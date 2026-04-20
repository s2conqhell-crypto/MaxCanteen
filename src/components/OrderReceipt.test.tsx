import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import OrderReceipt from './OrderReceipt';
import { Order, Role } from '../types';

// ─── Fixture ──────────────────────────────────────────────────────────────────

const baseOrder: Order = {
  id: 42,
  user_id: 1,
  user_name: 'Test User',
  total_amount: 105.00,
  status: 'paid',
  created_at: '2025-06-15T12:34:00.000Z',
  items: [
    { id: 1, order_id: 42, menu_item_id: 1, quantity: 2, price: 40.00, name: 'Masala Dosa' },
    { id: 2, order_id: 42, menu_item_id: 2, quantity: 1, price: 25.00, name: 'Filter Coffee' },
  ],
};

function renderReceipt(order: Order = baseOrder, role: Role = 'employee', onClose = vi.fn()) {
  return render(<OrderReceipt order={order} role={role} onClose={onClose} />);
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('OrderReceipt', () => {
  // 1. Renders without error for each role
  it.each<Role>(['employee', 'vendor', 'admin'])(
    'renders without error for role: %s',
    (role) => {
      expect(() => renderReceipt(baseOrder, role)).not.toThrow();
      expect(screen.getByRole('dialog')).toBeInTheDocument();
    },
  );

  // 2. Customer name visibility by role
  it('shows customer name for vendor role', () => {
    renderReceipt(baseOrder, 'vendor');
    expect(screen.getByText('Test User')).toBeInTheDocument();
  });

  it('shows customer name for admin role', () => {
    renderReceipt(baseOrder, 'admin');
    expect(screen.getByText('Test User')).toBeInTheDocument();
  });

  it('hides customer name for employee role', () => {
    renderReceipt(baseOrder, 'employee');
    expect(screen.queryByText('Test User')).not.toBeInTheDocument();
  });

  // 3. "No items found" when items is empty array
  it('renders "No items found" when order.items is empty', () => {
    renderReceipt({ ...baseOrder, items: [] });
    expect(screen.getByText('No items found')).toBeInTheDocument();
  });

  // 4. "No items found" when items is undefined
  it('renders "No items found" when order.items is undefined', () => {
    renderReceipt({ ...baseOrder, items: undefined });
    expect(screen.getByText('No items found')).toBeInTheDocument();
  });

  // 5. Status badge text for each status
  it.each<Order['status']>(['pending', 'paid', 'completed', 'cancelled'])(
    'status badge shows correct text for status: %s',
    (status) => {
      const labels: Record<Order['status'], string> = {
        pending: 'Pending',
        paid: 'Paid',
        completed: 'Completed',
        cancelled: 'Cancelled',
      };
      renderReceipt({ ...baseOrder, status });
      expect(screen.getByText(labels[status])).toBeInTheDocument();
    },
  );

  // 6. Footer: employee + paid
  it('shows correct footer for employee with paid status', () => {
    renderReceipt({ ...baseOrder, status: 'paid' }, 'employee');
    expect(
      screen.getByText('Show this at the counter to collect your order'),
    ).toBeInTheDocument();
  });

  // 7. Footer: employee + completed
  it('shows correct footer for employee with completed status', () => {
    renderReceipt({ ...baseOrder, status: 'completed' }, 'employee');
    expect(
      screen.getByText('Your order has been fulfilled. Enjoy your meal!'),
    ).toBeInTheDocument();
  });

  // 8. Footer: vendor
  it('shows correct footer for vendor role', () => {
    renderReceipt(baseOrder, 'vendor');
    expect(screen.getByText('Thank you! Come again 🙏')).toBeInTheDocument();
  });

  // 9. Footer: admin
  it('shows correct footer for admin role', () => {
    renderReceipt(baseOrder, 'admin');
    expect(screen.getByText('Max Canteen · Internal Record')).toBeInTheDocument();
  });

  // 10. Brand name always present
  it.each<Role>(['employee', 'vendor', 'admin'])('shows brand name "Max Canteen" for role: %s', (role) => {
    renderReceipt(baseOrder, role);
    expect(screen.getByText('Max Canteen')).toBeInTheDocument();
  });

  // 11. Order ID displayed correctly
  it('displays the order ID as "#ORD-42"', () => {
    renderReceipt(baseOrder);
    expect(screen.getByText('#ORD-42')).toBeInTheDocument();
  });

  // 12. onClose called when close button is clicked
  it('calls onClose when the close button is clicked', () => {
    const onClose = vi.fn();
    renderReceipt(baseOrder, 'employee', onClose);
    fireEvent.click(screen.getByRole('button', { name: /close receipt/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  // 13. Accessibility attributes on modal
  it('has role="dialog" and aria-modal="true"', () => {
    renderReceipt(baseOrder);
    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
  });
});
