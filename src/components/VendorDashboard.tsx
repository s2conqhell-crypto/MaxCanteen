import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Order } from '../types';
import { CheckCircle2, Clock, Search, X, History, Package, Users, Receipt, IndianRupee, TrendingUp, ShoppingBag, Calendar } from 'lucide-react';
import { cn } from '../lib/utils';
import { motion, AnimatePresence } from 'motion/react';
import SaturdayMenuAssignment from './SaturdayMenuAssignment';
import OrderReceipt from './OrderReceipt';

interface VendorDashboardProps {
  initialTab?: 'active' | 'history' | 'saturday-menu';
}

export default function VendorDashboard({ initialTab = 'active' }: VendorDashboardProps) {
  const navigate = useNavigate();
  const [orders, setOrders] = useState<Order[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [activeSearch, setActiveSearch] = useState('');
  const [loading, setLoading] = useState(false);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [activeTab, setActiveTab] = useState<'active' | 'history' | 'saturday-menu'>(initialTab);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // BUG 1: Clear activeSearch when search input is emptied
  useEffect(() => {
    if (searchTerm === '') setActiveSearch('');
  }, [searchTerm]);

  // BUG 11: Auto-clear error toast after 4 seconds
  useEffect(() => {
    if (error) {
      const t = setTimeout(() => setError(null), 4000);
      return () => clearTimeout(t);
    }
  }, [error]);

  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  useEffect(() => {
    fetchOrders();
    const interval = setInterval(() => {
      fetchOrders();
      setLastUpdated(new Date());
    }, 10000); // Poll every 10s
    return () => clearInterval(interval);
  }, []);

  const fetchOrders = async () => {
    try {
      const res = await fetch('/api/orders/all', {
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
    } finally {
      setOrdersLoading(false);
    }
  };

  const handleComplete = async (id: number) => {
    if (!navigator.onLine) {
      alert('You are offline. Please reconnect to complete this order.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/orders/${id}/complete`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) {
        await fetchOrders();
      } else {
        setError('Failed to complete order');
      }
    } catch (err) {
      setError('Failed to complete order');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    let term = searchTerm.trim();
    // Handle #ORD- prefix if user types it
    if (term.toUpperCase().startsWith('#ORD-')) {
      term = term.substring(5);
    } else if (term.toUpperCase().startsWith('ORD-')) {
      term = term.substring(4);
    }
    setActiveSearch(term);
  };

  const filteredOrders = orders.filter(o => {
    const searchLower = activeSearch.toLowerCase();
    const orderIdStr = o.id.toString();
    const fullOrderId = `#ORD-${o.id}`.toLowerCase();
    
    return orderIdStr.includes(searchLower) || 
           fullOrderId.includes(searchLower) ||
           o.user_name?.toLowerCase().includes(searchLower);
  });

  const pendingOrders = filteredOrders.filter(o => o.status === 'paid');
  const completedOrders = filteredOrders.filter(o => o.status === 'completed');

  // BUG 2: All completed orders (not search-filtered) for the history tab
  const allCompletedOrders = orders.filter(o => o.status === 'completed');

  // BUG 3: Only today's completed orders for the "Recently Done" section
  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const recentlyDone = completedOrders.filter(o => new Date(o.created_at) >= todayStart).slice(0, 5);

  const handleTabChange = (tabId: 'active' | 'history' | 'saturday-menu') => {
    setActiveTab(tabId);
    const path = tabId === 'active' ? '/' : 
                 tabId === 'history' ? '/orders' : 
                 '/saturday-menu';
    navigate(path);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-20">
      {/* Search + auto-refresh indicator */}
      <div className="flex flex-col gap-2">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
          <input
            type="text"
            placeholder="Search Order ID or Customer..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && handleSearch()}
            className="w-full pl-12 pr-4 py-3.5 rounded-2xl bg-white border border-slate-200 focus:border-orange-500 outline-none transition-all text-slate-900 placeholder:text-slate-400 text-sm shadow-sm"
          />
        </div>
        <p className="text-[11px] text-slate-400 font-medium text-right">
          Auto-refreshes every 10s · Last updated: {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
        </p>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center justify-between border-b border-slate-200">
        <div className="flex gap-8">
          {[
            { id: 'active', label: 'Active Orders', icon: Clock },
            { id: 'history', label: 'Order History', icon: History },
            { id: 'saturday-menu', label: 'Saturday Menu', icon: Calendar }
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => handleTabChange(tab.id as any)}
              className={cn(
                "pb-4 px-2 text-sm font-bold transition-all relative flex items-center gap-2",
                activeTab === tab.id ? "text-orange-500" : "text-slate-400 hover:text-slate-600"
              )}
            >
              <tab.icon className="h-4 w-4" />
              {tab.label}
              {activeTab === tab.id && (
                <motion.div 
                  layoutId="activeTabVendor"
                  className="absolute bottom-0 left-0 right-0 h-[3px] bg-orange-500 rounded-t-full" 
                />
              )}
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence>
        {selectedOrder && (
          <OrderReceipt
            order={selectedOrder}
            role="vendor"
            onClose={() => setSelectedOrder(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence mode="wait">
        {activeTab === 'active' ? (
          <motion.div 
            key="active"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            className="space-y-6"
          >
            {/* Sales & Revenue Summary */}
            {(() => {
              const today = new Date();
              today.setHours(0, 0, 0, 0);
              const todayOrders = orders.filter(o => {
                const d = new Date(o.created_at);
                return d >= today && (o.status === 'completed' || o.status === 'paid');
              });
              const todayRevenue = todayOrders
                .filter(o => o.status === 'completed')
                .reduce((sum, o) => sum + o.total_amount, 0);
              const todayCompleted = orders.filter(o => {
                const d = new Date(o.created_at);
                return d >= today && o.status === 'completed';
              }).length;
              const todayPending = orders.filter(o => {
                const d = new Date(o.created_at);
                return d >= today && o.status === 'paid';
              }).length;
              const totalItems = orders
                .filter(o => {
                  const d = new Date(o.created_at);
                  return d >= today && o.status === 'completed';
                })
                .reduce((sum, o) => sum + (o.items?.reduce((s, i) => s + i.quantity, 0) ?? 0), 0);

              return (
                <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-slate-50 bg-slate-50/50 flex items-center gap-2">
                    <TrendingUp className="h-4 w-4 text-orange-500" />
                    <h3 className="text-sm font-black text-slate-900">Today's Summary</h3>
                    <span className="ml-auto text-[10px] text-slate-400 font-bold">
                      {new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-px bg-slate-100">
                    {[
                      {
                        label: 'Revenue',
                        value: `₹${todayRevenue.toFixed(0)}`,
                        sub: 'from completed orders',
                        icon: IndianRupee,
                        color: 'text-orange-500',
                        bg: 'bg-orange-50',
                      },
                      {
                        label: 'Orders Today',
                        value: todayOrders.length,
                        sub: `${todayCompleted} done · ${todayPending} pending`,
                        icon: ShoppingBag,
                        color: 'text-blue-500',
                        bg: 'bg-blue-50',
                      },
                      {
                        label: 'Completed',
                        value: todayCompleted,
                        sub: 'fulfilled today',
                        icon: CheckCircle2,
                        color: 'text-green-500',
                        bg: 'bg-green-50',
                      },
                      {
                        label: 'Items Served',
                        value: totalItems,
                        sub: 'across all orders',
                        icon: Package,
                        color: 'text-purple-500',
                        bg: 'bg-purple-50',
                      },
                    ].map((stat, i) => (
                      <div key={i} className="bg-white p-4 flex flex-col gap-2">
                        <div className={cn('w-8 h-8 rounded-xl flex items-center justify-center', stat.bg)}>
                          <stat.icon className={cn('h-4 w-4', stat.color)} />
                        </div>
                        <p className="text-[9px] text-slate-400 uppercase font-black tracking-widest leading-tight">{stat.label}</p>
                        <p className={cn('text-2xl font-black leading-none', stat.color)}>{stat.value}</p>
                        <p className="text-[10px] text-slate-400 font-medium">{stat.sub}</p>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* Pending orders — full width */}
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 bg-orange-500/10 rounded-xl flex items-center justify-center">
                  <Clock className="h-4 w-4 text-orange-500" />
                </div>
                <h2 className="text-base font-black text-slate-900">Pending ({pendingOrders.length})</h2>
              </div>
              
              <div className="space-y-3">
                {ordersLoading ? (
                  Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="bg-white rounded-2xl p-5 border border-slate-100 animate-pulse">
                      <div className="flex items-center gap-3 mb-3">
                        <div className="h-6 w-24 bg-slate-100 rounded-lg" />
                        <div className="h-5 w-14 bg-slate-50 rounded-full" />
                      </div>
                      <div className="h-4 w-32 bg-slate-50 rounded-lg mb-3" />
                      <div className="flex gap-2 mb-4">
                        <div className="h-5 w-16 bg-slate-50 rounded-xl" />
                        <div className="h-5 w-16 bg-slate-50 rounded-xl" />
                      </div>
                      <div className="flex gap-2">
                        <div className="h-11 flex-1 bg-slate-100 rounded-xl" />
                        <div className="h-11 flex-1 bg-slate-100 rounded-xl" />
                      </div>
                    </div>
                  ))
                ) : pendingOrders.length === 0 ? (
                  <div className="py-16 text-center bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200">
                    <Package className="h-10 w-10 text-slate-200 mx-auto mb-3" />
                    <p className="text-slate-400 font-medium text-sm">No pending orders right now.</p>
                  </div>
                ) : (
                  pendingOrders.map(order => (
                    <motion.div 
                      layout
                      key={order.id} 
                      className="bg-white rounded-2xl p-5 border border-slate-100 shadow-sm hover:border-orange-500/30 transition-all"
                    >
                      {/* Order header */}
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-3">
                          <span className="text-lg font-black text-slate-900">#ORD-{order.id}</span>
                          <span className="px-2.5 py-0.5 rounded-full bg-green-50 text-green-600 text-[10px] font-black uppercase tracking-widest border border-green-100">
                            Paid
                          </span>
                        </div>
                        <span className="text-[10px] text-slate-400 font-bold">
                          {new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>

                      {/* Customer */}
                      <div className="flex items-center gap-1.5 text-slate-500 font-bold text-sm mb-3">
                        <Users className="h-3.5 w-3.5" />
                        {order.user_name}
                      </div>

                      {/* Items */}
                      <div className="flex flex-wrap gap-1.5 mb-4">
                        {order.items?.map((item: any, i: number) => (
                          <div key={i} className="flex items-center gap-1.5 text-xs font-bold text-slate-600 bg-slate-50 px-2.5 py-1 rounded-lg border border-slate-100">
                            <span className="text-orange-500">{item.quantity}x</span>
                            <span>{item.name}</span>
                          </div>
                        ))}
                      </div>

                      {/* Actions */}
                      <div className="flex gap-2">
                        <button
                          onClick={() => setSelectedOrder(order)}
                          className="flex-1 bg-slate-100 text-slate-900 py-3 min-h-[44px] rounded-xl font-bold text-sm hover:bg-slate-200 transition-all flex items-center justify-center gap-1.5"
                        >
                          <Receipt className="h-4 w-4" />
                          Receipt
                        </button>
                        <button
                          onClick={() => handleComplete(order.id)}
                          disabled={loading}
                          className="flex-1 bg-slate-900 text-white py-3 min-h-[44px] rounded-xl font-black text-sm hover:bg-orange-500 transition-all flex items-center justify-center gap-1.5 disabled:opacity-50"
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          Complete
                        </button>
                      </div>
                    </motion.div>
                  ))
                )}
              </div>
            </div>

            {/* Recently done — compact list */}
            {recentlyDone.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 bg-green-500/10 rounded-xl flex items-center justify-center">
                    <CheckCircle2 className="h-4 w-4 text-green-500" />
                  </div>
                  <h2 className="text-base font-black text-slate-900">Recently Done</h2>
                </div>
                <div className="space-y-2">
                  {recentlyDone.map(order => (
                    <motion.div 
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      key={order.id} 
                      onClick={() => setSelectedOrder(order)}
                      className="bg-white rounded-xl p-4 border border-slate-100 shadow-sm cursor-pointer hover:border-slate-200 transition-all flex items-center justify-between gap-3"
                    >
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-black text-slate-900 text-sm">#ORD-{order.id}</span>
                          <span className="text-[10px] text-slate-400 font-bold">{order.user_name}</span>
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {order.items?.slice(0, 3).map((item: any, i: number) => (
                            <span key={i} className="text-[9px] bg-slate-50 px-1.5 py-0.5 rounded text-slate-400 font-bold border border-slate-100">
                              {item.quantity}x {item.name}
                            </span>
                          ))}
                          {(order.items?.length ?? 0) > 3 && (
                            <span className="text-[9px] text-slate-400 font-bold">+{(order.items?.length ?? 0) - 3} more</span>
                          )}
                        </div>
                      </div>
                      <span className="text-[10px] text-slate-400 font-bold flex-shrink-0">
                        {new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        ) : activeTab === 'history' ? (
          <motion.div 
            key="history"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -20 }}
            className="bg-white rounded-[2rem] border border-slate-100 shadow-lg overflow-hidden"
          >
            <div className="px-8 py-6 border-b border-slate-50 bg-slate-50/50 flex justify-between items-center">
              <h2 className="text-lg font-black text-slate-900">Order History</h2>
              <div className="px-3 py-1 rounded-full bg-slate-900 text-white text-[9px] font-black uppercase tracking-widest">
                {allCompletedOrders.length} Total
              </div>
            </div>
            {allCompletedOrders.length === 0 ? (
              <div className="py-20 text-center">
                <History className="h-12 w-12 text-slate-200 mx-auto mb-3" />
                <p className="text-slate-400 font-medium text-sm">No completed orders yet.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-50">
                {allCompletedOrders.map(order => (
                  <div 
                    key={order.id} 
                    onClick={() => setSelectedOrder(order)}
                    className="p-6 hover:bg-slate-50/50 transition-colors cursor-pointer"
                  >
                    <div className="flex justify-between items-start mb-3">
                      <p className="font-black text-orange-500">#ORD-{order.id}</p>
                      <p className="text-[10px] text-slate-400 font-bold">
                        {new Date(order.created_at).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                      </p>
                    </div>
                    <p className="text-sm font-bold text-slate-900 mb-3">{order.user_name}</p>
                    <div className="flex flex-wrap gap-1.5 mb-3">
                      {order.items?.map((item: any, i: number) => (
                        <span key={i} className="text-[9px] bg-slate-50 px-2 py-1 rounded-lg text-slate-500 font-bold border border-slate-100">
                          {item.quantity}x {item.name}
                        </span>
                      ))}
                    </div>
                    <p className="font-black text-slate-900">₹{order.total_amount}</p>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        ) : (
          <motion.div 
            key="saturday-menu"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
          >
            <SaturdayMenuAssignment />
          </motion.div>
        )}
      </AnimatePresence>

      {/* BUG 11: Error toast */}
      <AnimatePresence>
        {error && (
          <motion.div
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className="fixed bottom-24 left-1/2 -translate-x-1/2 z-[70] bg-slate-900 text-white px-6 py-3 rounded-2xl shadow-2xl flex items-center gap-3 text-sm font-bold"
          >
            <span>{error}</span>
            <button onClick={() => setError(null)} aria-label="Dismiss error" className="text-slate-400 hover:text-white ml-2 min-w-[44px] min-h-[44px] flex items-center justify-center">
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
