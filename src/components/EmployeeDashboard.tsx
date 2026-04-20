import { useState, useEffect, useMemo, useCallback } from 'react';
import { MenuItem, Order } from '../types';
import { ShoppingCart, Plus, Minus, History, ShoppingBag, Search, Image as ImageIcon, X, Receipt, ArrowRight } from 'lucide-react';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import OrderReceipt from './OrderReceipt';
import MealPeriodIndicator from './MealPeriodIndicator';
import { 
  getSaturdayMealPeriod, 
  getMealPeriodLabel, 
  getNextMealPeriod,
  isSaturday 
} from '../lib/saturdayUtils';

export default function EmployeeDashboard() {
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [cart, setCart] = useState<{ [key: number]: number }>({});
  const [orders, setOrders] = useState<Order[]>([]);
  const [activeTab, setActiveTab] = useState<'menu' | 'orders'>('menu');
  const [loading, setLoading] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [isLoadingMenu, setIsLoadingMenu] = useState(true);
  const [isCartOpen, setIsCartOpen] = useState(false);

  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  // Meal period state for Saturday schedule (Requirements 5.1, 5.2, 5.3, 5.4)
  const [currentPeriod, setCurrentPeriod] = useState<'breakfast' | 'lunch' | 'closed'>('closed');
  const [periodLabel, setPeriodLabel] = useState('');
  const [nextPeriod, setNextPeriod] = useState<string | undefined>(undefined);
  const [previousPeriod, setPreviousPeriod] = useState<'breakfast' | 'lunch' | 'closed'>('closed');

  useEffect(() => {
    fetchMenu();
    fetchOrders();

    // Auto-refresh orders every 10 seconds, menu every 60 seconds
    const ordersInterval = setInterval(() => {
      fetchOrders();
      setLastUpdated(new Date());
    }, 10000);
    const menuInterval = setInterval(() => {
      fetchMenu();
      setLastUpdated(new Date());
    }, 60000);
    return () => {
      clearInterval(ordersInterval);
      clearInterval(menuInterval);
    };
  }, []);

  // Meal period transition detection for Saturday schedule (Requirements 6.5, 10.1, 10.2, 10.3, 10.5)
  useEffect(() => {
    const updateMealPeriod = () => {
      const now = new Date();
      
      // Only update on Saturdays
      if (!isSaturday(now)) {
        return;
      }

      const period = getSaturdayMealPeriod(now);
      const label = getMealPeriodLabel(period);
      
      // Detect meal period transition - clear cart when ANY transition occurs (Requirements 10.1, 10.2, 10.3)
      // This handles: breakfast → closed, closed → lunch, lunch → closed
      if (previousPeriod !== period) {
        // Only clear cart if we have items and this isn't the initial load
        const hasCartItems = Object.keys(cart).length > 0;
        
        // Don't trigger on initial load (when previousPeriod is still the initial 'closed' state)
        // Only trigger when we have a real transition between different periods
        if (hasCartItems && previousPeriod !== 'closed') {
          // Period has changed - clear the cart (Requirement 10.5)
          setCart({});
          setIsCartOpen(false);
          
          // Show notification to user (using alert for now to match tests)
          const transitionMessage = `Meal period changed from ${previousPeriod} to ${period}. Your cart has been cleared.`;
          alert(transitionMessage);
        }
      }

      setCurrentPeriod(period);
      setPeriodLabel(label);
      
      // Update previous period after processing transition
      setPreviousPeriod(period);

      // If closed, get next meal period info
      if (period === 'closed') {
        const next = getNextMealPeriod(now);
        setNextPeriod(next.message);
      } else {
        setNextPeriod(undefined);
      }
    };

    // Update immediately
    updateMealPeriod();

    // Update every 60 seconds on Saturdays (Requirement 10.4)
    const interval = setInterval(updateMealPeriod, 60000);

    return () => clearInterval(interval);
  }, [previousPeriod, cart]);

  const fetchMenu = async () => {
    setIsLoadingMenu(true);
    try {
      const res = await fetch('/api/menu/today');
      const data = await res.json();
      setMenu(data);
    } finally {
      setIsLoadingMenu(false);
    }
  };

  const fetchOrders = async () => {
    try {
      const res = await fetch('/api/orders/my', {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      if (!res.ok) return;
      const data = await res.json();
      setOrders(data);
      // If a receipt is open, update it with fresh data
      setSelectedOrder(prev => {
        if (!prev) return null;
        const updated = data.find((o: Order) => o.id === prev.id);
        return updated ?? prev;
      });
    } catch (err) {
      console.error('Failed to fetch orders:', err);
    }
  };

  const filteredMenu = useMemo(() => {
    return menu.filter(item => {
      const matchesSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
                           item.description.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesCategory = selectedCategory === 'all' || item.category === selectedCategory;
      return matchesSearch && matchesCategory;
    });
  }, [menu, searchQuery, selectedCategory]);

  const categories = ['all', ...new Set(menu.map(item => item.category))];

  const handleTabChange = (tab: 'menu' | 'orders') => {
    setActiveTab(tab);
    if (tab === 'orders') {
      fetchOrders(); // Refresh immediately when switching to orders tab
    }
  };

  const addToCart = (id: number) => {
    setCart(prev => ({ ...prev, [id]: (prev[id] || 0) + 1 }));
  };

  const removeFromCart = (id: number) => {
    setCart(prev => {
      const next = { ...prev };
      if (next[id] > 1) next[id]--;
      else delete next[id];
      return next;
    });
  };

  // BUG 6: Memoize cartTotal so it only recalculates when cart or menu changes
  const cartTotal = useMemo(() =>
    Object.entries(cart).reduce((total, [id, qty]) => {
      const item = menu.find(m => m.id === Number(id));
      return total + (item?.price || 0) * Number(qty);
    }, 0),
  [cart, menu]);

  const handleCheckout = async () => {
    if (!navigator.onLine) {
      alert('You are offline. Please reconnect to place an order.');
      return;
    }

    // Validate cart for Saturday schedule before proceeding
    const validation = validateCartForSaturday();
    if (!validation.isValid) {
      alert(validation.errorMessage);
      return;
    }

    setLoading(true);
    try {
      const items = Object.entries(cart).map(([id, qty]) => {
        const item = menu.find(m => m.id === Number(id));
        if (!item) return; // skip items no longer in menu
        return { id: item.id, quantity: qty, price: item.price };
      }).filter(Boolean);

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ items, totalAmount: cartTotal }),
      });
      
      const data = await res.json();
      if (res.ok) {
        setCart({});
        setIsCartOpen(false);
        await fetchOrders();
        setActiveTab('orders');
      } else {
        alert(data.error || 'Failed to place order');
      }
    } catch (err: any) {
      alert(err.message || 'Failed to place order');
    } finally {
      setLoading(false);
    }
  };

  // Check if checkout should be disabled (Requirements 6.4, 6.5)
  const isCheckoutDisabled = useMemo(() => {
    if (loading) return true;
    
    // For Saturday validation, use the current period state instead of recalculating
    if (isSaturday(new Date())) {
      // Check if canteen is closed
      if (currentPeriod === 'closed') {
        return true; // Disabled when closed
      }
      
      // Check if cart is empty
      const cartItems = Object.keys(cart);
      if (cartItems.length === 0) {
        return false; // Not disabled for empty cart
      }
      
      // Validate all cart items match current meal period category
      for (const itemId of cartItems) {
        const item = menu.find(m => m.id === Number(itemId));
        if (item && item.category !== currentPeriod) {
          return true; // Disabled if any item doesn't match period
        }
      }
    }
    
    return false; // Not disabled if all validations pass
  }, [loading, cart, menu, currentPeriod]);

  // Pre-checkout cart validation for Saturday schedule (Requirements 6.4, 6.5)
  const validateCartForSaturday = useCallback(() => {
    // Only apply Saturday validation on Saturdays
    if (!isSaturday(new Date())) {
      return { isValid: true, errorMessage: '' };
    }
    
    // Use the current period state instead of recalculating
    const period = currentPeriod;
    
    // Check if canteen is closed
    if (period === 'closed') {
      return {
        isValid: false,
        errorMessage: 'Canteen is closed. Orders can only be placed during meal periods.'
      };
    }
    
    // Check if cart is empty
    const cartItems = Object.keys(cart);
    if (cartItems.length === 0) {
      return { isValid: true, errorMessage: '' };
    }
    
    // Validate all cart items match current meal period category
    for (const itemId of cartItems) {
      const item = menu.find(m => m.id === Number(itemId));
      if (item && item.category !== period) {
        const periodLabel = period === 'breakfast' ? 'breakfast' : 'lunch';
        return {
          isValid: false,
          errorMessage: `Your cart contains items from the wrong meal period. Only ${periodLabel} items can be ordered during ${periodLabel} time.`
        };
      }
    }
    
    return { isValid: true, errorMessage: '' };
  }, [cart, menu, currentPeriod]);

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-20">
      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
        <input
          type="text"
          placeholder="Search for your favorite meal..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="w-full pl-12 pr-4 py-3.5 rounded-2xl bg-white border border-slate-200 focus:border-primary outline-none transition-all text-slate-900 placeholder:text-slate-400 text-sm shadow-sm"
        />
      </div>

      {/* Auto-refresh indicator */}
      <p className="text-[11px] text-slate-400 font-medium text-right -mt-2">
        Auto-refreshes · Last updated: {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
      </p>

      {/* Navigation Tabs */}
      <div className="flex items-center justify-between border-b border-slate-200">
        <div className="flex gap-8">
          {[
            { id: 'menu', label: 'Daily Menu', icon: ShoppingBag },
            { id: 'orders', label: 'My Orders', icon: History }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => handleTabChange(tab.id as any)}
              className={cn(
                "pb-4 px-2 text-sm font-bold transition-all relative flex items-center gap-2",
                activeTab === tab.id ? "text-primary" : "text-slate-400 hover:text-slate-600"
              )}
            >
              <tab.icon className="h-4 w-4" />
              {tab.label}
              {activeTab === tab.id && (
                <motion.div 
                  layoutId="activeTab"
                  className="absolute bottom-0 left-0 right-0 h-[3px] bg-primary rounded-t-full" 
                />
              )}
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {activeTab === 'menu' ? (
          <motion.div 
            key="menu"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            className="space-y-8"
          >
            {/* Menu Section */}
            <div className="space-y-8">
              {/* Meal Period Indicator - Only shown on Saturdays (Requirements 5.1, 5.2, 5.3, 5.4) */}
              {isSaturday(new Date()) && (
                <MealPeriodIndicator
                  currentPeriod={currentPeriod}
                  periodLabel={periodLabel}
                  nextPeriod={nextPeriod}
                />
              )}

              {/* Category Filter */}
              <div className="flex items-center gap-3 overflow-x-auto pb-2 no-scrollbar">
                {categories.map(cat => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={cn(
                      "px-5 py-2 rounded-xl text-xs font-bold capitalize transition-all whitespace-nowrap border",
                      selectedCategory === cat 
                        ? "bg-slate-900 text-white border-slate-900 shadow-md" 
                        : "bg-white text-slate-500 border-slate-200 hover:border-slate-300"
                    )}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* Menu Grid */}
              <div className="grid grid-cols-1 gap-4 sm:gap-6">
                {isLoadingMenu ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="bg-white rounded-2xl border border-slate-100 shadow-sm flex flex-row overflow-hidden animate-pulse">
                      <div className="w-28 flex-shrink-0 bg-slate-100 min-h-[100px]" />
                      <div className="flex-1 p-4 space-y-3">
                        <div className="flex justify-between">
                          <div className="h-5 bg-slate-100 rounded-lg w-1/2" />
                          <div className="h-5 bg-slate-100 rounded-lg w-12" />
                        </div>
                        <div className="h-3 bg-slate-50 rounded-lg w-full" />
                        <div className="h-3 bg-slate-50 rounded-lg w-3/4" />
                        <div className="pt-2 border-t border-slate-50 flex justify-between items-center">
                          <div className="h-3 bg-slate-50 rounded-lg w-20" />
                          <div className="h-8 bg-slate-100 rounded-xl w-16" />
                        </div>
                      </div>
                    </div>
                  ))
                ) : filteredMenu.length === 0 ? (
                  <div className="col-span-full py-20 text-center bg-slate-50 rounded-[2rem] border-2 border-dashed border-slate-200">
                    {searchQuery || selectedCategory !== 'all' ? (
                      <p className="text-slate-400 font-medium">No items found matching your criteria.</p>
                    ) : (() => {
                      // Saturday closed-window message
                      const now = new Date();
                      const isSat = now.getDay() === 6;
                      const t = now.getHours() * 60 + now.getMinutes();
                      if (isSat && (t < 9 * 60 || (t > 11 * 60 + 30 && t < 12 * 60) || t > 15 * 60)) {
                        const nextOpen =
                          t < 9 * 60 ? 'Breakfast opens at 9:00 AM' :
                          t <= 11 * 60 + 30 ? '' :
                          t < 12 * 60 ? 'Lunch opens at 12:00 PM' :
                          'Canteen is closed for today';
                        return (
                          <>
                            <p className="text-2xl mb-2">🕐</p>
                            <p className="text-slate-700 font-bold text-base">Canteen is currently closed</p>
                            {nextOpen && <p className="text-slate-400 font-medium text-sm mt-1">{nextOpen}</p>}
                            <p className="text-slate-300 text-xs mt-3">Saturday hours: Breakfast 9–11:30 AM · Lunch 12–3 PM</p>
                          </>
                        );
                      }
                      return <p className="text-slate-400 font-medium">No menu items available right now.</p>;
                    })()}
                  </div>
                ) : (
                  filteredMenu.map(item => (
                    <motion.div 
                      layout
                      key={item.id} 
                      className="group bg-white rounded-2xl border border-slate-100 shadow-sm active:shadow-md transition-all duration-200 flex flex-row overflow-hidden"
                    >
                      {/* Image — left side, fixed width */}
                      <div className="relative w-28 flex-shrink-0 overflow-hidden">
                        {item.image_url ? (
                          <img 
                            src={item.image_url} 
                            alt={item.name} 
                            className="w-full h-full object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <div className="w-full h-full bg-slate-50 flex items-center justify-center text-slate-300 min-h-[100px]">
                            <ImageIcon className="h-8 w-8" />
                          </div>
                        )}
                        <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-white/90 backdrop-blur-md text-[9px] font-black uppercase tracking-widest text-slate-700 shadow-sm border border-slate-100">
                          {item.category}
                        </span>
                      </div>

                      {/* Content — right side */}
                      <div className="flex-1 p-4 flex flex-col justify-between min-w-0">
                        <div>
                          <div className="flex items-start justify-between gap-2 mb-1">
                            <h3 className="text-base font-bold text-slate-900 leading-tight">{item.name}</h3>
                            <span className="text-base font-black text-primary flex-shrink-0">₹{item.price}</span>
                          </div>
                          {item.description && (
                            <p className="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                              {item.description}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-50">
                          <span className={cn(
                            "text-[10px] font-bold",
                            item.stock <= 5 ? "text-red-500" : item.stock <= 10 ? "text-orange-500" : "text-slate-400"
                          )}>
                            {item.stock <= 0 ? 'Out of stock' : item.stock <= 5 ? `Only ${item.stock} left` : `${item.stock} available`}
                          </span>
                          <div className="flex items-center gap-2">
                            {Number(cart[item.id]) > 0 && (
                              <div className="flex items-center gap-2 bg-slate-100 p-0.5 rounded-xl">
                                <button 
                                  onClick={() => removeFromCart(item.id)} 
                                  className="w-10 h-10 min-w-[44px] min-h-[44px] rounded-lg bg-white flex items-center justify-center text-slate-600 hover:text-red-500 transition-colors shadow-sm"
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </button>
                                <span className="font-bold text-sm min-w-[16px] text-center text-slate-900">
                                  {cart[item.id]}
                                </span>
                                <button 
                                  onClick={() => addToCart(item.id)} 
                                  disabled={item.stock <= (Number(cart[item.id]) || 0)}
                                  className="w-10 h-10 min-w-[44px] min-h-[44px] rounded-lg bg-white flex items-center justify-center text-slate-600 hover:text-primary transition-colors shadow-sm disabled:opacity-50"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                            {!cart[item.id] && (
                              <button 
                                onClick={() => addToCart(item.id)} 
                                disabled={item.stock <= 0}
                                className="px-4 py-2 min-h-[48px] rounded-xl bg-slate-900 text-white text-xs font-bold hover:bg-primary transition-all disabled:opacity-50 flex items-center gap-1.5"
                              >
                                <Plus className="h-3.5 w-3.5" />
                                Add
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </motion.div>
                  ))
                )}
              </div>
            </div>

            {/* Floating Cart Button */}
            {Object.keys(cart).length > 0 && (
              <motion.button
                initial={{ scale: 0, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                onClick={() => setIsCartOpen(true)}
                className="fixed bottom-[calc(4rem+env(safe-area-inset-bottom,0px))] right-6 z-40 bg-primary text-white p-4 rounded-full shadow-2xl flex items-center gap-3 pr-6"
              >
                <div className="relative">
                  <ShoppingCart className="h-6 w-6" />
                  <span className="absolute -top-2 -right-2 bg-red-500 text-white text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center border-2 border-primary">
                    {Object.values(cart).reduce((a: number, b: number) => a + b, 0)}
                  </span>
                </div>
                <span className="font-black text-sm">View Cart • ₹{cartTotal}</span>
              </motion.button>
            )}

            {/* Cart Bottom Sheet */}
            <AnimatePresence>
              {isCartOpen && (
                <div className="fixed inset-0 z-[60] flex items-end justify-center">
                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setIsCartOpen(false)}
                    className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
                  />
                  <motion.div 
                    initial={{ y: "100%" }}
                    animate={{ y: 0 }}
                    exit={{ y: "100%" }}
                    transition={{ type: "spring", damping: 25, stiffness: 200 }}
                    className="relative bg-white rounded-t-[2.5rem] w-full max-w-lg shadow-2xl flex flex-col sm:mb-0"
                    style={{
                      maxHeight: 'calc(100dvh - 80px - env(safe-area-inset-top, 0px))',
                      marginBottom: 'calc(64px + env(safe-area-inset-bottom, 0px))',
                    }}
                  >
                    <div className="w-12 h-1.5 bg-slate-200 rounded-full mx-auto mt-4 mb-0 flex-shrink-0" />
                    
                    <div className="flex items-center justify-between px-8 pt-6 pb-4 flex-shrink-0">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-primary/10 rounded-xl flex items-center justify-center">
                          <ShoppingCart className="h-5 w-5 text-primary" />
                        </div>
                        <h2 className="text-xl font-bold text-slate-900">My Order</h2>
                      </div>
                      <button onClick={() => setIsCartOpen(false)} aria-label="Close cart" className="p-2 bg-slate-100 rounded-full min-w-[44px] min-h-[44px] flex items-center justify-center">
                        <X className="h-5 w-5 text-slate-400" />
                      </button>
                    </div>

                    {/* Scrollable cart items */}
                    <div className="flex-1 overflow-y-auto overscroll-contain px-8 space-y-6 pb-4">
                      {Object.entries(cart).map(([id, qty]) => {
                        const item = menu.find(m => m.id === Number(id));
                        if (!item) return null;
                        return (
                          <div key={id} className="flex justify-between items-center">
                            <div className="flex gap-4">
                              <div className="w-12 h-12 bg-slate-50 rounded-xl overflow-hidden flex items-center justify-center">
                                {item.image_url ? (
                                  <img src={item.image_url} alt={item.name} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                                ) : (
                                  <div className="text-xl">
                                    {item.category === 'breakfast' ? '🥐' : item.category === 'lunch' ? '🍱' : '🍪'}
                                  </div>
                                )}
                              </div>
                              <div>
                                <p className="font-bold text-slate-900 leading-tight">{item.name}</p>
                                <div className="flex items-center gap-3 mt-1">
                                  <button onClick={() => removeFromCart(item.id)} className="text-slate-400 hover:text-red-500"><Minus className="h-3 w-3" /></button>
                                  <span className="text-xs font-bold text-slate-600">{qty}</span>
                                  <button onClick={() => addToCart(item.id)} className="text-slate-400 hover:text-primary"><Plus className="h-3 w-3" /></button>
                                </div>
                              </div>
                            </div>
                            <p className="font-black text-slate-900">₹{Number(qty) * item.price}</p>
                          </div>
                        );
                      })}
                    </div>
                    
                    {/* Sticky total + action — always visible */}
                    <div className="px-8 pt-4 pb-6 border-t border-slate-100 bg-white flex-shrink-0">
                      <div className="flex justify-between items-center mb-4">
                        <p className="text-sm font-bold text-slate-400">Total Payable</p>
                        <p className="text-2xl font-black text-slate-900">₹{cartTotal}</p>
                      </div>
                      
                      {/* Validation error message */}
                      {(() => {
                        const validation = validateCartForSaturday();
                        if (!validation.isValid) {
                          return (
                            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl">
                              <p className="text-xs font-medium text-red-600">{validation.errorMessage}</p>
                            </div>
                          );
                        }
                        return null;
                      })()}
                      
                      <button
                        onClick={handleCheckout}
                        disabled={isCheckoutDisabled}
                        className="w-full bg-primary text-white font-black py-4 min-h-[52px] rounded-2xl shadow-xl shadow-primary/20 flex items-center justify-center gap-3 transition-all disabled:opacity-50"
                      >
                        {loading ? 'Processing...' : 'Place Order'}
                        <ArrowRight className="h-5 w-5" />
                      </button>
                    </div>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>
          </motion.div>
        ) : (
          <motion.div 
            key="orders"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8"
          >
            {orders.length === 0 ? (
              <div className="col-span-full py-32 text-center bg-slate-50 rounded-[3rem] border-2 border-dashed border-slate-200">
                <div className="w-20 h-20 bg-white rounded-full flex items-center justify-center mx-auto mb-6 shadow-sm">
                  <History className="h-10 w-10 text-slate-200" />
                </div>
                <h3 className="text-xl font-bold text-slate-900 mb-2">No orders yet</h3>
                <p className="text-slate-400">Your order history will appear here once you place an order.</p>
                <button 
                  onClick={() => setActiveTab('menu')}
                  className="mt-8 px-8 py-3 rounded-xl bg-slate-900 text-white font-bold hover:bg-primary transition-all"
                >
                  Browse Menu
                </button>
              </div>
            ) : (
              orders.map(order => (
                <motion.div 
                  whileHover={{ y: -5 }}
                  key={order.id} 
                  className="bg-white rounded-[2.5rem] p-8 border border-slate-100 shadow-sm hover:shadow-xl transition-all group"
                >
                  <div className="flex justify-between items-start mb-8">
                    <div className="w-12 h-12 bg-slate-50 rounded-2xl flex items-center justify-center">
                      <ShoppingBag className="h-6 w-6 text-slate-400" />
                    </div>
                    <span className={cn(
                      "px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest",
                      order.status === 'paid' ? 'bg-blue-50 text-blue-600 border border-blue-100' :
                      order.status === 'completed' ? 'bg-green-50 text-green-600 border border-green-100' :
                      'bg-slate-50 text-slate-500 border border-slate-100'
                    )}>
                      {order.status}
                    </span>
                  </div>

                  <div className="mb-8">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Order ID</p>
                    <h4 className="text-xl font-black text-slate-900">#ORD-{order.id}</h4>
                    <p className="text-xs text-slate-400 mt-1 font-medium">
                      {new Date(order.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })} at {new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                  
                  <div className="flex justify-between items-center pt-6 border-t border-slate-50">
                    <div>
                      <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Amount Paid</p>
                      <p className="text-2xl font-black text-slate-900">₹{order.total_amount}</p>
                    </div>
                    <button 
                      onClick={() => setSelectedOrder(order)}
                      className="px-6 py-3 rounded-2xl bg-slate-900 text-white font-bold hover:bg-primary transition-all shadow-lg flex items-center gap-2"
                    >
                      <Receipt className="h-5 w-5" />
                      Receipt
                    </button>
                  </div>
                </motion.div>
              ))
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Receipt Modal */}
      <AnimatePresence>
        {selectedOrder && (
          <OrderReceipt
            order={selectedOrder}
            role="employee"
            onClose={() => setSelectedOrder(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
