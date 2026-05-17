import React, { useState, useEffect } from 'react';
import { 
  getAccounts, 
  createAccount, 
  updateAccount, 
  deleteAccount 
} from '../services/api';
import { 
  User, 
  Building2, 
  Plus, 
  Trash2, 
  Edit2, 
  Save, 
  X, 
  Tag, 
  Hash,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  UserPlus
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

const CLASSIFICATIONS = [
  { value: 'person', label: 'Person', icon: User, color: 'bg-blue-100 text-blue-600' },
  { value: 'merchant', label: 'Merchant', icon: Building2, color: 'bg-emerald-100 text-emerald-600' },
  { value: 'bank', label: 'Bank', icon: Hash, color: 'bg-purple-100 text-purple-600' },
  { value: 'other', label: 'Other', icon: Tag, color: 'bg-slate-100 text-slate-600' },
];

const COLORS = [
  '#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#6366f1', '#ec4899', '#f43f5e', '#06b6d4'
];

export default function Accounts() {
  const [accounts, setAccounts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    type: 'Checking',
    balance: 0,
    currency: 'USD',
    color: '#3b82f6',
    account_number: '',
    classification: 'person',
    icon: 'User'
  });
  const [message, setMessage] = useState('');

  useEffect(() => {
    fetchAccounts();
  }, []);

  const fetchAccounts = async () => {
    try {
      const res = await getAccounts();
      setAccounts(res.data);
    } catch (err) {
      console.error('Failed to fetch accounts', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await updateAccount(editingId, formData);
        setMessage('Account updated successfully!');
      } else {
        await createAccount(formData);
        setMessage('New account registered!');
      }
      fetchAccounts();
      setModalOpen(false);
      resetForm();
      setTimeout(() => setMessage(''), 3000);
    } catch (err) {
      console.error('Failed to save account', err);
    }
  };

  const handleEdit = (acc: any) => {
    setEditingId(acc.id);
    setFormData({
      name: acc.name,
      type: acc.type,
      balance: acc.balance,
      currency: acc.currency,
      color: acc.color,
      account_number: acc.account_number || '',
      classification: acc.classification || 'person',
      icon: acc.icon || 'User'
    });
    setModalOpen(true);
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Are you sure? This will hide transactions from this account if not updated.')) return;
    try {
      await deleteAccount(id);
      fetchAccounts();
    } catch (err) {
      console.error('Failed to delete account', err);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setFormData({
      name: '',
      type: 'Checking',
      balance: 0,
      currency: 'USD',
      color: '#3b82f6',
      account_number: '',
      classification: 'person',
      icon: 'User'
    });
  };

  if (loading) {
    return <div className="flex items-center justify-center min-h-[400px]">Loading...</div>;
  }

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-black tracking-tighter uppercase italic">Account Management</h1>
          <p className="text-slate-500">Register and manage people, merchants, and bank entities.</p>
        </div>
        <button 
          onClick={() => { resetForm(); setModalOpen(true); }}
          className="bg-blue-900 text-white px-6 py-3 rounded-2xl font-bold flex items-center gap-2 shadow-xl shadow-blue-900/20 hover:scale-105 transition-transform"
        >
          <UserPlus className="w-5 h-5" />
          Register New Account
        </button>
      </div>

      <AnimatePresence>
        {message && (
          <motion.div 
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="bg-emerald-50 text-emerald-700 p-4 rounded-2xl flex items-center gap-3 font-bold border border-emerald-100"
          >
            <CheckCircle2 className="w-5 h-5" />
            {message}
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {accounts.map(acc => {
          const classification = CLASSIFICATIONS.find(c => c.value === acc.classification) || CLASSIFICATIONS[0];
          const ClassificationIcon = classification.icon;
          
          return (
            <motion.div 
              layout
              key={acc.id}
              className="bg-white border rounded-3xl p-6 shadow-sm hover:shadow-md transition-shadow relative overflow-hidden group"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-slate-50 rounded-bl-full -mr-16 -mt-16 group-hover:scale-110 transition-transform duration-500" />
              
              <div className="relative z-10 space-y-6">
                <div className="flex items-start justify-between">
                  <div className={`p-4 rounded-2xl ${classification.color} shadow-sm ring-4 ring-white`}>
                    <ClassificationIcon className="w-6 h-6" />
                  </div>
                  <div className="flex gap-1">
                    <button onClick={() => handleEdit(acc)} className="p-2 text-slate-400 hover:text-blue-600 transition-colors"><Edit2 className="w-4 h-4" /></button>
                    <button onClick={() => handleDelete(acc.id)} className="p-2 text-slate-400 hover:text-rose-600 transition-colors"><Trash2 className="w-4 h-4" /></button>
                  </div>
                </div>

                <div>
                  <h3 className="text-xl font-bold text-slate-900 line-clamp-1">{acc.name}</h3>
                  <div className="flex items-center gap-2 mt-1">
                    <span className="text-xs font-bold uppercase tracking-widest text-slate-400">{acc.classification || 'person'}</span>
                    <span className="text-slate-300">•</span>
                    <span className="text-xs font-bold text-slate-500">{acc.type}</span>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-4 border-t border-slate-50">
                  <div className="space-y-1">
                    <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Balance</p>
                    <p className="text-lg font-black text-slate-900">${acc.balance.toLocaleString()}</p>
                  </div>
                  <div 
                    className="w-10 h-10 rounded-full border-4 border-white shadow-sm"
                    style={{ backgroundColor: acc.color }}
                  />
                </div>

                {acc.account_number && (
                  <div className="bg-slate-50 rounded-xl p-3 flex items-center gap-2">
                    <Hash className="w-3 h-3 text-slate-400" />
                    <span className="text-xs font-mono font-bold text-slate-500">{acc.account_number}</span>
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>

      <AnimatePresence>
        {modalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setModalOpen(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative bg-white w-full max-w-xl rounded-3xl overflow-hidden shadow-2xl"
            >
              <div className="p-6 border-b flex items-center justify-between">
                <h2 className="text-xl font-bold italic uppercase tracking-tighter">
                  {editingId ? 'Edit Account' : 'Register New Account'}
                </h2>
                <button onClick={() => setModalOpen(false)} className="p-2 hover:bg-slate-100 rounded-full"><X className="w-6 h-6" /></button>
              </div>

              <form onSubmit={handleSubmit} className="p-8 space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Account Name / Identity</label>
                  <input 
                    required
                    className="w-full px-5 py-3 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-900 font-bold text-slate-900"
                    placeholder="e.g. John Doe, Amazon, Chase Bank"
                    value={formData.name}
                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                  />
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Classification (Character)</label>
                    <select 
                      className="w-full px-5 py-3 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-900 font-bold text-slate-900"
                      value={formData.classification}
                      onChange={(e) => setFormData({...formData, classification: e.target.value})}
                    >
                      {CLASSIFICATIONS.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Account Type</label>
                    <select 
                      className="w-full px-5 py-3 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-900 font-bold text-slate-900"
                      value={formData.type}
                      onChange={(e) => setFormData({...formData, type: e.target.value})}
                    >
                      <option>Personal</option>
                      <option>Business</option>
                      <option>Checking</option>
                      <option>Savings</option>
                      <option>Credit</option>
                      <option>Vendor</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Account Number / ID</label>
                    <input 
                      className="w-full px-5 py-3 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-900 font-bold text-slate-900"
                      placeholder="XXXX-XXXX-XXXX"
                      value={formData.account_number}
                      onChange={(e) => setFormData({...formData, account_number: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Initial Balance</label>
                    <input 
                      type="number"
                      className="w-full px-5 py-3 bg-slate-50 border-none rounded-2xl focus:ring-2 focus:ring-blue-900 font-bold text-slate-900"
                      value={formData.balance}
                      onChange={(e) => setFormData({...formData, balance: parseFloat(e.target.value)})}
                    />
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Personalized Color</label>
                    <input 
                      type="color" 
                      className="w-8 h-8 rounded-lg cursor-pointer border-none bg-transparent"
                      value={formData.color}
                      onChange={(e) => setFormData({...formData, color: e.target.value})}
                    />
                  </div>
                  <div className="flex flex-wrap gap-3">
                    {COLORS.map(c => (
                      <button 
                        key={c}
                        type="button"
                        onClick={() => setFormData({...formData, color: c})}
                        className={`w-10 h-10 rounded-xl transition-all shadow-sm ${formData.color === c ? 'ring-4 ring-blue-900 ring-offset-2 scale-110' : 'hover:scale-105'}`}
                        style={{ backgroundColor: c }}
                      />
                    ))}
                  </div>
                </div>

                <button 
                  type="submit"
                  className="w-full py-4 bg-blue-900 text-white rounded-2xl font-black text-lg shadow-xl shadow-blue-900/20 mt-4 active:scale-95 transition-transform"
                >
                  {editingId ? 'SAVE CHANGES' : 'REGISTER ACCOUNT'}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
