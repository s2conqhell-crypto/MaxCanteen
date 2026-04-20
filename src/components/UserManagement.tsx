import React, { useState, useEffect, useRef } from 'react';
import { User, Role } from '../types';
import { Shield, Trash2, UserPlus, Mail, Calendar, Key, X, Download, FileText, Upload, CheckCircle, AlertCircle, Users, ChevronDown } from 'lucide-react';
import { cn } from '../lib/utils';
import * as ExcelJS from 'exceljs';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export default function UserManagement() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isPasswordModalOpen, setIsPasswordModalOpen] = useState(false);
  const [isCsvModalOpen, setIsCsvModalOpen] = useState(false);
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [newUser, setNewUser] = useState({ name: '', email: '', password: '', role: 'employee' as Role });
  const [newPassword, setNewPassword] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [isImportingCSV, setIsImportingCSV] = useState(false);
  const [csvResult, setCsvResult] = useState<{ added: number; skipped: number; errors: string[] } | null>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchUsers();
    const interval = setInterval(fetchUsers, 30000);
    return () => clearInterval(interval);
  }, []);

  const fetchUsers = async () => {
    try {
      const res = await fetch('/api/users', {
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}`}
      });
      const data = await res.json();
      setUsers(data);
    } catch (err) {
      console.error('Failed to fetch users:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem("token")}`},
        body: JSON.stringify(newUser),
      });
      if (res.ok) {
        setIsCreateModalOpen(false);
        setNewUser({ name: '', email: '', password: '', role: 'employee' });
        setShowPassword(false);
        fetchUsers();
        setSuccessMessage('User created successfully');
        setTimeout(() => setSuccessMessage(null), 3000);
      } else {
        const data = await res.json();
        setFormError(data.error || 'Failed to create user');
      }
    } catch {
      setFormError('Network error. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    setFormError(null);
    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/users/${selectedUser.id}/password`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem("token")}`},
        body: JSON.stringify({ password: newPassword }),
      });
      if (res.ok) {
        setIsPasswordModalOpen(false);
        setNewPassword('');
        setSelectedUser(null);
        setSuccessMessage('Password updated successfully');
        setTimeout(() => setSuccessMessage(null), 3000);
      } else {
        const data = await res.json();
        setFormError(data.error || 'Failed to update password');
      }
    } catch {
      setFormError('Network error. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCSVImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsImportingCSV(true);
    setCsvResult(null);
    const formData = new FormData();
    formData.append('file', file);
    try {
      const res = await fetch('/api/users/import-csv', {
        method: 'POST',
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}`},
        body: formData,
      });
      const data = await res.json();
      if (res.ok) {
        setCsvResult({ added: data.added, skipped: data.skipped ?? 0, errors: data.errors ?? [] });
        fetchUsers();
      } else {
        setCsvResult({ added: 0, skipped: 0, errors: [data.error || 'Import failed'] });
      }
    } catch {
      setCsvResult({ added: 0, skipped: 0, errors: ['Network error. Please try again.'] });
    } finally {
      setIsImportingCSV(false);
      if (csvInputRef.current) csvInputRef.current.value = '';
    }
  };

  const handleUpdateRole = async (id: number, newRole: string) => {
    try {
      const res = await fetch(`/api/users/${id}/role`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem("token")}`},
        body: JSON.stringify({ role: newRole }),
      });
      if (res.ok) fetchUsers();
    } catch { alert('Failed to update role'); }
  };

  const handleDeleteUser = async (id: number) => {
    try {
      const res = await fetch(`/api/users/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}`},
      });
      if (res.ok) fetchUsers();
    } catch { alert('Failed to delete user'); }
  };

  const exportToExcel = async () => {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Users');
    worksheet.columns = [
      { header: 'ID', key: 'id', width: 10 },
      { header: 'Name', key: 'name', width: 25 },
      { header: 'Email', key: 'email', width: 30 },
      { header: 'Role', key: 'role', width: 15 },
      { header: 'Joined Date', key: 'created_at', width: 20 },
    ];
    worksheet.addRows(users.map(u => ({ ...u, created_at: new Date(u.created_at).toLocaleDateString() })));
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'canteen_users.xlsx';
    document.body.appendChild(a); a.click(); document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const exportToPDF = () => {
    const doc = new jsPDF();
    doc.text('Canteen Users Report', 14, 15);
    autoTable(doc, {
      startY: 20,
      head: [['ID', 'Name', 'Email', 'Role', 'Joined Date']],
      body: users.map(u => [u.id, u.name, u.email, u.role, new Date(u.created_at).toLocaleDateString()]),
    });
    doc.save('canteen_users.pdf');
  };

  if (loading) {
    return (
      <div className='space-y-8 pb-20'>
        <div className='flex flex-col gap-4'>
          <div>
            <h2 className='text-xs font-bold text-text-muted uppercase tracking-widest'>Administration</h2>
            <p className='text-2xl font-black text-text-main'>User Access</p>
          </div>
        </div>
        <div className='grid grid-cols-1 gap-4'>
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className='bg-white rounded-[2rem] p-6 border border-slate-100 shadow-sm animate-pulse'>
              <div className='flex justify-between items-start mb-4'>
                <div className='flex items-center gap-3'>
                  <div className='w-12 h-12 bg-slate-100 rounded-2xl' />
                  <div className='space-y-2'>
                    <div className='h-4 bg-slate-100 rounded w-32' />
                    <div className='h-3 bg-slate-50 rounded w-20' />
                  </div>
                </div>
                <div className='flex gap-1'>
                  <div className='w-10 h-10 bg-slate-100 rounded-xl' />
                  <div className='w-10 h-10 bg-slate-100 rounded-xl' />
                </div>
              </div>
              <div className='space-y-3'>
                <div className='h-8 bg-slate-50 rounded-xl' />
                <div className='h-6 bg-slate-50 rounded-xl w-1/2' />
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className='space-y-8 pb-20'>
      {/* Header */}
      <div className='flex flex-col gap-4'>
        <div>
          <h2 className='text-xs font-bold text-text-muted uppercase tracking-widest'>Administration</h2>
          <p className='text-2xl font-black text-text-main'>User Access</p>
        </div>
        {successMessage && (
          <div className='flex items-center gap-2 bg-green-50 border border-green-100 text-green-700 text-sm font-bold px-4 py-3 rounded-2xl'>
            <CheckCircle className='h-4 w-4 flex-shrink-0' />
            {successMessage}
          </div>
        )}
        <div className='flex flex-col gap-3'>
          <button onClick={() => { setFormError(null); setIsCreateModalOpen(true); }}
            className='w-full bg-primary text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-2 shadow-lg shadow-blue-100 active:scale-[0.98] transition-transform'>
            <UserPlus className='h-5 w-5' />
            Add New User
          </button>
          <button onClick={() => { setCsvResult(null); setIsCsvModalOpen(true); }}
            className='w-full bg-white border border-border-theme text-secondary py-4 rounded-2xl font-bold flex items-center justify-center gap-2 shadow-sm active:scale-[0.98] transition-transform'>
            <Upload className='h-5 w-5' />
            Import from CSV
          </button>
          <div className='flex gap-2'>
            <button onClick={exportToExcel} className='flex-1 flex items-center justify-center gap-2 bg-white border border-border-theme py-3 min-h-[48px] rounded-xl text-xs font-bold text-secondary shadow-sm'>
              <Download className='h-4 w-4' /> Excel
            </button>
            <button onClick={exportToPDF} className='flex-1 flex items-center justify-center gap-2 bg-white border border-border-theme py-3 min-h-[48px] rounded-xl text-xs font-bold text-secondary shadow-sm'>
              <FileText className='h-4 w-4' /> PDF
            </button>
          </div>
        </div>
      </div>

      {/* User list */}
      <div className='space-y-4'>
        <div className='flex items-center justify-between px-2'>
          <h3 className='text-sm font-bold text-text-main flex items-center gap-2'>
            <Shield className='h-4 w-4 text-primary' />
            System Users
          </h3>
          <span className='text-[10px] font-bold text-text-muted bg-slate-100 px-3 py-1 rounded-full'>{users.length} Total</span>
        </div>
        <div className='grid grid-cols-1 gap-4'>
          {users.map(user => (
            <div key={user.id} className='bg-white rounded-[2rem] p-6 border border-slate-100 shadow-sm'>
              <div className='flex justify-between items-start mb-4'>
                <div className='flex items-center gap-3'>
                  <div className='w-12 h-12 bg-gradient-to-br from-primary/10 to-primary/20 rounded-2xl flex items-center justify-center text-primary font-black text-lg'>
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className='font-black text-text-main'>{user.name}</p>
                    <p className='text-[10px] text-text-muted font-bold uppercase tracking-wider'>ID: #{user.id}</p>
                  </div>
                </div>
                <div className='flex gap-1'>
                  <button onClick={() => { setSelectedUser(user); setFormError(null); setIsPasswordModalOpen(true); }}
                    className='p-3 text-slate-400 hover:text-primary bg-slate-50 rounded-xl transition-all' title='Reset password'>
                    <Key className='h-4 w-4' />
                  </button>
                  <button onClick={() => setDeleteConfirmId(user.id)}
                    className='p-3 text-slate-400 hover:text-red-600 bg-slate-50 rounded-xl transition-all' title='Delete user'>
                    <Trash2 className='h-4 w-4' />
                  </button>
                </div>
              </div>
              <div className='space-y-3'>
                <div className='flex items-center gap-2 text-xs text-secondary font-medium bg-slate-50 p-2 rounded-xl'>
                  <Mail className='h-3.5 w-3.5 text-slate-400 flex-shrink-0' />
                  <span className='truncate'>{user.email}</span>
                </div>
                <div className='flex items-center justify-between pt-2'>
                  <div className='flex items-center gap-2 text-[10px] text-text-muted font-bold'>
                    <Calendar className='h-3.5 w-3.5' />
                    Joined {new Date(user.created_at).toLocaleDateString()}
                  </div>
                  <select value={user.role} onChange={(e) => handleUpdateRole(user.id, e.target.value)}
                    className={cn('text-[10px] font-black px-3 py-1.5 rounded-full border outline-none transition-all uppercase tracking-widest',
                      user.role === 'admin' ? 'bg-blue-50 text-primary border-blue-100' :
                      user.role === 'vendor' ? 'bg-purple-50 text-purple-600 border-purple-100' :
                      'bg-green-50 text-green-600 border-green-100')}>
                    <option value='employee'>Employee</option>
                    <option value='vendor'>Vendor</option>
                    <option value='admin'>Admin</option>
                  </select>
                </div>
              </div>
              {deleteConfirmId === user.id && (
                <div className='mt-3 p-3 bg-red-50 rounded-xl border border-red-100 flex items-center justify-between gap-3'>
                  <p className='text-xs font-bold text-red-700'>Delete this user?</p>
                  <div className='flex gap-2'>
                    <button onClick={() => setDeleteConfirmId(null)} className='px-3 py-1.5 text-xs font-bold rounded-lg bg-white border border-slate-200 text-slate-600'>Cancel</button>
                    <button onClick={() => { handleDeleteUser(user.id); setDeleteConfirmId(null); }} className='px-3 py-1.5 text-xs font-bold rounded-lg bg-red-500 text-white'>Delete</button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Add New User Modal */}
      {isCreateModalOpen && (
        <div className='fixed inset-0 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center z-50 sm:p-4'>
          <div className='bg-white rounded-t-[2rem] sm:rounded-3xl w-full max-w-md shadow-2xl relative flex flex-col'
               style={{ maxHeight: 'calc(100dvh - 80px - env(safe-area-inset-top, 0px))', marginBottom: 'calc(64px + env(safe-area-inset-bottom, 0px))' }}>
            <div className='sm:hidden w-10 h-1 bg-slate-200 rounded-full mx-auto mt-3 mb-1 flex-shrink-0' />
            {/* Modal header */}
            <div className='px-6 pt-5 pb-4 sm:px-8 sm:pt-8 flex-shrink-0 border-b border-slate-100'>
              <button onClick={() => { setIsCreateModalOpen(false); setFormError(null); }}
                className='absolute top-4 right-4 sm:top-6 sm:right-6 p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-all'>
                <X className='h-5 w-5' />
              </button>
              <div className='flex items-center gap-3 pr-10'>
                <div className='w-10 h-10 bg-primary/10 rounded-2xl flex items-center justify-center flex-shrink-0'>
                  <UserPlus className='h-5 w-5 text-primary' />
                </div>
                <div>
                  <h3 className='text-lg font-black text-slate-900'>Add New User</h3>
                  <p className='text-xs text-slate-400 font-medium'>Fill in the details below</p>
                </div>
              </div>
            </div>
            {/* Form body */}
            <div className='overflow-y-auto overscroll-contain flex-1 px-6 sm:px-8 py-5'>
              {formError && (
                <div className='flex items-center gap-2 bg-red-50 border border-red-100 text-red-700 text-sm font-medium px-4 py-3 rounded-xl mb-4'>
                  <AlertCircle className='h-4 w-4 flex-shrink-0' />{formError}
                </div>
              )}
              <form id='create-user-form' onSubmit={handleCreateUser} className='space-y-5'>
                <div className='space-y-1.5'>
                  <label className='block text-xs font-bold text-slate-500 uppercase tracking-wider'>Full Name</label>
                  <input type='text' required value={newUser.name} onChange={e => setNewUser({ ...newUser, name: e.target.value })}
                    className='w-full px-4 py-3 min-h-[48px] rounded-xl border border-slate-200 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all text-slate-900 placeholder:text-slate-300'
                    placeholder='e.g. Priya Sharma' />
                </div>
                <div className='space-y-1.5'>
                  <label className='block text-xs font-bold text-slate-500 uppercase tracking-wider'>Email Address</label>
                  <input type='email' required value={newUser.email} onChange={e => setNewUser({ ...newUser, email: e.target.value })}
                    className='w-full px-4 py-3 min-h-[48px] rounded-xl border border-slate-200 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all text-slate-900 placeholder:text-slate-300'
                    placeholder='priya@company.com' />
                </div>
                <div className='space-y-1.5'>
                  <label className='block text-xs font-bold text-slate-500 uppercase tracking-wider'>Initial Password</label>
                  <div className='relative'>
                    <input type={showPassword ? 'text' : 'password'} required minLength={6} value={newUser.password}
                      onChange={e => setNewUser({ ...newUser, password: e.target.value })}
                      className='w-full px-4 py-3 pr-16 min-h-[48px] rounded-xl border border-slate-200 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all text-slate-900 placeholder:text-slate-300'
                      placeholder='Min. 6 characters' />
                    <button type='button' onClick={() => setShowPassword(v => !v)}
                      className='absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-600 px-1 py-0.5'>
                      {showPassword ? 'Hide' : 'Show'}
                    </button>
                  </div>
                </div>
                <div className='space-y-1.5'>
                  <label className='block text-xs font-bold text-slate-500 uppercase tracking-wider'>Role</label>
                  <div className='relative'>
                    <select value={newUser.role} onChange={e => setNewUser({ ...newUser, role: e.target.value as Role })}
                      className='w-full appearance-none px-4 py-3 min-h-[48px] rounded-xl border border-slate-200 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all bg-white text-slate-900 pr-10'>
                      <option value='employee'>Employee</option>
                      <option value='vendor'>Vendor</option>
                      <option value='admin'>Admin</option>
                    </select>
                    <ChevronDown className='absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400 pointer-events-none' />
                  </div>
                  <p className='text-[11px] text-slate-400 font-medium pl-1'>
                    {newUser.role === 'admin' && 'Full access to all admin features'}
                    {newUser.role === 'vendor' && 'Can manage menu items and view orders'}
                    {newUser.role === 'employee' && 'Can browse menu and place orders'}
                  </p>
                </div>
              </form>
            </div>
            {/* Footer */}
            <div className='flex gap-3 px-6 py-4 sm:px-8 border-t border-slate-100 bg-white flex-shrink-0'>
              <button type='button' onClick={() => { setIsCreateModalOpen(false); setFormError(null); }}
                className='flex-1 px-4 py-3 min-h-[48px] rounded-xl border border-slate-200 font-bold text-slate-600 hover:bg-slate-50 transition-all'>Cancel</button>
              <button type='submit' form='create-user-form' disabled={isSubmitting}
                className='flex-1 px-4 py-3 min-h-[48px] rounded-xl bg-primary text-white font-bold shadow-lg shadow-blue-100 disabled:opacity-60 flex items-center justify-center gap-2 transition-all'>
                {isSubmitting ? <div className='h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin' /> : <UserPlus className='h-4 w-4' />}
                {isSubmitting ? 'Creating…' : 'Create User'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Password Modal */}
      {isPasswordModalOpen && selectedUser && (
        <div className='fixed inset-0 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center z-50 sm:p-4'>
          <div className='bg-white rounded-t-[2rem] sm:rounded-3xl w-full max-w-md shadow-2xl relative flex flex-col'
               style={{ maxHeight: 'calc(100dvh - 80px - env(safe-area-inset-top, 0px))', marginBottom: 'calc(64px + env(safe-area-inset-bottom, 0px))' }}>
            <div className='sm:hidden w-10 h-1 bg-slate-200 rounded-full mx-auto mt-3 mb-1 flex-shrink-0' />
            <div className='px-6 pt-5 pb-4 sm:px-8 sm:pt-8 flex-shrink-0 border-b border-slate-100'>
              <button onClick={() => { setIsPasswordModalOpen(false); setFormError(null); }}
                className='absolute top-4 right-4 sm:top-6 sm:right-6 p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-all'>
                <X className='h-5 w-5' />
              </button>
              <div className='flex items-center gap-3 pr-10'>
                <div className='w-10 h-10 bg-amber-50 rounded-2xl flex items-center justify-center flex-shrink-0'>
                  <Key className='h-5 w-5 text-amber-500' />
                </div>
                <div>
                  <h3 className='text-lg font-black text-slate-900'>Reset Password</h3>
                  <p className='text-xs text-slate-400 font-medium'>For <span className='font-bold text-slate-600'>{selectedUser.name}</span></p>
                </div>
              </div>
            </div>
            <div className='overflow-y-auto overscroll-contain flex-1 px-6 sm:px-8 py-5'>
              {formError && (
                <div className='flex items-center gap-2 bg-red-50 border border-red-100 text-red-700 text-sm font-medium px-4 py-3 rounded-xl mb-4'>
                  <AlertCircle className='h-4 w-4 flex-shrink-0' />{formError}
                </div>
              )}
              <form id='reset-password-form' onSubmit={handleUpdatePassword} className='space-y-5'>
                <div className='space-y-1.5'>
                  <label className='block text-xs font-bold text-slate-500 uppercase tracking-wider'>New Password</label>
                  <input type='password' required minLength={6} value={newPassword} onChange={e => setNewPassword(e.target.value)}
                    className='w-full px-4 py-3 min-h-[48px] rounded-xl border border-slate-200 focus:border-primary focus:ring-2 focus:ring-primary/20 outline-none transition-all text-slate-900 placeholder:text-slate-300'
                    placeholder='Min. 6 characters' autoFocus />
                </div>
              </form>
            </div>
            <div className='flex gap-3 px-6 py-4 sm:px-8 border-t border-slate-100 bg-white flex-shrink-0'>
              <button type='button' onClick={() => { setIsPasswordModalOpen(false); setFormError(null); }}
                className='flex-1 px-4 py-3 min-h-[48px] rounded-xl border border-slate-200 font-bold text-slate-600 hover:bg-slate-50 transition-all'>Cancel</button>
              <button type='submit' form='reset-password-form' disabled={isSubmitting}
                className='flex-1 px-4 py-3 min-h-[48px] rounded-xl bg-amber-500 text-white font-bold shadow-lg shadow-amber-100 disabled:opacity-60 flex items-center justify-center gap-2 transition-all'>
                {isSubmitting ? <div className='h-4 w-4 border-2 border-white/30 border-t-white rounded-full animate-spin' /> : <Key className='h-4 w-4' />}
                {isSubmitting ? 'Updating…' : 'Update Password'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CSV Import Modal */}
      {isCsvModalOpen && (
        <div className='fixed inset-0 bg-black/50 backdrop-blur-sm flex items-end sm:items-center justify-center z-50 sm:p-4'>
          <div className='bg-white rounded-t-[2rem] sm:rounded-3xl w-full max-w-md shadow-2xl relative flex flex-col'
               style={{ maxHeight: 'calc(100dvh - 80px - env(safe-area-inset-top, 0px))', marginBottom: 'calc(64px + env(safe-area-inset-bottom, 0px))' }}>
            <div className='sm:hidden w-10 h-1 bg-slate-200 rounded-full mx-auto mt-3 mb-1 flex-shrink-0' />
            <div className='px-6 pt-5 pb-4 sm:px-8 sm:pt-8 flex-shrink-0 border-b border-slate-100'>
              <button onClick={() => setIsCsvModalOpen(false)}
                className='absolute top-4 right-4 sm:top-6 sm:right-6 p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-all'>
                <X className='h-5 w-5' />
              </button>
              <div className='flex items-center gap-3 pr-10'>
                <div className='w-10 h-10 bg-emerald-50 rounded-2xl flex items-center justify-center flex-shrink-0'>
                  <Users className='h-5 w-5 text-emerald-600' />
                </div>
                <div>
                  <h3 className='text-lg font-black text-slate-900'>Import Users from CSV</h3>
                  <p className='text-xs text-slate-400 font-medium'>Bulk-create users in one go</p>
                </div>
              </div>
            </div>
            <div className='overflow-y-auto overscroll-contain flex-1 px-6 sm:px-8 py-5 space-y-5'>
              {/* Format guide */}
              <div className='bg-slate-50 rounded-2xl p-4 space-y-2'>
                <p className='text-xs font-black text-slate-600 uppercase tracking-wider'>Required CSV Format</p>
                <p className='text-[11px] text-slate-500 font-medium'>First row must be the header:</p>
                <code className='block text-[11px] bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-700 font-mono'>name,email,password,role</code>
                <p className='text-[11px] text-slate-500 font-medium'>Valid roles: <span className='font-bold text-slate-700'>employee</span>, <span className='font-bold text-slate-700'>vendor</span>, <span className='font-bold text-slate-700'>admin</span></p>
                <p className='text-[11px] text-slate-500 font-medium'>Example row:</p>
                <code className='block text-[11px] bg-white border border-slate-200 rounded-lg px-3 py-2 text-slate-700 font-mono'>Priya Sharma,priya@co.com,pass123,employee</code>
              </div>
              {/* Upload area or result */}
              {!csvResult ? (
                <label className={cn('flex flex-col items-center justify-center gap-3 border-2 border-dashed rounded-2xl p-8 cursor-pointer transition-all',
                  isImportingCSV ? 'border-slate-200 bg-slate-50 cursor-not-allowed' : 'border-slate-200 hover:border-primary hover:bg-primary/5')}>
                  {isImportingCSV ? (
                    <>
                      <div className='h-8 w-8 border-2 border-primary/30 border-t-primary rounded-full animate-spin' />
                      <p className='text-sm font-bold text-slate-500'>Importing users…</p>
                    </>
                  ) : (
                    <>
                      <div className='w-12 h-12 bg-primary/10 rounded-2xl flex items-center justify-center'>
                        <Upload className='h-6 w-6 text-primary' />
                      </div>
                      <div className='text-center'>
                        <p className='text-sm font-bold text-slate-700'>Click to select a CSV file</p>
                        <p className='text-xs text-slate-400 font-medium mt-1'>Max 2 MB</p>
                      </div>
                    </>
                  )}
                  <input ref={csvInputRef} type='file' accept='.csv,text/csv' className='hidden' onChange={handleCSVImport} disabled={isImportingCSV} />
                </label>
              ) : (
                <div className='space-y-3'>
                  <div className={cn('flex items-center gap-3 rounded-2xl p-4', csvResult.added > 0 ? 'bg-green-50 border border-green-100' : 'bg-slate-50 border border-slate-200')}>
                    <CheckCircle className={cn('h-5 w-5 flex-shrink-0', csvResult.added > 0 ? 'text-green-600' : 'text-slate-400')} />
                    <div>
                      <p className='text-sm font-black text-slate-800'>
                        {csvResult.added} user{csvResult.added !== 1 ? 's' : ''} imported
                        {csvResult.skipped > 0 && `, ${csvResult.skipped} skipped`}
                      </p>
                      {csvResult.added > 0 && <p className='text-xs text-slate-500 font-medium'>Users can now log in with their credentials</p>}
                    </div>
                  </div>
                  {csvResult.errors.length > 0 && (
                    <div className='bg-red-50 border border-red-100 rounded-2xl p-4 space-y-2'>
                      <div className='flex items-center gap-2'>
                        <AlertCircle className='h-4 w-4 text-red-500 flex-shrink-0' />
                        <p className='text-xs font-black text-red-700 uppercase tracking-wider'>{csvResult.errors.length} Error{csvResult.errors.length !== 1 ? 's' : ''}</p>
                      </div>
                      <ul className='space-y-1 max-h-32 overflow-y-auto'>
                        {csvResult.errors.map((err, i) => (
                          <li key={i} className='text-[11px] text-red-600 font-medium pl-2 border-l-2 border-red-200'>{err}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  <button onClick={() => setCsvResult(null)} className='w-full py-3 rounded-xl border border-slate-200 text-sm font-bold text-slate-600 hover:bg-slate-50 transition-all'>
                    Import Another File
                  </button>
                </div>
              )}
            </div>
            <div className='px-6 py-4 sm:px-8 border-t border-slate-100 bg-white flex-shrink-0'>
              <button onClick={() => setIsCsvModalOpen(false)} className='w-full px-4 py-3 min-h-[48px] rounded-xl bg-slate-900 text-white font-bold hover:bg-slate-800 transition-all'>Done</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

