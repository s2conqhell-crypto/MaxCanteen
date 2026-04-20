import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { MenuItem, Order } from '../types';
import TimePeriodFilter from './TimePeriodFilter';
import { getDateRange, filterOrdersByDateRange, getDailyRevenueData, getTimePeriodLabel, getOrderStatusData } from '../lib/dateUtils';
import { Plus, Edit2, Trash2, Package, TrendingUp, Download, FileText, AlertCircle, Search, Coffee, Utensils, Pizza, IndianRupee, ShoppingCart, BarChart3, Settings, X, Upload, Image as ImageIcon, Receipt, Users, Calendar, CreditCard } from 'lucide-react';
import { cn } from '../lib/utils';
import * as ExcelJS from 'exceljs';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts';
import OrderReceipt from './OrderReceipt';

interface AdminDashboardProps {
  initialTab?: 'dashboard' | 'menu' | 'inventory' | 'reports';
}

export default function AdminDashboard({ initialTab = 'dashboard' }: AdminDashboardProps) {
  const navigate = useNavigate();
  const [menu, setMenu] = useState<MenuItem[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'menu' | 'inventory' | 'reports'>(initialTab);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Partial<MenuItem> | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [isImportingCSV, setIsImportingCSV] = useState(false);
  const [isLoadingMenu, setIsLoadingMenu] = useState(true);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  // Filter state (Requirements 1.5, 8.1, 8.2, 8.3, 8.4)
  const [timePeriod, setTimePeriod] = useState<'last7' | 'last30' | 'thisWeek' | 'thisMonth' | 'lastMonth' | 'custom'>('last7');
  const [customStartDate, setCustomStartDate] = useState<string>('');
  const [customEndDate, setCustomEndDate] = useState<string>('');
  const [filterValidationError, setFilterValidationError] = useState<string | null>(null);
  const [isFilterLoading, setIsFilterLoading] = useState(false);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());

  useEffect(() => {
    fetchMenu();
    fetchOrders();

    // Auto-refresh orders every 10 seconds
    const interval = setInterval(() => {
      fetchMenu();
      fetchOrders();
      setLastUpdated(new Date());
    }, 10000);
    return () => clearInterval(interval);
  }, []);

  // Refresh menu when switching to menu/inventory tabs
  useEffect(() => {
    if (initialTab === 'menu' || initialTab === 'inventory') {
      fetchMenu();
    }
    if (initialTab === 'dashboard' || initialTab === 'reports') {
      fetchOrders();
    }
  }, [initialTab]);

  useEffect(() => {
    if (error) {
      const timer = setTimeout(() => setError(null), 5000);
      return () => clearTimeout(timer);
    }
  }, [error]);

  const fetchMenu = async () => {
    setIsLoadingMenu(true);
    try {
      const res = await fetch('/api/menu');
      const data = await res.json();
      setMenu(data);
    } finally {
      setIsLoadingMenu(false);
    }
  };

  const handleCSVImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImportingCSV(true);
    const formData = new FormData();
    formData.append('file', file);

    try {
      const res = await fetch('/api/menu/import-csv', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`
        },
        body: formData
      });

      const data = await res.json();
      if (res.ok) {
        alert(`Successfully imported ${data.added} items. ${data.errors.length > 0 ? `\nErrors: ${data.errors.join('\n')}` : ''}`);
        fetchMenu();
      } else {
        setError(data.error || 'Failed to import CSV');
      }
    } catch (err) {
      console.error('CSV Import error:', err);
      setError('Error importing CSV file');
    } finally {
      setIsImportingCSV(false);
      // Reset input
      e.target.value = '';
    }
  };

  const fetchOrders = async () => {
    try {
      const res = await fetch('/api/orders/all', {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      if (!res.ok) return;
      const data = await res.json();
      setOrders(data);
    } catch (err) {
      console.error('Failed to fetch orders:', err);
    }
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const method = editingItem?.id ? 'PUT' : 'POST';
    const url = editingItem?.id ? `/api/menu/${editingItem.id}` : '/api/menu';
    
    const res = await fetch(url, {
      method,
      headers: { 
        'Content-Type': 'application/json',
        Authorization: `Bearer ${localStorage.getItem('token')}`
      },
      body: JSON.stringify(editingItem),
    });

    if (res.ok) {
      setIsModalOpen(false);
      setEditingItem(null);
      fetchMenu();
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    const formData = new FormData();
    formData.append('image', file);

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${localStorage.getItem('token')}`
        },
        body: formData
      });

      if (res.ok) {
        const { imageUrl } = await res.json();
        setEditingItem(prev => prev ? { ...prev, image_url: imageUrl } : null);
      } else {
        setError('Failed to upload image');
      }
    } catch (err) {
      console.error('Upload error:', err);
      setError('Error uploading image');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteItem = async (id: number) => {
    try {
      const res = await fetch(`/api/menu/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      if (res.ok) {
        setDeleteConfirmId(null);
        fetchMenu();
      } else {
        const data = await res.json();
        setError(data.details || data.error || 'Failed to delete item');
        setDeleteConfirmId(null);
      }
    } catch (err) {
      setError('Failed to delete item');
      setDeleteConfirmId(null);
    }
  };

  const exportToExcel = async () => {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Orders');

    // Add time period header row (Requirements 7.1, 7.3, 7.5)
    const timePeriodLabel = getTimePeriodLabel(timePeriod);
    const headerRow = worksheet.addRow([`Time Period: ${timePeriodLabel}`]);
    headerRow.font = { bold: true, size: 12 };
    worksheet.mergeCells('A1:E1');

    // Add column headers row
    const colHeaderRow = worksheet.addRow(['Order ID', 'User', 'Amount', 'Status', 'Date']);
    colHeaderRow.font = { bold: true };
    colHeaderRow.eachCell(cell => {
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
    });

    // Set column widths
    worksheet.getColumn(1).width = 10;
    worksheet.getColumn(2).width = 20;
    worksheet.getColumn(3).width = 15;
    worksheet.getColumn(4).width = 15;
    worksheet.getColumn(5).width = 20;

    // Add filtered order data rows (Requirements 7.1, 7.5)
    filteredOrders.forEach(o => {
      worksheet.addRow([o.id, o.user_name, o.total_amount, o.status, o.created_at]);
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'canteen_orders.xlsx';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const exportToPDF = () => {
    const doc = new jsPDF();
    // Add time period header (Requirements 7.2, 7.4, 7.5)
    const timePeriodLabel = getTimePeriodLabel(timePeriod);
    doc.setFontSize(14);
    doc.setFont('helvetica', 'bold');
    doc.text(`Canteen Orders Report - ${timePeriodLabel}`, 14, 15);
    autoTable(doc, {
      startY: 22,
      head: [['ID', 'User', 'Amount', 'Status', 'Date']],
      // Use filteredOrders instead of orders (Requirements 7.2, 7.5)
      body: filteredOrders.map(o => [o.id, o.user_name, `Rs. ${o.total_amount}`, o.status, new Date(o.created_at).toLocaleDateString()]),
    });
    doc.save('canteen_orders.pdf');
  };

  const handleTabChange = (tabId: 'dashboard' | 'menu' | 'inventory' | 'reports') => {
    setActiveTab(tabId);
    const path = tabId === 'dashboard' ? '/' : `/${tabId}`;
    navigate(path);
  };

  const handleOrderClick = (order: Order) => {
    setSelectedOrder(order);
  };

  const handleCloseReceipt = () => {
    setSelectedOrder(null);
  };

  // Filter change handler with 100ms debounce to prevent UI flicker (Requirements 9.1, 9.3)
  const filterDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handlePeriodChange = (period: 'last7' | 'last30' | 'thisWeek' | 'thisMonth' | 'lastMonth' | 'custom') => {
    if (filterDebounceRef.current) {
      clearTimeout(filterDebounceRef.current);
    }
    setIsFilterLoading(true);
    setTimePeriod(period);
    filterDebounceRef.current = setTimeout(() => {
      setIsFilterLoading(false);
    }, 100);
  };

  // Computed filtered orders — all filtering is client-side using existing orders data,
  // no additional API requests are made when the filter changes (Requirements 2.1, 2.7, 9.2, 9.4)
  const filteredOrders = useMemo(() => {
    // Don't filter if custom period has a validation error
    if (timePeriod === 'custom' && filterValidationError) {
      return orders;
    }
    const { startDate, endDate } = getDateRange(timePeriod, customStartDate, customEndDate);
    return filterOrdersByDateRange(orders, startDate, endDate);
  }, [orders, timePeriod, customStartDate, customEndDate, filterValidationError]);

  // BUG 5: Real trend calculations for overview stats
  const todayStartAdmin = new Date(); todayStartAdmin.setHours(0, 0, 0, 0);
  const yesterdayStartAdmin = new Date(todayStartAdmin); yesterdayStartAdmin.setDate(yesterdayStartAdmin.getDate() - 1);
  const todayOrdersAdmin = orders.filter(o => new Date(o.created_at) >= todayStartAdmin);
  const yesterdayOrdersAdmin = orders.filter(o => { const d = new Date(o.created_at); return d >= yesterdayStartAdmin && d < todayStartAdmin; });
  const todayRevenueAdmin = todayOrdersAdmin.filter(o => ['paid', 'completed'].includes(o.status)).reduce((s, o) => s + o.total_amount, 0);
  const lowStockCount = menu.filter(i => i.stock < 10).length;

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-20">
      {/* Action bar — shown only on menu tab */}
      {activeTab === 'menu' && (
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={() => { setEditingItem({ category: 'breakfast' }); setIsModalOpen(true); }}
            className="flex-1 py-3 min-h-[48px] rounded-2xl bg-blue-500 text-white font-bold hover:bg-blue-600 transition-all flex items-center justify-center gap-2 shadow-sm"
          >
            <Plus className="h-5 w-5" />
            Add New Item
          </button>
          <label className="flex-1 py-3 min-h-[48px] rounded-2xl bg-slate-100 text-slate-700 font-bold hover:bg-slate-200 transition-all flex items-center justify-center gap-2 cursor-pointer border border-slate-200">
            {isImportingCSV ? (
              <div className="h-5 w-5 border-2 border-slate-400/30 border-t-slate-600 rounded-full animate-spin" />
            ) : (
              <Upload className="h-5 w-5" />
            )}
            Import CSV
            <input
              type="file"
              accept=".csv"
              className="hidden"
              onChange={handleCSVImport}
              disabled={isImportingCSV}
            />
          </label>
        </div>
      )}

      {/* Auto-refresh indicator */}
      <p className="text-[11px] text-slate-400 font-medium text-right -mt-2">
        Auto-refreshes every 10s · Last updated: {lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
      </p>

      {/* Navigation Tabs */}
      <div className="border-b border-slate-200 overflow-x-auto no-scrollbar">
        <div className="flex gap-4 md:gap-8 min-w-max">
          {[
            { id: 'dashboard', label: 'Overview', icon: TrendingUp },
            { id: 'menu', label: 'Menu', icon: Edit2 },
            { id: 'inventory', label: 'Inventory', icon: Package },
            { id: 'reports', label: 'Reports', icon: FileText },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => handleTabChange(tab.id as any)}
              className={cn(
                "pb-4 px-2 text-sm font-bold transition-all relative flex items-center gap-2 whitespace-nowrap",
                activeTab === tab.id ? "text-blue-500" : "text-slate-400 hover:text-slate-600"
              )}
            >
              <tab.icon className="h-4 w-4" />
              {tab.label}
              {activeTab === tab.id && (
                <motion.div
                  layoutId="activeTabAdmin"
                  className="absolute bottom-0 left-0 right-0 h-[3px] bg-blue-500 rounded-t-full"
                />
              )}
            </button>
          ))}
        </div>
      </div>
      <AnimatePresence mode="wait">
        {activeTab === 'dashboard' && (
          <motion.div 
            key="dashboard"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="space-y-10"
          >
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              {[
                { label: 'Total Orders', value: orders.length, trend: `Today: ${todayOrdersAdmin.length} · Yesterday: ${yesterdayOrdersAdmin.length}`, color: 'text-green-600', bg: 'bg-green-50', border: 'border-green-100', icon: ShoppingCart },
                { label: 'Revenue', value: `₹${orders.reduce((acc, o) => acc + o.total_amount, 0)}`, trend: `Today: ₹${todayRevenueAdmin.toFixed(0)}`, color: 'text-blue-600', bg: 'bg-blue-50', border: 'border-blue-100', icon: IndianRupee },
                { label: 'Low Stock', value: lowStockCount, trend: lowStockCount > 0 ? 'Needs restock' : 'All stocked', color: 'text-red-600', bg: 'bg-red-50', border: 'border-red-100', icon: AlertCircle },
                { label: 'Menu Items', value: menu.length, trend: 'Items online', color: 'text-slate-600', bg: 'bg-slate-50', border: 'border-slate-200', icon: Utensils },
              ].map((stat, i) => (
                <div key={i} className={`bg-white rounded-2xl p-4 border ${stat.border} shadow-sm`}>
                  <div className={`w-9 h-9 rounded-xl flex items-center justify-center mb-3 ${stat.bg}`}>
                    <stat.icon className={`h-4 w-4 ${stat.color}`} />
                  </div>
                  <p className="text-[9px] text-slate-400 uppercase font-black tracking-widest leading-tight">{stat.label}</p>
                  <p className="text-2xl font-black text-slate-900 mt-1 leading-none">{stat.value}</p>
                  <p className={`text-[10px] mt-1.5 font-bold ${stat.color}`}>{stat.trend}</p>
                </div>
              ))}
            </div>

            <div className="bg-white rounded-[2rem] border border-slate-100 shadow-lg overflow-hidden">
              <div className="px-8 py-6 border-b border-slate-50 bg-slate-50/50 flex justify-between items-center">
                <h3 className="text-lg font-black text-slate-900">Recent Sales</h3>
                <BarChart3 className="h-5 w-5 text-slate-400" />
              </div>
              <div className="divide-y divide-slate-50">
                {orders.slice(0, 5).map(order => (
                  <div 
                    key={order.id} 
                    onClick={() => handleOrderClick(order)}
                    className="p-6 hover:bg-slate-50/50 transition-colors cursor-pointer"
                  >
                    <div className="flex justify-between items-start mb-2">
                      <p className="font-black text-blue-500">#ORD-{order.id}</p>
                      <span className={cn(
                        "px-3 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border",
                        order.status === 'paid' ? 'bg-green-50 text-green-600 border-green-100' :
                        order.status === 'completed' ? 'bg-blue-50 text-blue-600 border-blue-100' :
                        'bg-slate-50 text-slate-500 border-slate-100'
                      )}>
                        {order.status}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <p className="text-sm font-bold text-slate-900">{order.user_name}</p>
                      <p className="font-black text-slate-900">₹{order.total_amount}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {activeTab === 'menu' && (
          <motion.div 
            key="menu"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 20 }}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8"
          >
            {isLoadingMenu ? (
              Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm flex flex-col overflow-hidden animate-pulse">
                  <div className="h-48 bg-slate-100" />
                  <div className="p-8 space-y-4">
                    <div className="h-6 bg-slate-100 rounded-lg w-3/4" />
                    <div className="space-y-2">
                      <div className="h-4 bg-slate-50 rounded-lg w-full" />
                      <div className="h-4 bg-slate-50 rounded-lg w-5/6" />
                    </div>
                    <div className="pt-6 border-t border-slate-50 flex justify-between items-center">
                      <div className="h-8 bg-slate-100 rounded-lg w-20" />
                      <div className="h-6 bg-slate-100 rounded-full w-24" />
                    </div>
                  </div>
                </div>
              ))
            ) : menu.length === 0 ? (
              <div className="col-span-full py-20 text-center bg-slate-50 rounded-[3rem] border-2 border-dashed border-slate-200">
                <p className="text-slate-400 font-medium">No menu items found. Add your first item!</p>
              </div>
            ) : (
              menu.map(item => (
                <motion.div 
                  layout
                  key={item.id} 
                  className="bg-white rounded-[2.5rem] border border-slate-100 shadow-sm hover:shadow-xl hover:border-blue-500/20 transition-all duration-300 flex flex-col overflow-hidden group"
                >
                <div className="relative h-48 overflow-hidden">
                  {item.image_url ? (
                    <img 
                      src={item.image_url} 
                      alt={item.name} 
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="w-full h-full bg-slate-100 flex items-center justify-center text-slate-300">
                      <ImageIcon className="h-12 w-12" />
                    </div>
                  )}
                  <div className="absolute top-4 right-4 flex gap-2 lg:opacity-0 lg:group-hover:opacity-100 lg:translate-y-2 lg:group-hover:translate-y-0 transition-all">
                    <button onClick={() => { setEditingItem(item); setIsModalOpen(true); }} aria-label={`Edit ${item.name}`} className="p-3 text-slate-400 hover:text-blue-500 bg-white/90 backdrop-blur-sm hover:bg-white rounded-xl transition-all shadow-sm">
                      <Edit2 className="h-4 w-4" />
                    </button>
                    <button onClick={() => setDeleteConfirmId(item.id)} aria-label={`Delete ${item.name}`} className="p-3 text-slate-400 hover:text-red-500 bg-white/90 backdrop-blur-sm hover:bg-white rounded-xl transition-all shadow-sm">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="absolute bottom-4 left-4">
                    <div className="w-10 h-10 bg-white/90 backdrop-blur-sm rounded-xl flex items-center justify-center text-slate-400">
                      {item.category === 'breakfast' ? <Coffee className="h-5 w-5" /> : 
                       item.category === 'lunch' ? <Utensils className="h-5 w-5" /> : <Pizza className="h-5 w-5" />}
                    </div>
                  </div>
                </div>
                <div className="p-8 flex flex-col flex-1 justify-between">
                  <div>
                    <h3 className="text-xl font-black text-slate-900 mb-2">{item.name}</h3>
                    <p className="text-sm text-slate-500 font-medium leading-relaxed line-clamp-2">{item.description}</p>
                  </div>
                  <div className="mt-8 flex justify-between items-center pt-6 border-t border-slate-50">
                    <span className="text-2xl font-black text-slate-900">₹{item.price}</span>
                    <span className={cn(
                      "px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border",
                      item.stock < 10 ? 'bg-red-50 text-red-600 border-red-100' : 'bg-green-50 text-green-600 border-green-100'
                    )}>
                      Stock: {item.stock}
                    </span>
                    <span className={cn(
                      "px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest border",
                      item.is_available ? 'bg-blue-50 text-blue-600 border-blue-100' : 'bg-slate-100 text-slate-400 border-slate-200'
                    )}>
                      {item.is_available ? 'Active' : 'Hidden'}
                    </span>
                  </div>
                </div>
              </motion.div>
            )))}
          </motion.div>
        )}

        {activeTab === 'inventory' && (
          <motion.div 
            key="inventory"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            className="bg-white rounded-[2.5rem] border border-slate-100 shadow-xl overflow-hidden"
          >
            <div className="px-4 md:px-10 py-6 md:py-8 border-b border-slate-50 bg-slate-50/50 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
              <h2 className="text-lg md:text-xl font-black text-slate-900">Stock Inventory Control</h2>
            </div>
            {/* Mobile card list - visible on small screens */}
            <div className="lg:hidden divide-y divide-slate-50">
              {menu.map(item => (
                <div key={item.id} className="p-5 flex flex-col gap-3">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">{item.name}</span>
                    <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-600 text-[10px] font-black uppercase tracking-widest">
                      {item.category}
                    </span>
                  </div>
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
                      <span>Stock</span>
                      <span className="font-black text-slate-900">{item.stock}</span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={cn("h-full transition-all", item.stock < 10 ? 'bg-red-500' : 'bg-blue-500')}
                        style={{ width: `${Math.min(100, (item.stock / 50) * 100)}%` }}
                      />
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {item.stock < 10 ? (
                      <span className="px-3 py-1 rounded-full bg-red-50 text-red-600 text-[10px] font-black uppercase tracking-widest border border-red-100">
                        Low Stock
                      </span>
                    ) : (
                      <span className="px-3 py-1 rounded-full bg-green-50 text-green-600 text-[10px] font-black uppercase tracking-widest border border-green-100">
                        Healthy
                      </span>
                    )}
                    {!item.is_available && (
                      <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-400 text-[10px] font-black uppercase tracking-widest border border-slate-200">
                        Hidden
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
            {/* Desktop table - visible on large screens */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left min-w-[500px]">
                <thead>
                  <tr className="bg-slate-50/30">
                    <th className="px-4 md:px-10 py-4 md:py-6 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Item Name</th>
                    <th className="px-4 md:px-10 py-4 md:py-6 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Category</th>
                    <th className="px-4 md:px-10 py-4 md:py-6 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Stock Level</th>
                    <th className="px-4 md:px-10 py-4 md:py-6 text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-50">
                  {menu.map(item => (
                    <tr key={item.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="px-4 md:px-10 py-4 md:py-6 font-bold text-slate-900">{item.name}</td>
                      <td className="px-4 md:px-10 py-4 md:py-6">
                        <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-600 text-[10px] font-black uppercase tracking-widest">
                          {item.category}
                        </span>
                      </td>
                      <td className="px-4 md:px-10 py-4 md:py-6">
                        <div className="flex flex-col gap-2">
                          <span className="font-black text-slate-900">{item.stock}</span>
                          <div className="h-2 w-24 md:w-32 bg-slate-100 rounded-full overflow-hidden">
                            <motion.div 
                              initial={{ width: 0 }}
                              animate={{ width: `${Math.min(100, (item.stock / 50) * 100)}%` }}
                              className={cn("h-full transition-all", item.stock < 10 ? 'bg-red-500' : 'bg-blue-500')} 
                            />
                          </div>
                        </div>
                      </td>
                      <td className="px-4 md:px-10 py-4 md:py-6">
                        <div className="flex flex-wrap gap-2">
                          {item.stock < 10 ? (
                            <span className="px-3 py-1 rounded-full bg-red-50 text-red-600 text-[10px] font-black uppercase tracking-widest border border-red-100">
                              Low Stock
                            </span>
                          ) : (
                            <span className="px-3 py-1 rounded-full bg-green-50 text-green-600 text-[10px] font-black uppercase tracking-widest border border-green-100">
                              Healthy
                            </span>
                          )}
                          {!item.is_available && (
                            <span className="px-3 py-1 rounded-full bg-slate-100 text-slate-400 text-[10px] font-black uppercase tracking-widest border border-slate-200">
                              Hidden
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </motion.div>
        )}

        {activeTab === 'reports' && (
          <motion.div 
            key="reports"
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.98 }}
            className="space-y-6"
          >
            {/* Time Period Filter (Requirements 1.4, 1.5) */}
            <TimePeriodFilter
              selectedPeriod={timePeriod}
              onPeriodChange={handlePeriodChange}
              customStartDate={customStartDate}
              customEndDate={customEndDate}
              onCustomStartChange={setCustomStartDate}
              onCustomEndChange={setCustomEndDate}
              validationError={filterValidationError}
              onValidationChange={setFilterValidationError}
            />

            {/* Compact summary cards */}
            <div className="grid grid-cols-2 gap-3">
              {[
                {
                  label: 'Total Revenue',
                  value: `₹${filteredOrders.filter(o => ['paid','completed'].includes(o.status)).reduce((a, o) => a + o.total_amount, 0).toFixed(0)}`,
                  sub: `${filteredOrders.filter(o => ['paid','completed'].includes(o.status)).length} orders`,
                  color: 'text-blue-600', bg: 'bg-blue-50', border: 'border-blue-100',
                },
                {
                  label: 'Completed',
                  value: filteredOrders.filter(o => o.status === 'completed').length,
                  sub: 'fulfilled orders',
                  color: 'text-green-600', bg: 'bg-green-50', border: 'border-green-100',
                },
                {
                  label: 'Pending',
                  value: filteredOrders.filter(o => o.status === 'paid').length,
                  sub: 'awaiting pickup',
                  color: 'text-orange-600', bg: 'bg-orange-50', border: 'border-orange-100',
                },
                {
                  label: 'Avg Order',
                  value: filteredOrders.length ? `₹${(filteredOrders.reduce((a, o) => a + o.total_amount, 0) / filteredOrders.length).toFixed(0)}` : '₹0',
                  sub: 'per order',
                  color: 'text-purple-600', bg: 'bg-purple-50', border: 'border-purple-100',
                },
              ].map((s, i) => (
                <div key={i} className={`bg-white rounded-2xl p-4 border ${s.border} shadow-sm`}>
                  <p className="text-[9px] text-slate-400 uppercase font-black tracking-widest mb-1">{s.label}</p>
                  <p className={`text-2xl font-black ${s.color} leading-none`}>{s.value}</p>
                  <p className="text-[10px] text-slate-400 font-medium mt-1">{s.sub}</p>
                </div>
              ))}
            </div>

            {/* Sticky export buttons */}
            <div className="sticky top-0 z-10 bg-white/95 backdrop-blur-sm pt-1 pb-3 flex gap-3">
              <button onClick={exportToExcel} className="flex-1 flex items-center justify-center gap-2 bg-white border border-slate-200 px-4 py-3 min-h-[48px] rounded-2xl text-sm font-bold text-slate-600 hover:text-blue-500 hover:border-blue-500 transition-all shadow-sm">
                <Download className="h-4 w-4" />
                Excel
              </button>
              <button onClick={exportToPDF} className="flex-1 flex items-center justify-center gap-2 bg-white border border-slate-200 px-4 py-3 min-h-[48px] rounded-2xl text-sm font-bold text-slate-600 hover:text-red-500 hover:border-red-500 transition-all shadow-sm">
                <FileText className="h-4 w-4" />
                PDF
              </button>
            </div>

            {/* Analytics section — relative container supports loading overlay (Requirements 9.1, 9.3) */}
            <div className="relative">
              {/* Loading overlay: shown during filter recalculation, keeps previous data visible */}
              {isFilterLoading && (
                <div className="absolute inset-0 bg-white/50 flex items-center justify-center z-10 rounded-2xl">
                  <div className="h-6 w-6 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin" />
                </div>
              )}
            <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-50 bg-slate-50/50">
                <h2 className="text-base font-black text-slate-900">Sales Analytics</h2>
              </div>
              <div className="p-4 space-y-6">
                {/* Daily Revenue Bar Chart */}
                <div>
                  <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4">Daily Revenue ({getTimePeriodLabel(timePeriod)})</h3>
                  {filteredOrders.length === 0 ? (
                    <div className="h-[220px] flex items-center justify-center text-slate-400">
                      <div className="text-center">
                        <BarChart3 className="h-12 w-12 mx-auto mb-2 opacity-30" />
                        <p className="text-sm font-medium">No data for selected period</p>
                      </div>
                    </div>
                  ) : (
                  <div className="h-[220px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={getDailyRevenueData(filteredOrders, getDateRange(timePeriod, customStartDate, customEndDate))} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                        <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 9, fontWeight: 700 }} dy={8} />
                        <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 9, fontWeight: 700 }} />
                        <Tooltip 
                          contentStyle={{ borderRadius: '0.75rem', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', padding: '0.75rem', fontSize: '12px' }}
                          cursor={{ fill: '#f1f5f9' }}
                        />
                        <Bar dataKey="value" fill="#3b82f6" radius={[4, 4, 0, 0]} barSize={24} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  )}
                </div>

                {/* Order Status Pie Chart */}
                <div>
                  <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-4">Order Status</h3>
                  {filteredOrders.length === 0 ? (
                    <div className="h-[220px] flex items-center justify-center text-slate-400">
                      <div className="text-center">
                        <p className="text-sm font-medium">No orders in selected period</p>
                      </div>
                    </div>
                  ) : (
                  <div className="h-[220px] w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={getOrderStatusData(filteredOrders)}
                          cx="50%"
                          cy="45%"
                          innerRadius={50}
                          outerRadius={70}
                          paddingAngle={5}
                          dataKey="value"
                        >
                          {['#22c55e', '#3b82f6', '#94a3b8'].map((color, index) => (
                            <Cell key={`cell-${index}`} fill={color} />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={{ borderRadius: '0.75rem', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)', fontSize: '12px' }} />
                        <Legend verticalAlign="bottom" height={36} iconType="circle" iconSize={8} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  )}
                </div>
              </div>
            </div>
            </div>{/* end relative analytics wrapper */}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Modal Redesign */}
      <AnimatePresence>
        {isModalOpen && (
          <div className="fixed inset-0 z-[100] flex items-end sm:items-center justify-center sm:p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsModalOpen(false)}
              className="absolute inset-0 bg-slate-900/80 backdrop-blur-md"
            />
            <motion.div 
              initial={{ opacity: 0, y: '100%' }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="relative bg-white rounded-t-[2rem] sm:rounded-[3rem] w-full max-w-md shadow-2xl flex flex-col max-h-[85dvh] sm:max-h-[90dvh]"
              style={{ maxHeight: window.innerHeight <= 667 ? '85dvh' : '90dvh' } as React.CSSProperties}
            >
              {/* Drag handle — mobile only */}
              <div className="sm:hidden w-10 h-1 bg-slate-200 rounded-full mx-auto mt-3 mb-1 flex-shrink-0" />

              <div className="px-6 py-4 sm:p-8 border-b border-slate-100 flex items-center justify-between flex-shrink-0">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 bg-blue-500/10 rounded-xl flex items-center justify-center">
                    <Settings className="h-4 w-4 text-blue-500" />
                  </div>
                  <h3 className="text-lg font-black text-slate-900">{editingItem?.id ? 'Edit Menu Item' : 'Add New Item'}</h3>
                </div>
                <button onClick={() => setIsModalOpen(false)} aria-label="Close modal" className="p-2 hover:bg-slate-100 rounded-full transition-all">
                  <X className="h-5 w-5 text-slate-400" />
                </button>
              </div>

              {/* Scrollable form body */}
              <div className="overflow-y-auto overscroll-contain flex-1 pb-8 min-h-[200px]">
                <form id="menu-item-form" onSubmit={handleSaveItem} className="p-6 sm:p-8 space-y-5">
                <div className="space-y-4">
                  <div className="flex flex-col items-center gap-4 p-6 border-2 border-dashed border-slate-100 rounded-[2rem] bg-slate-50/50">
                    {editingItem?.image_url ? (
                      <div className="relative w-full h-40 rounded-2xl overflow-hidden group">
                        <img src={editingItem.image_url} alt="Preview" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                        {/* Always visible on mobile, hover-only on desktop */}
                        <div className="absolute inset-0 bg-black/40 lg:opacity-0 lg:group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
                          <label className="cursor-pointer bg-white text-slate-900 px-4 py-2 rounded-xl font-bold text-sm flex items-center gap-2 hover:bg-blue-50 transition-colors">
                            <Upload className="h-4 w-4" />
                            Change
                            <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} disabled={isUploading} />
                          </label>
                          <button 
                            type="button"
                            onClick={() => setEditingItem(prev => prev ? { ...prev, image_url: '' } : null)}
                            className="bg-white text-red-500 px-4 py-2 rounded-xl font-bold text-sm flex items-center gap-2 hover:bg-red-50 transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                            Remove
                          </button>
                        </div>
                      </div>
                    ) : (
                      <label className="cursor-pointer flex flex-col items-center gap-2 text-slate-400 hover:text-blue-500 transition-colors">
                        <div className="w-16 h-16 rounded-2xl bg-white flex items-center justify-center shadow-sm">
                          <Upload className="h-6 w-6" />
                        </div>
                        <span className="text-xs font-bold uppercase tracking-widest">
                          {isUploading ? 'Uploading...' : 'Upload Item Image'}
                        </span>
                        <input type="file" className="hidden" accept="image/*" onChange={handleImageUpload} disabled={isUploading} />
                      </label>
                    )}
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Item Name</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Masala Dosa"
                      value={editingItem?.name || ''}
                      onChange={e => setEditingItem({ ...editingItem, name: e.target.value })}
                      className="w-full px-5 py-3 min-h-[48px] rounded-2xl border border-slate-200 focus:ring-2 focus:ring-blue-500 outline-none transition-all placeholder:text-slate-300"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Description</label>
                    <textarea
                      placeholder="Describe the item..."
                      value={editingItem?.description || ''}
                      onChange={e => setEditingItem({ ...editingItem, description: e.target.value })}
                      className="w-full px-5 py-3 rounded-2xl border border-slate-200 focus:ring-2 focus:ring-blue-500 outline-none transition-all h-24 resize-none placeholder:text-slate-300"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Price (₹)</label>
                      <input
                        type="number"
                        required
                        value={editingItem?.price || ''}
                        onChange={e => setEditingItem({ ...editingItem, price: Number(e.target.value) })}
                        className="w-full px-5 py-3 min-h-[48px] rounded-2xl border border-slate-200 focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Stock</label>
                      <input
                        type="number"
                        required
                        value={editingItem?.stock || ''}
                        onChange={e => setEditingItem({ ...editingItem, stock: Number(e.target.value) })}
                        className="w-full px-5 py-3 min-h-[48px] rounded-2xl border border-slate-200 focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Category</label>
                    <select
                      value={editingItem?.category || 'breakfast'}
                      onChange={e => setEditingItem({ ...editingItem, category: e.target.value as any })}
                      className="w-full px-5 py-3 min-h-[48px] rounded-2xl border border-slate-200 focus:ring-2 focus:ring-blue-500 outline-none bg-white appearance-none"
                    >
                      <option value="breakfast">Breakfast</option>
                      <option value="lunch">Lunch</option>
                      <option value="snacks">Snacks</option>
                    </select>
                  </div>
                  <div className="flex items-center gap-3 p-4 bg-slate-50 rounded-2xl">
                    <input
                      type="checkbox"
                      id="is_available"
                      checked={editingItem?.is_available !== false}
                      onChange={e => setEditingItem({ ...editingItem, is_available: e.target.checked })}
                      className="w-5 h-5 rounded border-slate-300 text-blue-500 focus:ring-blue-500"
                    />
                    <label htmlFor="is_available" className="text-sm font-bold text-slate-700 cursor-pointer">
                      Show in Employee Menu
                    </label>
                  </div>
                </div>
              </form>
              </div>{/* end scrollable body */}

              {/* Sticky action buttons — always visible above bottom nav */}
              <div className="flex gap-3 px-6 py-4 sm:px-8 sm:py-6 border-t border-slate-100 bg-white flex-shrink-0 rounded-b-[2rem] sm:rounded-b-[3rem]">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 px-4 py-3.5 min-h-[48px] rounded-2xl border border-slate-200 font-bold text-slate-600 hover:bg-slate-50 transition-all"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  form="menu-item-form"
                  className="flex-1 px-4 py-3.5 min-h-[48px] rounded-2xl bg-blue-500 text-white font-black shadow-lg shadow-blue-100 hover:bg-blue-600 transition-all"
                >
                  Save Item
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {deleteConfirmId && (
          <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center sm:p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDeleteConfirmId(null)}
              className="absolute inset-0 bg-slate-900/80 backdrop-blur-md"
            />
            <motion.div 
              initial={{ opacity: 0, y: '100%' }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="relative bg-white rounded-t-[2rem] sm:rounded-[2.5rem] w-full max-w-sm shadow-2xl p-8 pb-[calc(2rem+env(safe-area-inset-bottom,0px))] text-center"
            >
              <div className="sm:hidden w-10 h-1 bg-slate-200 rounded-full mx-auto -mt-4 mb-6" />
              <div className="w-20 h-20 bg-red-50 rounded-3xl flex items-center justify-center mx-auto mb-6">
                <AlertCircle className="h-10 w-10 text-red-500" />
              </div>
              <h3 className="text-2xl font-black text-slate-900 mb-2">Delete Item?</h3>
              <p className="text-slate-500 font-medium mb-8">This item will be removed from the menu. This action cannot be undone.</p>
              <div className="flex gap-4">
                <button 
                  onClick={() => setDeleteConfirmId(null)}
                  className="flex-1 px-6 py-4 rounded-2xl border border-slate-200 font-bold text-slate-600 hover:bg-slate-50 transition-all"
                >
                  Cancel
                </button>
                <button 
                  onClick={() => handleDeleteItem(deleteConfirmId)}
                  className="flex-1 px-6 py-4 rounded-2xl bg-red-500 text-white font-black shadow-xl shadow-red-100 hover:bg-red-600 transition-all"
                >
                  Delete
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Error Toast */}
      <AnimatePresence>
        {error && (
          <motion.div 
            initial={{ opacity: 0, y: 50 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 50 }}
            className="fixed bottom-10 left-1/2 -translate-x-1/2 z-[70] bg-slate-900 text-white px-8 py-4 rounded-2xl shadow-2xl flex items-center gap-4"
          >
            <AlertCircle className="h-5 w-5 text-red-400" />
            <span className="font-bold">{error}</span>
            <button onClick={() => setError(null)} aria-label="Dismiss error" className="ml-4 text-slate-400 hover:text-white transition-colors">
              <X className="h-4 w-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Receipt Modal */}
      <AnimatePresence>
        {selectedOrder && (
          <OrderReceipt
            order={selectedOrder}
            role="admin"
            onClose={handleCloseReceipt}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
