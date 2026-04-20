import React, { useState, useEffect } from 'react';
import { Settings as SettingsIcon, Bell, Lock, Globe, Database } from 'lucide-react';
import { cn } from '../lib/utils';
import PushNotificationToggle from './PushNotificationToggle';

export default function Settings() {
  const [activeTab, setActiveTab] = useState('general');
  const [settings, setSettings] = useState({
    canteen_name: '',
    operating_hours: '',
    contact_email: '',
    currency_symbol: '',
    date_format: '',
    min_password_length: '',
    enable_notifications: 'false'
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const [dbStats, setDbStats] = useState<any>(null);

  useEffect(() => {
    fetchSettings();
  }, []);

  useEffect(() => {
    if (activeTab === 'database') {
      fetchDbStats();
    }
  }, [activeTab]);

  const fetchDbStats = async () => {
    try {
      const res = await fetch('/api/settings/db-stats', {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      const data = await res.json();
      setDbStats(data);
    } catch (err) {
      console.error('Failed to fetch DB stats');
    }
  };

  const handleExport = async () => {
    try {
      const res = await fetch('/api/settings/db-export', {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      const data = await res.json();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `canteen_backup_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      alert('Failed to export database');
    }
  };

  const fetchSettings = async () => {
    try {
      const res = await fetch('/api/settings', {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });
      const data = await res.json();
      setSettings(prev => ({ ...prev, ...data }));
    } catch (err) {
      console.error('Failed to fetch settings');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(settings)
      });
      if (res.ok) {
        setSaveStatus('success');
        setTimeout(() => setSaveStatus('idle'), 3000);
      } else {
        setSaveStatus('error');
        setTimeout(() => setSaveStatus('idle'), 3000);
      }
    } catch (err) {
      setSaveStatus('error');
      setTimeout(() => setSaveStatus('idle'), 3000);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return (
    <div className="p-8 flex items-center justify-center gap-3 text-text-muted">
      <div className="h-5 w-5 border-2 border-border-theme border-t-primary rounded-full animate-spin" />
      <span className="text-sm font-medium">Loading settings...</span>
    </div>
  );

  const tabs = [
    { id: 'general', label: 'General Settings', icon: SettingsIcon, description: "Manage your canteen's global configuration and preferences." },
    { id: 'notifications', label: 'Notifications', icon: Bell, description: "Configure how you receive system alerts and order updates." },
    { id: 'security', label: 'Security', icon: Lock, description: "Manage access controls, password policies, and session settings." },
    { id: 'localization', label: 'Localization', icon: Globe, description: "Set your preferred language, currency, and timezone." },
    { id: 'database', label: 'Database', icon: Database, description: "System maintenance, backups, and data management tools." },
  ];

  const activeTabData = tabs.find(t => t.id === activeTab) || tabs[0];

  const renderContent = () => {
    switch (activeTab) {
      case 'general':
        return (
          <div className="theme-card p-8">
            <h3 className="text-xl font-bold text-text-main mb-6">Canteen Profile</h3>
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="form-label">Canteen Name</label>
                  <input 
                    type="text" 
                    value={settings.canteen_name} 
                    onChange={e => setSettings({...settings, canteen_name: e.target.value})}
                    className="form-input" 
                  />
                </div>
                <div>
                  <label className="form-label">Operating Hours</label>
                  <input 
                    type="text" 
                    value={settings.operating_hours} 
                    onChange={e => setSettings({...settings, operating_hours: e.target.value})}
                    className="form-input" 
                  />
                </div>
              </div>
              <div>
                <label className="form-label">Contact Email</label>
                <input 
                  type="email" 
                  value={settings.contact_email} 
                  onChange={e => setSettings({...settings, contact_email: e.target.value})}
                  className="form-input" 
                />
              </div>
              <div className="pt-4">
                <button 
                  onClick={handleSave}
                  disabled={saving}
                  className="btn-primary"
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
                {saveStatus === 'success' && <p className="text-xs text-green-600 font-bold mt-2">✓ Saved successfully</p>}
                {saveStatus === 'error' && <p className="text-xs text-red-600 font-bold mt-2">✗ Failed to save</p>}
              </div>
            </div>
          </div>
        );
      case 'notifications':
        return (
          <div className="theme-card p-8">
            <h3 className="text-xl font-bold text-text-main mb-6">Notification Preferences</h3>
            <div className="space-y-6">
              {/* Push Notifications */}
              <PushNotificationToggle />

              <div className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl">
                <div>
                  <p className="font-bold text-text-main">System Notifications</p>
                  <p className="text-xs text-text-muted">Receive alerts about system updates and maintenance.</p>
                </div>
                <button 
                  onClick={() => setSettings({...settings, enable_notifications: settings.enable_notifications === 'true' ? 'false' : 'true'})}
                  aria-label={`${settings.enable_notifications === 'true' ? 'Disable' : 'Enable'} system notifications`}
                  aria-pressed={settings.enable_notifications === 'true'}
                  className={cn(
                    "w-12 h-6 rounded-full transition-all relative",
                    settings.enable_notifications === 'true' ? "bg-primary" : "bg-gray-300"
                  )}
                >
                  <div className={cn(
                    "absolute top-1 w-4 h-4 bg-white rounded-full transition-all",
                    settings.enable_notifications === 'true' ? "right-1" : "left-1"
                  )} />
                </button>
              </div>
              <div className="pt-4">
                <button 
                  onClick={handleSave}
                  disabled={saving}
                  className="btn-primary"
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
                {saveStatus === 'success' && <p className="text-xs text-green-600 font-bold mt-2">✓ Saved successfully</p>}
                {saveStatus === 'error' && <p className="text-xs text-red-600 font-bold mt-2">✗ Failed to save</p>}
              </div>
            </div>
          </div>
        );
      case 'security':
        return (
          <div className="theme-card p-8">
            <h3 className="text-xl font-bold text-text-main mb-6">Security Policies</h3>
            <div className="space-y-4">
              <div>
                <label className="form-label">Minimum Password Length</label>
                <input 
                  type="number" 
                  value={settings.min_password_length} 
                  onChange={e => setSettings({...settings, min_password_length: e.target.value})}
                  className="form-input" 
                />
              </div>
              <div className="pt-4">
                <button 
                  onClick={handleSave}
                  disabled={saving}
                  className="btn-primary"
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
                {saveStatus === 'success' && <p className="text-xs text-green-600 font-bold mt-2">✓ Saved successfully</p>}
                {saveStatus === 'error' && <p className="text-xs text-red-600 font-bold mt-2">✗ Failed to save</p>}
              </div>
            </div>
          </div>
        );
      case 'localization':
        return (
          <div className="theme-card p-8">
            <h3 className="text-xl font-bold text-text-main mb-6">Regional Settings</h3>
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="form-label">Currency Symbol</label>
                  <input 
                    type="text" 
                    value={settings.currency_symbol} 
                    onChange={e => setSettings({...settings, currency_symbol: e.target.value})}
                    className="form-input" 
                  />
                </div>
                <div>
                  <label className="form-label">Date Format</label>
                  <select 
                    value={settings.date_format} 
                    onChange={e => setSettings({...settings, date_format: e.target.value})}
                    className="form-input bg-white"
                  >
                    <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                    <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                    <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                  </select>
                </div>
              </div>
              <div className="pt-4">
                <button 
                  onClick={handleSave}
                  disabled={saving}
                  className="btn-primary"
                >
                  {saving ? 'Saving...' : 'Save Changes'}
                </button>
                {saveStatus === 'success' && <p className="text-xs text-green-600 font-bold mt-2">✓ Saved successfully</p>}
                {saveStatus === 'error' && <p className="text-xs text-red-600 font-bold mt-2">✗ Failed to save</p>}
              </div>
            </div>
          </div>
        );
      case 'database':
        return (
          <div className="space-y-6">
            <div className="theme-card p-8">
              <h3 className="text-xl font-bold text-text-main mb-6">Database Statistics</h3>
              {dbStats ? (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  {[
                    { label: 'Users', value: dbStats.users },
                    { label: 'Menu Items', value: dbStats.menu_items },
                    { label: 'Orders', value: dbStats.orders },
                    { label: 'Inv. Logs', value: dbStats.inventory_logs },
                  ].map((stat, i) => (
                    <div key={i} className="p-4 bg-slate-50 rounded-xl text-center">
                      <p className="section-label mb-1">{stat.label}</p>
                      <p className="text-2xl font-black text-primary">{stat.value}</p>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-text-muted">Loading statistics...</p>
              )}
            </div>

            <div className="theme-card p-8">
              <h3 className="text-xl font-bold text-text-main mb-2">Data Management</h3>
              <p className="text-sm text-text-muted mb-6">Backup your system data or perform maintenance tasks.</p>
              <div className="flex flex-wrap gap-4">
                <button 
                  onClick={handleExport}
                  className="btn-secondary flex items-center gap-2"
                >
                  <Database className="h-4 w-4" />
                  Export Backup (JSON)
                </button>
              </div>
            </div>
          </div>
        );
      default:
        return (
          <div className="theme-card p-12 text-center">
            <div className="w-16 h-16 bg-gray-50 rounded-full flex items-center justify-center mx-auto mb-4">
              <activeTabData.icon className="h-8 w-8 text-text-muted" />
            </div>
            <h3 className="text-lg font-bold text-text-main mb-2">{activeTabData.label} coming soon</h3>
            <p className="text-sm text-text-muted max-w-xs mx-auto">
              We're working on bringing more advanced {activeTabData.label.toLowerCase()} controls to your dashboard.
            </p>
          </div>
        );
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-sm font-bold text-text-muted uppercase tracking-widest">Configuration</h2>
        <p className="text-2xl font-black text-text-main">System Settings</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
        <div className="md:col-span-1 space-y-4">
          <div className="theme-card p-5 md:p-6 bg-primary text-white transition-all">
            <activeTabData.icon className="h-7 w-7 mb-3 opacity-80" />
            <h3 className="text-base font-bold">{activeTabData.label}</h3>
            <p className="text-sm opacity-80 mt-1">{activeTabData.description}</p>
          </div>

          <nav className="grid grid-cols-2 md:grid-cols-1 gap-1">
            {tabs.map((item) => (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={cn(
                  "flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-bold transition-all text-left",
                  activeTab === item.id
                    ? "bg-white text-primary shadow-sm border border-border-theme"
                    : "text-secondary hover:bg-gray-50 hover:text-primary"
                )}
              >
                <item.icon className="h-4 w-4 flex-shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            ))}
          </nav>
        </div>

        <div className="md:col-span-2 space-y-6">
          {renderContent()}
        </div>
      </div>
    </div>
  );
}
