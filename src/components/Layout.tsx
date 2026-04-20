import { Outlet, Link, useLocation } from 'react-router-dom';
import { User } from '../types';
import { LogOut, Coffee, LayoutDashboard, ShoppingBag, ClipboardList, Users, PieChart, Settings, Package } from 'lucide-react';
import { cn } from '../lib/utils';
import { motion } from 'motion/react';
import OfflineBanner from './OfflineBanner';
import PushNotificationToggle from './PushNotificationToggle';

interface LayoutProps {
  user: User;
  onLogout: () => void;
}

export default function Layout({ user, onLogout }: LayoutProps) {
  const location = useLocation();
  const date = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });

  const navItems = [
    { label: 'Dashboard', path: '/', icon: LayoutDashboard, roles: ['admin', 'employee', 'vendor'] },
    { label: 'Menu', path: '/menu', icon: ShoppingBag, roles: ['admin'] },
    { label: 'Inventory', path: '/inventory', icon: Package, roles: ['admin'] },
    { label: user.role === 'vendor' ? 'History' : 'Orders', path: '/orders', icon: ClipboardList, roles: ['admin', 'vendor'] },
    { label: 'Users', path: '/users', icon: Users, roles: ['admin'] },
    { label: 'Reports', path: '/reports', icon: PieChart, roles: ['admin'] },
    { label: 'Settings', path: '/settings', icon: Settings, roles: ['admin'] },
  ].filter(item => item.roles.includes(user.role));

  return (
    <div className="flex bg-bg-base overflow-hidden" style={{ height: '100dvh' }}>
      {/* Sidebar — desktop only (>1024px) */}
      <aside className="hidden lg:flex flex-col w-64 bg-white border-r border-border-theme flex-shrink-0">
        {/* Logo */}
        <div className="px-6 py-5 border-b border-border-theme flex items-center gap-3">
          <div className="w-10 h-10 bg-primary rounded-2xl flex items-center justify-center shadow-lg shadow-blue-500/20">
            <Coffee className="h-5 w-5 text-white" />
          </div>
          <div>
            <h1 className="text-base font-black text-slate-900 leading-tight">Max Canteen</h1>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{user.role} Portal</p>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {navItems.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <Link
                key={item.path}
                to={item.path}
                className={cn(
                  'flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all',
                  isActive
                    ? 'bg-primary text-white shadow-md shadow-blue-200'
                    : 'text-slate-500 hover:bg-slate-50 hover:text-slate-900'
                )}
              >
                <item.icon className="h-5 w-5 flex-shrink-0" />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* User + Logout */}
        <div className="px-4 py-4 border-t border-border-theme">
          <div className="flex items-center gap-3 px-2 mb-3">
            <div className="w-9 h-9 bg-slate-100 rounded-xl flex items-center justify-center font-black text-slate-600">
              {user.name.charAt(0)}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-black text-slate-900 truncate">{user.name}</p>
              <p className="text-[10px] text-slate-400 truncate">{user.email}</p>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="w-full flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold text-slate-500 hover:text-red-500 hover:bg-red-50 transition-all"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
      </aside>

      {/* Main area */}
      <div className="flex flex-col flex-1 min-w-0 overflow-hidden">
        {/* Mobile top header — sticky */}
        <header className="lg:hidden sticky top-0 z-30 bg-white border-b border-border-theme flex-shrink-0"
          style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
        >
          <div className="flex items-center justify-between px-4 py-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="w-9 h-9 bg-primary rounded-xl flex items-center justify-center shadow-md shadow-blue-500/20 flex-shrink-0">
                <Coffee className="h-5 w-5 text-white" />
              </div>
              <div className="min-w-0">
                <h1 className="text-sm font-black text-slate-900 leading-tight">Max Canteen</h1>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{user.role}</p>
              </div>
            </div>
            <div className="flex items-center gap-1 flex-shrink-0">
              <PushNotificationToggle compact />
              <button
                onClick={onLogout}
                aria-label="Logout"
                className="p-2 text-slate-400 hover:text-red-500 bg-slate-50 rounded-xl transition-all min-w-[44px] min-h-[44px] flex items-center justify-center"
              >
                <LogOut className="h-5 w-5" />
              </button>
            </div>
          </div>
        </header>

        {/* Desktop top bar (>1024px) */}
        <div className="hidden lg:flex items-center justify-between px-8 py-4 bg-white border-b border-border-theme flex-shrink-0">
          <div>
            <p className="text-[11px] text-primary font-black uppercase tracking-[0.2em]">{date}</p>
            <h2 className="text-xl font-black text-slate-900">Welcome, {user.name.split(' ')[0]}!</h2>
          </div>
        </div>

        {/* Offline indicator */}
        <OfflineBanner />

        {/* Scrollable content */}
        <main className="flex-1 overflow-y-auto pb-20 lg:pb-8 scroll-smooth overscroll-y-contain">
          <div className="p-4 lg:p-8">
            {/* Mobile/tablet welcome */}
            <div className="lg:hidden mb-4">
              <p className="text-[11px] text-primary font-black uppercase tracking-[0.2em] mb-0.5">{date}</p>
              <h2 className="text-xl font-black text-slate-900">Welcome, {user.name.split(' ')[0]}!</h2>
            </div>
            <Outlet />
          </div>
        </main>
      </div>

      {/* Bottom nav — mobile and tablet (≤1024px) */}
      <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-white/90 backdrop-blur-xl border-t border-border-theme px-2 py-2 flex items-center justify-around z-50"
        style={{ paddingBottom: 'calc(env(safe-area-inset-bottom, 0px) + 8px)' }}
      >
        {navItems.map((item) => {
          const isActive = location.pathname === item.path;
          return (
            <Link
              key={item.path}
              to={item.path}
              className={cn(
                'flex flex-col items-center gap-0.5 px-1 sm:px-2 py-1.5 rounded-xl transition-all relative min-w-0 flex-1',
                isActive ? 'text-primary' : 'text-slate-400'
              )}
            >
              <item.icon className={cn('h-5 w-5 transition-transform', isActive && 'scale-110')} />
              <span className="text-[8px] sm:text-[9px] font-bold tracking-tight truncate max-w-[40px]">{item.label}</span>
              {isActive && (
                <motion.div
                  layoutId="navIndicator"
                  className="absolute -top-2 left-1/2 -translate-x-1/2 w-6 h-1 bg-primary rounded-full"
                />
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
