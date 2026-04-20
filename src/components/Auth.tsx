import React, { useState, useEffect } from 'react';
import { User } from '../types';
import { Coffee, LogIn } from 'lucide-react';

interface AuthProps {
  onLogin: (user: User, token: string) => void;
}

const REMEMBERED_EMAIL_KEY = 'canteen_remembered_email';

export default function Auth({ onLogin }: AuthProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Pre-fill email if previously remembered
  useEffect(() => {
    const savedEmail = localStorage.getItem(REMEMBERED_EMAIL_KEY);
    if (savedEmail) {
      setEmail(savedEmail);
      setRememberMe(true);
    }
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password, rememberMe }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Something went wrong');

      // Save or clear remembered email (never store the password)
      if (rememberMe) {
        localStorage.setItem(REMEMBERED_EMAIL_KEY, email);
      } else {
        localStorage.removeItem(REMEMBERED_EMAIL_KEY);
      }

      onLogin(data.user, data.token);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg-base flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-2xl overflow-hidden border border-border-theme">
        <div className="p-8 sm:p-10">
          <div className="flex flex-col items-center mb-8">
            <div className="bg-primary p-3.5 rounded-2xl mb-5 shadow-lg shadow-blue-100">
              <Coffee className="h-8 w-8 text-white" />
            </div>
            <h1 className="text-2xl font-black text-text-main tracking-tight">Max Canteen</h1>
            <p className="text-text-muted mt-2 text-center text-sm font-medium">
              Welcome back! Please login to your account.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="email" className="form-label">Email Address</label>
              <input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="form-input"
                placeholder="name@company.com"
                autoComplete="email"
              />
            </div>

            <div>
              <label htmlFor="password" className="form-label">Password</label>
              <input
                id="password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="form-input"
                placeholder="••••••••"
                autoComplete={rememberMe ? 'current-password' : 'off'}
              />
            </div>

            {/* Remember Me */}
            <label className="flex items-center gap-3 cursor-pointer select-none group py-1 min-h-[44px]">
              <div className="relative flex-shrink-0">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="sr-only"
                  aria-label="Remember me for 30 days"
                />
                <div className={`w-11 h-6 rounded-full transition-colors duration-200 ${rememberMe ? 'bg-primary' : 'bg-slate-200'}`}>
                  <div className={`absolute top-0.5 left-0.5 w-5 h-5 bg-white rounded-full shadow transition-transform duration-200 ${rememberMe ? 'translate-x-5' : 'translate-x-0'}`} />
                </div>
              </div>
              <div>
                <p className="text-sm font-bold text-text-main">Remember me</p>
                <p className="text-xs text-text-muted">Stay logged in for 30 days</p>
              </div>
            </label>

            {error && (
              <div role="alert" className="p-4 rounded-xl text-sm font-semibold text-center bg-red-50 text-red-700 border border-red-100">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-primary w-full py-4 min-h-[52px] rounded-xl shadow-lg shadow-blue-100 mt-2"
            >
              {loading ? (
                <>
                  <div className="h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Logging in...
                </>
              ) : (
                <>
                  Login
                  <LogIn className="h-5 w-5" />
                </>
              )}
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-border-theme text-center">
            <p className="text-text-muted text-xs font-medium">
              Only administrators can create new accounts.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
