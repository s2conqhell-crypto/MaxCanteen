import { useState, useEffect, lazy, Suspense } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { User } from './types';
import Auth from './components/Auth';
import Layout from './components/Layout';
import PageSkeleton from './components/PageSkeleton';
import PWAInstallPrompt from './components/PWAInstallPrompt';
import PWAUpdateBanner from './components/PWAUpdateBanner';

// Lazy-load all dashboard components for code splitting
const AdminDashboard    = lazy(() => import('./components/AdminDashboard'));
const EmployeeDashboard = lazy(() => import('./components/EmployeeDashboard'));
const VendorDashboard   = lazy(() => import('./components/VendorDashboard'));
const UserManagement    = lazy(() => import('./components/UserManagement'));
const Settings          = lazy(() => import('./components/Settings'));

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedUser = localStorage.getItem('user');
    const token = localStorage.getItem('token');

    if (savedUser && token) {
      // Validate token expiry by decoding the JWT payload (no library needed)
      try {
        const payload = JSON.parse(atob(token.split('.')[1]));
        const isExpired = payload.exp && Date.now() / 1000 > payload.exp;
        if (isExpired) {
          // Token expired — clear storage and redirect to login
          localStorage.removeItem('user');
          localStorage.removeItem('token');
        } else {
          setUser(JSON.parse(savedUser));
        }
      } catch {
        // Malformed token — clear it
        localStorage.removeItem('user');
        localStorage.removeItem('token');
      }
    }
    setLoading(false);
  }, []);

  // Prefetch the user's primary dashboard chunk after login
  useEffect(() => {
    if (!user) return;
    if (user.role === 'admin')    import('./components/AdminDashboard');
    if (user.role === 'vendor')   import('./components/VendorDashboard');
    if (user.role === 'employee') import('./components/EmployeeDashboard');
  }, [user]);

  const login = (user: User, token: string) => {
    localStorage.setItem('user', JSON.stringify(user));
    localStorage.setItem('token', token);
    setUser(user);
  };

  const logout = () => {
    localStorage.removeItem('user');
    localStorage.removeItem('token');
    // Keep remembered email so it pre-fills on next login
    setUser(null);
  };

  if (loading) return <PageSkeleton />;

  return (
    <Router>
      <PWAUpdateBanner />
      <Suspense fallback={<PageSkeleton />}>
        <Routes>
          <Route path="/login" element={!user ? <Auth onLogin={login} /> : <Navigate to="/" />} />
          <Route path="/" element={user ? <Layout user={user} onLogout={logout} /> : <Navigate to="/login" />}>
            <Route index element={
              user?.role === 'admin' ? <AdminDashboard initialTab="dashboard" /> :
              user?.role === 'vendor' ? <VendorDashboard initialTab="active" /> :
              <EmployeeDashboard />
            } />
            <Route path="menu" element={user?.role === 'admin' ? <AdminDashboard initialTab="menu" /> : <Navigate to="/" />} />
            <Route path="inventory" element={user?.role === 'admin' ? <AdminDashboard initialTab="inventory" /> : <Navigate to="/" />} />
            <Route path="orders" element={
              user?.role === 'admin' ? <AdminDashboard initialTab="reports" /> :
              user?.role === 'vendor' ? <VendorDashboard initialTab="history" /> :
              <Navigate to="/" />
            } />
            <Route path="saturday-menu" element={
              user?.role === 'vendor' ? <VendorDashboard initialTab="saturday-menu" /> :
              <Navigate to="/" />
            } />
            <Route path="reports" element={user?.role === 'admin' ? <AdminDashboard initialTab="reports" /> : <Navigate to="/" />} />
            <Route path="users" element={user?.role === 'admin' ? <UserManagement /> : <Navigate to="/" />} />
            <Route path="settings" element={user?.role === 'admin' ? <Settings /> : <Navigate to="/" />} />
          </Route>
        </Routes>
      </Suspense>
      <PWAInstallPrompt />
    </Router>
  );
}
