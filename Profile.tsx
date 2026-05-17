import React, { useState, useEffect, useRef } from 'react';
import { 
  getUserProfile, 
  updateUserProfile, 
  changePassword as changePasswordApi, 
  uploadAvatar as uploadAvatarApi, 
  deleteAvatar, 
  deactivateUserAccount as deactivateAccountApi, 
  deleteUserAccount as deleteAccountApi,
  logout
} from '../services/api';
import { 
  User, 
  Mail, 
  Lock, 
  Camera, 
  Trash2, 
  ShieldOff, 
  Save, 
  X,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

export default function Profile() {
  const [user, setUser] = useState<any>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [showDeactivateConfirm, setShowDeactivateConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchProfile();
  }, []);

  const fetchProfile = async () => {
    try {
      const response = await getUserProfile();
      setUser(response.data);
      setName(response.data.name || response.data.username);
      setEmail(response.data.email);
    } catch (err) {
      setError('Failed to load profile');
    }
  };

  const updateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateUserProfile({ username: user.username, name, email });
      setMessage('Profile updated successfully!');
      setTimeout(() => setMessage(''), 3000);
      const updatedUser = { ...user, name, email };
      setUser(updatedUser);
      // Removed manual localStorage update, using Zustand in the future or letting persist handle it
    } catch (err) {
      setError('Update failed');
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    if (newPassword.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }
    try {
      await changePasswordApi({ currentPassword, newPassword });
      setMessage('Password changed successfully!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setTimeout(() => setMessage(''), 3000);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Password change failed');
    }
  };

  const uploadAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    const formData = new FormData();
    formData.append('avatar', file);
    
    try {
      const response = await uploadAvatarApi(formData);
      const updatedUser = { ...user, avatar_url: response.data.avatar_url };
      setUser(updatedUser);
      localStorage.setItem('user', JSON.stringify(updatedUser));
      setMessage('Avatar updated!');
      setTimeout(() => setMessage(''), 3000);
    } catch (err) {
      setError('Upload failed');
    }
  };

  const removeAvatar = async () => {
    try {
      await deleteAvatar();
      const updatedUser = { ...user, avatar_url: null };
      setUser(updatedUser);
      localStorage.setItem('user', JSON.stringify(updatedUser));
      setMessage('Avatar removed');
      setTimeout(() => setMessage(''), 3000);
    } catch (err) {
      setError('Failed to remove avatar');
    }
  };

  const deactivateAccount = async () => {
    try {
      await deactivateAccountApi();
      logout();
    } catch (err) {
      setError('Deactivation failed');
    }
  };

  const deleteAccount = async () => {
    try {
      await deleteAccountApi();
      logout();
    } catch (err) {
      setError('Deletion failed');
    }
  };

  if (!user && !error) {
    return (
      <div className="max-w-4xl mx-auto p-6 space-y-8 animate-pulse">
        <div className="h-10 w-48 bg-slate-100 rounded-xl" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          <div className="lg:col-span-2 space-y-8">
            <div className="h-64 bg-slate-100 rounded-3xl" />
            <div className="h-64 bg-slate-100 rounded-3xl" />
          </div>
          <div className="h-96 bg-slate-100 rounded-3xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-6 space-y-8">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold text-slate-900 flex items-center gap-3">
          <span className="p-2 bg-cm-primary/10 rounded-2xl text-cm-primary">
            <User className="w-8 h-8" />
          </span>
          My Profile
        </h1>
      </div>
      
      <AnimatePresence>
        {message && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="bg-emerald-50 border border-emerald-100 text-emerald-700 p-4 rounded-2xl flex items-center gap-3 font-bold text-sm shadow-sm"
          >
            <CheckCircle2 className="w-5 h-5" />
            {message}
          </motion.div>
        )}
        {error && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="bg-rose-50 border border-rose-100 text-rose-700 p-4 rounded-2xl flex items-center gap-3 font-bold text-sm shadow-sm"
          >
            <AlertTriangle className="w-5 h-5" />
            {error}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-8">
          {/* Avatar Section */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-100 bg-slate-50/50">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Camera className="w-5 h-5 text-cm-primary" />
                Profile Photo
              </h2>
            </div>
            <div className="p-8">
              <div className="flex flex-col md:flex-row items-center gap-8">
                <div className="relative group">
                  {user?.avatar_url ? (
                    <img src={user.avatar_url} alt="Avatar" className="w-32 h-32 rounded-full object-cover border-4 border-white shadow-xl ring-2 ring-cm-primary" />
                  ) : (
                    <div className="w-32 h-32 rounded-full bg-cm-primary flex items-center justify-center text-white text-4xl font-bold shadow-xl">
                      {user?.name?.charAt(0).toUpperCase() || user?.username?.charAt(0).toUpperCase() || '👤'}
                    </div>
                  )}
                </div>
                <div className="space-y-4 flex-1 text-center md:text-left">
                  <div className="flex flex-wrap justify-center md:justify-start gap-3">
                    <button 
                      onClick={() => fileInputRef.current?.click()} 
                      className="bg-cm-primary text-white px-6 py-2.5 rounded-2xl font-bold hover:bg-cm-secondary shadow-lg shadow-cm-primary/20 transition-all active:scale-[0.98] flex items-center gap-2"
                    >
                      <Camera className="w-4 h-4" />
                      Upload Photo
                    </button>
                    {user?.avatar_url && (
                      <button 
                        onClick={removeAvatar} 
                        className="bg-rose-50 text-rose-600 px-6 py-2.5 rounded-2xl font-bold hover:bg-rose-600 hover:text-white transition-all flex items-center gap-2"
                      >
                        <Trash2 className="w-4 h-4" />
                        Remove
                      </button>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 font-medium">JPEG, PNG or GIF up to 5MB. A square image works best.</p>
                  <input ref={fileInputRef} type="file" accept="image/*" onChange={uploadAvatar} className="hidden" />
                </div>
              </div>
            </div>
          </div>

          {/* Profile Info Section */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-100 bg-slate-50/50">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <User className="w-5 h-5 text-cm-primary" />
                Personal Information
              </h2>
            </div>
            <div className="p-8">
              <form onSubmit={updateProfile} className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest pl-1">Full Name</label>
                    <div className="relative">
                      <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                      <input 
                        type="text" 
                        value={name} 
                        onChange={(e) => setName(e.target.value)} 
                        className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-cm-primary/10 focus:border-cm-primary transition-all font-medium text-slate-900" 
                        required 
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest pl-1">Email Address</label>
                    <div className="relative">
                      <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                      <input 
                        type="email" 
                        value={email} 
                        onChange={(e) => setEmail(e.target.value)} 
                        className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-cm-primary/10 focus:border-cm-primary transition-all font-medium text-slate-900" 
                        required 
                      />
                    </div>
                  </div>
                </div>
                <button 
                  type="submit" 
                  className="bg-cm-primary text-white px-8 py-3 rounded-2xl font-bold hover:bg-cm-secondary shadow-lg shadow-cm-primary/20 transition-all flex items-center gap-2"
                >
                  <Save className="w-4 h-4" />
                  Save Changes
                </button>
              </form>
            </div>
          </div>

          {/* Change Password Section */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-6 border-b border-slate-100 bg-slate-50/50">
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Lock className="w-5 h-5 text-cm-primary" />
                Security & Password
              </h2>
            </div>
            <div className="p-8">
              <form onSubmit={changePassword} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest pl-1">Current Password</label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                    <input 
                      type="password" 
                      value={currentPassword} 
                      onChange={(e) => setCurrentPassword(e.target.value)} 
                      className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-cm-primary/10 focus:border-cm-primary transition-all font-medium text-slate-900" 
                      required 
                      placeholder="••••••••"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest pl-1">New Password</label>
                    <div className="relative">
                      <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                      <input 
                        type="password" 
                        value={newPassword} 
                        onChange={(e) => setNewPassword(e.target.value)} 
                        className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-cm-primary/10 focus:border-cm-primary transition-all font-medium text-slate-900" 
                        required 
                        placeholder="••••••••"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest pl-1">Confirm New Password</label>
                    <div className="relative">
                      <ShieldOff className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                      <input 
                        type="password" 
                        value={confirmPassword} 
                        onChange={(e) => setConfirmPassword(e.target.value)} 
                        className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-2xl focus:ring-4 focus:ring-cm-primary/10 focus:border-cm-primary transition-all font-medium text-slate-900" 
                        required 
                        placeholder="••••••••"
                      />
                    </div>
                  </div>
                </div>
                <button 
                  type="submit" 
                  className="bg-slate-900 text-white px-8 py-3 rounded-2xl font-bold hover:bg-slate-800 transition-all shadow-xl"
                >
                  Update Password
                </button>
              </form>
            </div>
          </div>
        </div>

        {/* Account Management Section */}
        <div className="space-y-8">
          <div className="bg-rose-50/30 rounded-3xl border border-rose-100 p-6 space-y-6">
            <h2 className="text-lg font-bold text-rose-600 flex items-center gap-2">
              <AlertTriangle className="w-5 h-5" />
              Account Management
            </h2>
            
            {/* Deactivate Account */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-rose-100 space-y-3">
              <h3 className="font-bold text-slate-900 text-sm">Temporarily Deactivate Account</h3>
              <p className="text-xs text-slate-500">Your data will be saved. You can reactivate by logging in again at any time.</p>
              {showDeactivateConfirm ? (
                <div className="flex gap-3 pt-2">
                  <button onClick={deactivateAccount} className="flex-1 bg-orange-500 text-white py-2.5 rounded-xl font-bold text-xs shadow-lg shadow-orange-500/20 active:scale-95 transition-all">Confirm</button>
                  <button onClick={() => setShowDeactivateConfirm(false)} className="flex-1 bg-slate-100 text-slate-600 py-2.5 rounded-xl font-bold text-xs ring-1 ring-slate-200">Cancel</button>
                </div>
              ) : (
                <button 
                  onClick={() => setShowDeactivateConfirm(true)} 
                  className="w-full py-3 border-2 border-orange-200 text-orange-600 rounded-xl font-bold text-sm hover:bg-orange-50 transition-all flex items-center justify-center gap-2"
                >
                  <ShieldOff className="w-4 h-4" />
                  Deactivate Account
                </button>
              )}
            </div>

            {/* Delete Account Permanently */}
            <div className="bg-white p-6 rounded-2xl shadow-sm border border-rose-100 space-y-3">
              <h3 className="font-bold text-rose-600 text-sm">Permanently Delete Account</h3>
              <p className="text-xs text-slate-500">⚠️ This action cannot be undone. All your transactions, receipts, and data will be permanently deleted.</p>
              {showDeleteConfirm ? (
                <div className="flex gap-3 pt-2">
                  <button onClick={deleteAccount} className="flex-1 bg-rose-600 text-white py-2.5 rounded-xl font-bold text-xs shadow-lg shadow-rose-600/20 active:scale-95 transition-all">DESTRUCTIVE DELETE</button>
                  <button onClick={() => setShowDeleteConfirm(false)} className="flex-1 bg-slate-100 text-slate-600 py-2.5 rounded-xl font-bold text-xs ring-1 ring-slate-200">Wait, No!</button>
                </div>
              ) : (
                <button 
                  onClick={() => setShowDeleteConfirm(true)} 
                  className="w-full py-3 bg-rose-600 text-white rounded-xl font-bold text-sm hover:bg-rose-700 transition-all shadow-lg shadow-rose-600/20 flex items-center justify-center gap-2"
                >
                  <Trash2 className="w-4 h-4" />
                  Delete Account Forever
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
