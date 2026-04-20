import { useState, useEffect, ChangeEvent } from 'react';
import { MenuItem } from '../types';
import { Calendar, CheckCircle2, Coffee, Utensils, AlertCircle, Loader2 } from 'lucide-react';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

/**
 * SaturdayMenuAssignment Component
 * 
 * Allows vendors to assign menu items to Saturday dates with separate
 * breakfast and lunch period management.
 * 
 * Requirements: 3.1, 3.2, 3.6
 */
export default function SaturdayMenuAssignment() {
  const [selectedDate, setSelectedDate] = useState<string>('');
  const [allMenuItems, setAllMenuItems] = useState<MenuItem[]>([]);
  const [selectedBreakfastIds, setSelectedBreakfastIds] = useState<Set<number>>(new Set());
  const [selectedLunchIds, setSelectedLunchIds] = useState<Set<number>>(new Set());
  const [existingAssignments, setExistingAssignments] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(false);
  const [itemsLoading, setItemsLoading] = useState(true);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  // Auto-clear feedback after 4 seconds
  useEffect(() => {
    if (feedback) {
      const timer = setTimeout(() => setFeedback(null), 4000);
      return () => clearTimeout(timer);
    }
  }, [feedback]);

  // Fetch all menu items on mount
  useEffect(() => {
    fetchMenuItems();
  }, []);

  // Fetch existing assignments when date changes
  useEffect(() => {
    if (selectedDate) {
      fetchExistingAssignments(selectedDate);
    } else {
      setExistingAssignments(new Set());
      setSelectedBreakfastIds(new Set());
      setSelectedLunchIds(new Set());
    }
  }, [selectedDate]);

  const fetchMenuItems = async () => {
    try {
      const res = await fetch('/api/menu', {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) {
        const data = await res.json();
        setAllMenuItems(data);
      }
    } catch (err) {
      console.error('Failed to fetch menu items:', err);
    } finally {
      setItemsLoading(false);
    }
  };

  const fetchExistingAssignments = async (date: string) => {
    try {
      const res = await fetch(`/api/daily-menu/${date}`, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) {
        const data = await res.json();
        const assignedIds = new Set(data.items.map((item: any) => item.menu_item_id));
        setExistingAssignments(assignedIds);
        
        // Pre-select existing assignments
        const breakfastIds = new Set<number>();
        const lunchIds = new Set<number>();
        
        data.items.forEach((item: any) => {
          if (item.category === 'breakfast') {
            breakfastIds.add(item.menu_item_id);
          } else if (item.category === 'lunch') {
            lunchIds.add(item.menu_item_id);
          }
        });
        
        setSelectedBreakfastIds(breakfastIds);
        setSelectedLunchIds(lunchIds);
      }
    } catch (err) {
      console.error('Failed to fetch existing assignments:', err);
    }
  };

  const handleDateChange = (e: ChangeEvent<HTMLInputElement>) => {
    const date = e.target.value;
    
    // Validate that selected date is a Saturday
    if (date) {
      const dateObj = new Date(date + 'T00:00:00');
      if (dateObj.getDay() !== 6) {
        setFeedback({
          type: 'error',
          message: 'Please select a Saturday date'
        });
        return;
      }
    }
    
    setSelectedDate(date);
  };

  const toggleBreakfastItem = (itemId: number) => {
    setSelectedBreakfastIds(prev => {
      const newSet = new Set(prev);
      if (newSet.has(itemId)) {
        newSet.delete(itemId);
      } else {
        newSet.add(itemId);
      }
      return newSet;
    });
  };

  const toggleLunchItem = (itemId: number) => {
    setSelectedLunchIds(prev => {
      const newSet = new Set(prev);
      if (newSet.has(itemId)) {
        newSet.delete(itemId);
      } else {
        newSet.add(itemId);
      }
      return newSet;
    });
  };

  const handleAssign = async () => {
    if (!selectedDate) {
      setFeedback({
        type: 'error',
        message: 'Please select a Saturday date'
      });
      return;
    }

    const allSelectedIds = [
      ...Array.from(selectedBreakfastIds),
      ...Array.from(selectedLunchIds)
    ];

    if (allSelectedIds.length === 0) {
      setFeedback({
        type: 'error',
        message: 'Please select at least one menu item'
      });
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/daily-menu', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({
          date: selectedDate,
          menuItemIds: allSelectedIds
        })
      });

      const data = await res.json();

      if (res.ok) {
        setFeedback({
          type: 'success',
          message: `Successfully assigned ${data.assigned} items to ${selectedDate}`
        });
        // Refresh existing assignments
        await fetchExistingAssignments(selectedDate);
      } else {
        setFeedback({
          type: 'error',
          message: data.errors?.join(', ') || 'Failed to assign menu items'
        });
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        message: 'Network error. Please try again.'
      });
    } finally {
      setLoading(false);
    }
  };

  // Separate items by category
  const breakfastItems = allMenuItems.filter(item => item.category === 'breakfast');
  const lunchItems = allMenuItems.filter(item => item.category === 'lunch');

  // Get next Saturday as default suggestion
  const getNextSaturday = () => {
    const today = new Date();
    const daysUntilSaturday = (6 - today.getDay() + 7) % 7 || 7;
    const nextSaturday = new Date(today);
    nextSaturday.setDate(today.getDate() + daysUntilSaturday);
    return nextSaturday.toISOString().split('T')[0];
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 bg-orange-500/10 rounded-xl flex items-center justify-center">
            <Calendar className="h-5 w-5 text-orange-500" />
          </div>
          <div>
            <h2 className="text-lg font-black text-slate-900">Saturday Menu Assignment</h2>
            <p className="text-xs text-slate-500 font-medium">Assign breakfast and lunch items to Saturday dates</p>
          </div>
        </div>

        {/* Date Picker */}
        <div className="space-y-2">
          <label htmlFor="saturday-date-picker" className="text-xs font-bold text-slate-700 uppercase tracking-widest">
            Select Saturday Date
          </label>
          <div className="flex gap-2">
            <input
              id="saturday-date-picker"
              type="date"
              value={selectedDate}
              onChange={handleDateChange}
              className="flex-1 px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:border-orange-500 outline-none transition-all text-slate-900 text-sm font-medium"
            />
            <button
              onClick={() => setSelectedDate(getNextSaturday())}
              className="px-4 py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-all"
            >
              Next Saturday
            </button>
          </div>
          {selectedDate && (
            <p className="text-xs text-slate-500 font-medium">
              Selected: {new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-US', { 
                weekday: 'long', 
                month: 'long', 
                day: 'numeric', 
                year: 'numeric' 
              })}
            </p>
          )}
        </div>
      </div>

      {/* Menu Items Grid */}
      {selectedDate && (
        <div className="grid md:grid-cols-2 gap-6">
          {/* Breakfast Column */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 bg-orange-50/50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Coffee className="h-4 w-4 text-orange-500" />
                <h3 className="text-sm font-black text-slate-900">Breakfast Items</h3>
              </div>
              <span className="text-xs text-slate-500 font-bold">
                {selectedBreakfastIds.size} selected
              </span>
            </div>
            
            <div className="p-4 space-y-2 max-h-[500px] overflow-y-auto">
              {itemsLoading ? (
                <div className="py-8 text-center">
                  <Loader2 className="h-6 w-6 text-slate-300 animate-spin mx-auto" />
                </div>
              ) : breakfastItems.length === 0 ? (
                <div className="py-8 text-center">
                  <p className="text-sm text-slate-400 font-medium">No breakfast items available</p>
                </div>
              ) : (
                breakfastItems.map(item => (
                  <label
                    key={item.id}
                    className={cn(
                      "flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all",
                      selectedBreakfastIds.has(item.id)
                        ? "border-orange-500 bg-orange-50"
                        : "border-slate-100 hover:border-slate-200 bg-white"
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={selectedBreakfastIds.has(item.id)}
                      onChange={() => toggleBreakfastItem(item.id)}
                      className="w-5 h-5 rounded border-slate-300 text-orange-500 focus:ring-orange-500"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-slate-900 truncate">{item.name}</p>
                        {existingAssignments.has(item.id) && (
                          <CheckCircle2 className="h-3.5 w-3.5 text-green-500 flex-shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-slate-500 font-medium">₹{item.price.toFixed(2)}</p>
                    </div>
                    {!item.is_available && (
                      <span className="text-[9px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 font-bold uppercase">
                        Unavailable
                      </span>
                    )}
                  </label>
                ))
              )}
            </div>
          </div>

          {/* Lunch Column */}
          <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 bg-blue-50/50 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Utensils className="h-4 w-4 text-blue-500" />
                <h3 className="text-sm font-black text-slate-900">Lunch Items</h3>
              </div>
              <span className="text-xs text-slate-500 font-bold">
                {selectedLunchIds.size} selected
              </span>
            </div>
            
            <div className="p-4 space-y-2 max-h-[500px] overflow-y-auto">
              {itemsLoading ? (
                <div className="py-8 text-center">
                  <Loader2 className="h-6 w-6 text-slate-300 animate-spin mx-auto" />
                </div>
              ) : lunchItems.length === 0 ? (
                <div className="py-8 text-center">
                  <p className="text-sm text-slate-400 font-medium">No lunch items available</p>
                </div>
              ) : (
                lunchItems.map(item => (
                  <label
                    key={item.id}
                    className={cn(
                      "flex items-center gap-3 p-3 rounded-xl border-2 cursor-pointer transition-all",
                      selectedLunchIds.has(item.id)
                        ? "border-blue-500 bg-blue-50"
                        : "border-slate-100 hover:border-slate-200 bg-white"
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={selectedLunchIds.has(item.id)}
                      onChange={() => toggleLunchItem(item.id)}
                      className="w-5 h-5 rounded border-slate-300 text-blue-500 focus:ring-blue-500"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-slate-900 truncate">{item.name}</p>
                        {existingAssignments.has(item.id) && (
                          <CheckCircle2 className="h-3.5 w-3.5 text-green-500 flex-shrink-0" />
                        )}
                      </div>
                      <p className="text-xs text-slate-500 font-medium">₹{item.price.toFixed(2)}</p>
                    </div>
                    {!item.is_available && (
                      <span className="text-[9px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 font-bold uppercase">
                        Unavailable
                      </span>
                    )}
                  </label>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Assign Button */}
      {selectedDate && (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-sm p-6">
          <button
            onClick={handleAssign}
            disabled={loading || (selectedBreakfastIds.size === 0 && selectedLunchIds.size === 0)}
            className="w-full bg-orange-500 hover:bg-orange-600 disabled:bg-slate-200 disabled:text-slate-400 text-white py-4 rounded-xl font-black text-sm transition-all flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <Loader2 className="h-5 w-5 animate-spin" />
                Assigning...
              </>
            ) : (
              <>
                <Calendar className="h-5 w-5" />
                Assign to Saturday
              </>
            )}
          </button>
          <p className="text-xs text-slate-500 font-medium text-center mt-3">
            {selectedBreakfastIds.size + selectedLunchIds.size} items selected
          </p>
        </div>
      )}

      {/* Feedback Toast */}
      <AnimatePresence>
        {feedback && (
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className={cn(
              "fixed bottom-24 left-1/2 -translate-x-1/2 z-[70] px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-3 text-sm font-bold max-w-md",
              feedback.type === 'success' 
                ? "bg-green-500 text-white" 
                : "bg-red-500 text-white"
            )}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="h-5 w-5 flex-shrink-0" />
            ) : (
              <AlertCircle className="h-5 w-5 flex-shrink-0" />
            )}
            <span>{feedback.message}</span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
