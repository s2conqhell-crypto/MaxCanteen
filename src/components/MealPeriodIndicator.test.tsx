import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import MealPeriodIndicator from './MealPeriodIndicator';

/**
 * Unit tests for MealPeriodIndicator component
 * 
 * Tests verify:
 * - Display for open periods (green indicator with time range)
 * - Display for closed periods (red indicator with next opening time)
 * - Color coding and visual styling
 * - Proper rendering of all props
 * 
 * Requirements: 5.1, 5.2, 5.3, 5.4
 */

describe('MealPeriodIndicator', () => {
  describe('Open Period Display - Breakfast', () => {
    it('should display green indicator for breakfast period', () => {
      const { container } = render(
        <MealPeriodIndicator
          currentPeriod="breakfast"
          periodLabel="Breakfast: 09:00-11:30"
          nextPeriod={undefined}
        />
      );

      // Verify "Canteen Open" status is shown
      expect(screen.getByText('Canteen Open')).toBeInTheDocument();
      
      // Verify period label is displayed
      expect(screen.getByText('Breakfast: 09:00-11:30')).toBeInTheDocument();
      
      // Verify green styling is applied (check for green background class)
      const mainContainer = container.querySelector('.bg-green-50');
      expect(mainContainer).toBeInTheDocument();
      expect(mainContainer?.className).toContain('border-green-200');
    });

    it('should not display next period message when open', () => {
      render(
        <MealPeriodIndicator
          currentPeriod="breakfast"
          periodLabel="Breakfast: 09:00-11:30"
          nextPeriod="Lunch starts at 12:00"
        />
      );

      // Next period should not be shown when canteen is open
      expect(screen.queryByText('Lunch starts at 12:00')).not.toBeInTheDocument();
    });
  });

  describe('Open Period Display - Lunch', () => {
    it('should display green indicator for lunch period', () => {
      const { container } = render(
        <MealPeriodIndicator
          currentPeriod="lunch"
          periodLabel="Lunch: 12:00-15:00"
          nextPeriod={undefined}
        />
      );

      // Verify "Canteen Open" status is shown
      expect(screen.getByText('Canteen Open')).toBeInTheDocument();
      
      // Verify period label is displayed
      expect(screen.getByText('Lunch: 12:00-15:00')).toBeInTheDocument();
      
      // Verify green styling is applied
      const mainContainer = container.querySelector('.bg-green-50');
      expect(mainContainer).toBeInTheDocument();
      expect(mainContainer?.className).toContain('border-green-200');
    });
  });

  describe('Closed Period Display', () => {
    it('should display red indicator when canteen is closed', () => {
      const { container } = render(
        <MealPeriodIndicator
          currentPeriod="closed"
          periodLabel="Canteen Closed"
          nextPeriod="Breakfast starts at 09:00"
        />
      );

      // Verify "Canteen Closed" status is shown (using role to be more specific)
      expect(screen.getByRole('heading', { name: 'Canteen Closed' })).toBeInTheDocument();
      
      // Verify period label is displayed
      expect(screen.getAllByText('Canteen Closed').length).toBeGreaterThan(0);
      
      // Verify red styling is applied
      const mainContainer = container.querySelector('.bg-red-50');
      expect(mainContainer).toBeInTheDocument();
      expect(mainContainer?.className).toContain('border-red-200');
    });

    it('should display next opening time when closed', () => {
      render(
        <MealPeriodIndicator
          currentPeriod="closed"
          periodLabel="Canteen Closed"
          nextPeriod="Lunch starts at 12:00 PM"
        />
      );

      // Verify next period message is shown
      expect(screen.getByText('Lunch starts at 12:00 PM')).toBeInTheDocument();
    });

    it('should handle missing next period gracefully', () => {
      render(
        <MealPeriodIndicator
          currentPeriod="closed"
          periodLabel="Canteen Closed"
          nextPeriod={undefined}
        />
      );

      // Should still render without errors (using role to be more specific)
      expect(screen.getByRole('heading', { name: 'Canteen Closed' })).toBeInTheDocument();
    });
  });

  describe('Visual Styling', () => {
    it('should render Clock icon for open periods', () => {
      const { container } = render(
        <MealPeriodIndicator
          currentPeriod="breakfast"
          periodLabel="Breakfast: 09:00-11:30"
        />
      );

      // Check for Clock icon (lucide-react renders as svg)
      const icon = container.querySelector('svg');
      expect(icon).toBeInTheDocument();
    });

    it('should render AlertCircle icon for closed periods', () => {
      const { container } = render(
        <MealPeriodIndicator
          currentPeriod="closed"
          periodLabel="Canteen Closed"
          nextPeriod="Breakfast starts at 09:00"
        />
      );

      // Check for AlertCircle icon
      const icon = container.querySelector('svg');
      expect(icon).toBeInTheDocument();
    });

    it('should apply consistent border and shadow styling', () => {
      const { container } = render(
        <MealPeriodIndicator
          currentPeriod="breakfast"
          periodLabel="Breakfast: 09:00-11:30"
        />
      );

      const mainContainer = container.firstChild as HTMLElement;
      expect(mainContainer.className).toContain('rounded-2xl');
      expect(mainContainer.className).toContain('border-2');
      expect(mainContainer.className).toContain('shadow-sm');
    });
  });

  describe('Requirement Validation', () => {
    it('should meet Requirement 5.1: Display current meal period indicator', () => {
      render(
        <MealPeriodIndicator
          currentPeriod="breakfast"
          periodLabel="Breakfast: 09:00-11:30"
        />
      );

      // Component renders and displays meal period information
      expect(screen.getByText('Canteen Open')).toBeInTheDocument();
      expect(screen.getByText('Breakfast: 09:00-11:30')).toBeInTheDocument();
    });

    it('should meet Requirement 5.2: Display next opening time when closed', () => {
      render(
        <MealPeriodIndicator
          currentPeriod="closed"
          periodLabel="Canteen Closed"
          nextPeriod="Lunch starts at 12:00 PM"
        />
      );

      // Next opening time is displayed
      expect(screen.getByText('Lunch starts at 12:00 PM')).toBeInTheDocument();
    });

    it('should meet Requirement 5.3: Green indicator for open periods', () => {
      const { container } = render(
        <MealPeriodIndicator
          currentPeriod="lunch"
          periodLabel="Lunch: 12:00-15:00"
        />
      );

      // Green color coding is applied
      const mainContainer = container.firstChild as HTMLElement;
      expect(mainContainer.className).toContain('bg-green-50');
      expect(mainContainer.className).toContain('border-green-200');
    });

    it('should meet Requirement 5.4: Red indicator for closed periods', () => {
      const { container } = render(
        <MealPeriodIndicator
          currentPeriod="closed"
          periodLabel="Canteen Closed"
          nextPeriod="Breakfast starts at 09:00"
        />
      );

      // Red color coding is applied
      const mainContainer = container.firstChild as HTMLElement;
      expect(mainContainer.className).toContain('bg-red-50');
      expect(mainContainer.className).toContain('border-red-200');
    });
  });

  describe('Edge Cases', () => {
    it('should handle empty period label', () => {
      render(
        <MealPeriodIndicator
          currentPeriod="breakfast"
          periodLabel=""
        />
      );

      // Should render without errors
      expect(screen.getByText('Canteen Open')).toBeInTheDocument();
    });

    it('should handle very long period labels', () => {
      const longLabel = 'Breakfast: 09:00-11:30 AM with extended service hours and special menu items available';
      
      render(
        <MealPeriodIndicator
          currentPeriod="breakfast"
          periodLabel={longLabel}
        />
      );

      // Should render and display the full label
      expect(screen.getByText(longLabel)).toBeInTheDocument();
    });

    it('should handle very long next period messages', () => {
      const longMessage = 'Lunch service will begin at 12:00 PM with a special menu featuring seasonal items';
      
      render(
        <MealPeriodIndicator
          currentPeriod="closed"
          periodLabel="Canteen Closed"
          nextPeriod={longMessage}
        />
      );

      // Should render and display the full message
      expect(screen.getByText(longMessage)).toBeInTheDocument();
    });
  });
});
