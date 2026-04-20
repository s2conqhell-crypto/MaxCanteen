import React, { useEffect } from 'react';
import { Calendar } from 'lucide-react';
import { cn } from '../lib/utils';
import { validateCustomRange } from '../lib/dateUtils';

export interface TimePeriodFilterProps {
  selectedPeriod: 'last7' | 'last30' | 'thisWeek' | 'thisMonth' | 'lastMonth' | 'custom';
  onPeriodChange: (period: 'last7' | 'last30' | 'thisWeek' | 'thisMonth' | 'lastMonth' | 'custom') => void;
  customStartDate: string;
  customEndDate: string;
  onCustomStartChange: (date: string) => void;
  onCustomEndChange: (date: string) => void;
  validationError: string | null;
  onValidationChange: (error: string | null) => void;
}

export default function TimePeriodFilter({
  selectedPeriod,
  onPeriodChange,
  customStartDate,
  customEndDate,
  onCustomStartChange,
  onCustomEndChange,
  validationError,
  onValidationChange,
}: TimePeriodFilterProps) {
  // Validate custom date range whenever dates change
  useEffect(() => {
    if (selectedPeriod === 'custom') {
      const error = validateCustomRange(customStartDate, customEndDate);
      onValidationChange(error);
    } else {
      // Clear validation error when not in custom mode
      onValidationChange(null);
    }
  }, [selectedPeriod, customStartDate, customEndDate, onValidationChange]);
  const periods = [
    { id: 'last7' as const, label: 'Last 7 Days' },
    { id: 'last30' as const, label: 'Last 30 Days' },
    { id: 'thisWeek' as const, label: 'This Week' },
    { id: 'thisMonth' as const, label: 'This Month' },
    { id: 'lastMonth' as const, label: 'Last Month' },
    { id: 'custom' as const, label: 'Custom Range' },
  ];

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-50 bg-slate-50/50 flex items-center gap-2">
        <Calendar className="h-4 w-4 text-slate-400" />
        <h3 className="text-sm font-black text-slate-900">Time Period</h3>
      </div>
      
      <div className="p-4 space-y-4">
        {/* Preset period buttons - horizontal on desktop, wrap on mobile */}
        <div className="flex flex-wrap gap-2">
          {periods.map((period) => (
            <button
              key={period.id}
              onClick={() => onPeriodChange(period.id)}
              className={cn(
                "px-4 py-2 rounded-xl text-sm font-bold transition-all border",
                selectedPeriod === period.id
                  ? "bg-blue-500 text-white border-blue-500 shadow-sm"
                  : "bg-white text-slate-600 border-slate-200 hover:border-blue-500 hover:text-blue-500"
              )}
            >
              {period.label}
            </button>
          ))}
        </div>

        {/* Custom date range inputs - shown only when "Custom Range" is selected */}
        {selectedPeriod === 'custom' && (
          <div className="pt-4 border-t border-slate-100 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="custom-start-date" className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
                  Start Date
                </label>
                <input
                  id="custom-start-date"
                  type="date"
                  value={customStartDate}
                  onChange={(e) => onCustomStartChange(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all text-sm font-medium"
                />
              </div>
              <div>
                <label htmlFor="custom-end-date" className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">
                  End Date
                </label>
                <input
                  id="custom-end-date"
                  type="date"
                  value={customEndDate}
                  onChange={(e) => onCustomEndChange(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-all text-sm font-medium"
                />
              </div>
            </div>

            {/* Validation error message */}
            {validationError && (
              <div className="px-4 py-3 rounded-xl bg-red-50 border border-red-100">
                <p className="text-sm font-bold text-red-600">{validationError}</p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
