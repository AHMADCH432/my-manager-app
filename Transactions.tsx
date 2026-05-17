import React, { useState, useEffect } from 'react';
import { 
  Search, Filter, ChevronDown, Download, Upload, Trash2, Edit3, 
  Split, MoreVertical, ChevronLeft, ChevronRight, X, Plus, Save, Loader2
} from 'lucide-react';
import api, { updateTransaction, deleteTransaction, getAccounts, getCategories, createTransaction } from '../services/api';
import { motion, AnimatePresence } from 'motion/react';

export default function Transactions() {
  const [transactions, setTransactions] = useState<any[]>([]);
  const [accounts, setAccounts] = useState<any[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [filterAccountId, setFilterAccountId] = useState<string>('all');
  const [filterCategoryId, setFilterCategoryId] = useState<string>('all');
  const [selectedTransactions, setSelectedTransactions] = useState<number[]>([]);
  
  // Modal states
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isClassifyModalOpen, setIsClassifyModalOpen] = useState(false);
  const [classifyingEntity, setClassifyingEntity] = useState('');
  const [editingTransaction, setEditingTransaction] = useState<any>(null);
  const [saving, setSaving] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [formData, setFormData] = useState({
    accountId: '',
    categoryId: '',
    amount: 0,
    type: 'expense',
    date: new Date().toISOString().split('T')[0],
    merchant: '',
    notes: '',
    location: '',
    tags: [] as string[]
  });
  const [newTag, setNewTag] = useState('');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [transRes, accRes, catRes] = await Promise.all([
        api.get('/transactions'),
        getAccounts(),
        getCategories()
      ]);
      setTransactions(transRes.data);
      setAccounts(accRes.data);
      setCategories(Array.isArray(catRes.data) ? catRes.data : []);
    } catch (error) {
      console.error('Error fetching transactions:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (t: any) => {
    setEditingTransaction(t);
    setFormData({
      accountId: t.accountId,
      categoryId: t.categoryId,
      amount: t.amount,
      type: t.type,
      date: t.date,
      merchant: t.merchant || '',
      notes: t.notes || '',
      location: t.location || '',
      tags: t.tags || []
    });
    setIsEditModalOpen(true);
  };

  const handleSuggestTags = async () => {
    if (!formData.merchant) return;
    setSuggesting(true);
    try {
      const res = await api.post('/ai/suggest-tags', { merchant: formData.merchant, notes: formData.notes });
      const suggestions = res.data as string[];
      // Filter out tags already present
      const uniqueNewTags = suggestions.filter(t => !formData.tags.includes(t));
      setFormData(prev => ({ ...prev, tags: [...prev.tags, ...uniqueNewTags] }));
    } catch (err) {
      console.error('Tag suggestion failed');
    } finally {
      setSuggesting(false);
    }
  };

  const addTag = () => {
    if (newTag && !formData.tags.includes(newTag)) {
      setFormData(prev => ({ ...prev, tags: [...prev.tags, newTag] }));
      setNewTag('');
    }
  };

  const removeTag = (tagToRemove: string) => {
    setFormData(prev => ({ ...prev, tags: prev.tags.filter(t => t !== tagToRemove) }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (isEditModalOpen && editingTransaction) {
        await updateTransaction(editingTransaction.id, formData);
      } else {
        await createTransaction(formData);
      }
      setIsEditModalOpen(false);
      setIsCreateModalOpen(false);
      fetchData();
    } catch (err) {
      alert('Failed to save transaction');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this transaction?')) return;
    try {
      await deleteTransaction(id);
      fetchData();
    } catch (err) {
      alert('Failed to delete');
    }
  };

  const toggleSelect = (id: number) => {
    setSelectedTransactions(prev => 
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const filteredTransactions = transactions.filter(t => {
    const matchesSearch = t.merchant?.toLowerCase().includes(search.toLowerCase()) ||
                         t.categoryName?.toLowerCase().includes(search.toLowerCase()) ||
                         t.notes?.toLowerCase().includes(search.toLowerCase());
    
    const matchesAccount = filterAccountId === 'all' || t.accountId.toString() === filterAccountId;
    const matchesCategory = filterCategoryId === 'all' || t.categoryId.toString() === filterCategoryId;
    
    return matchesSearch && matchesAccount && matchesCategory;
  });

  const handleClassify = (entity: string) => {
    setClassifyingEntity(entity);
    setIsClassifyModalOpen(true);
  };

  const confirmClassification = async (classification: string) => {
    try {
      // Find if this entity already has an account
      const existingAccount = accounts.find(a => a.name.toLowerCase() === classifyingEntity.toLowerCase());
      if (existingAccount) {
        await api.put(`/accounts/${existingAccount.id}`, {
          ...existingAccount,
          classification: classification
        });
      } else {
        // Create a new account for this entity
        await api.post('/accounts', {
          name: classifyingEntity,
          type: 'Vendor',
          balance: 0,
          classification: classification,
          color: '#6366f1'
        });
      }
      setIsClassifyModalOpen(false);
      fetchData();
      alert(`Classified ${classifyingEntity} as ${classification}`);
    } catch (err) {
      alert('Failed to classify entity');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Transactions</h1>
          <p className="text-slate-500">Manage, filter and organize your spending history.</p>
        </div>
        <div className="flex items-center gap-3">
          <button 
            onClick={() => {
              setFormData({
                accountId: accounts[0]?.id || '',
                categoryId: categories[0]?.id || '',
                amount: 0,
                type: 'expense',
                date: new Date().toISOString().split('T')[0],
                merchant: '',
                notes: '',
                location: '',
                tags: []
              });
              setIsCreateModalOpen(true);
            }}
            className="flex items-center px-4 py-2 bg-emerald-600 text-white rounded-xl font-bold text-sm hover:bg-emerald-700 transition-colors shadow-lg shadow-emerald-600/20"
          >
            <Plus className="w-4 h-4 mr-2" /> Manual Entry
          </button>
          <button className="flex items-center px-4 py-2 bg-white dark:bg-slate-800 border dark:border-slate-700 rounded-xl font-bold text-sm hover:bg-slate-50 transition-colors">
            <Download className="w-4 h-4 mr-2" /> Export
          </button>
        </div>
      </div>

      {/* Control Bar */}
      <div className="bg-white p-4 rounded-xl shadow-md border border-slate-100 flex flex-col md:flex-row items-center gap-4">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input 
            type="text"
            placeholder="Search transactions..."
            className="w-full pl-12 pr-4 py-3 bg-slate-50 border-none rounded-lg focus:ring-2 focus:ring-brand-blue transition-all text-sm font-medium"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <button 
          onClick={() => setIsFilterOpen(!isFilterOpen)}
          className={`flex items-center px-6 py-3 border rounded-lg font-bold text-sm transition-all ${isFilterOpen ? 'bg-brand-blue text-white border-brand-blue' : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'}`}
        >
          <Filter className="w-5 h-5 mr-2" /> Filters
        </button>
      </div>

      {/* Advanced Filters */}
      <AnimatePresence>
        {isFilterOpen && (
          <motion.div 
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="bg-white p-6 rounded-xl shadow-md border border-slate-100 grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Category</label>
                <select 
                  className="w-full p-2.5 bg-slate-50 rounded-lg border-none text-xs font-bold"
                  value={filterCategoryId}
                  onChange={(e) => setFilterCategoryId(e.target.value)}
                >
                  <option value="all">All Categories</option>
                  {Array.isArray(categories) && categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Account</label>
                <select 
                  className="w-full p-2.5 bg-slate-50 rounded-lg border-none text-xs font-bold"
                  value={filterAccountId}
                  onChange={(e) => setFilterAccountId(e.target.value)}
                >
                  <option value="all">All Accounts</option>
                  {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">Date Range</label>
                <input type="date" className="w-full p-2.5 bg-slate-50 rounded-lg border-none text-xs font-bold" />
              </div>
              <div className="flex items-end">
                <button 
                  onClick={() => { setFilterAccountId('all'); setFilterCategoryId('all'); setSearch(''); }}
                  className="w-full py-2.5 bg-slate-100 font-bold rounded-lg hover:bg-slate-200 text-xs text-slate-600"
                >
                  Reset Filters
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bulk Action Bar */}
      <AnimatePresence>
        {selectedTransactions.length > 0 && (
          <motion.div
            initial={{ y: 50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 50, opacity: 0 }}
            className="bg-brand-blue text-white p-4 rounded-xl flex items-center justify-between shadow-2xl sticky bottom-4 z-40 border border-brand-light-blue"
          >
            <div className="flex items-center">
              <span className="bg-brand-amber text-brand-blue w-8 h-8 rounded-lg flex items-center justify-center font-black mr-4 shadow-sm">
                {selectedTransactions.length}
              </span>
              <p className="font-bold text-sm tracking-tight">transactions selected</p>
            </div>
            <div className="flex items-center gap-2">
              <button className="flex items-center px-4 py-2 hover:bg-white/10 rounded-lg transition-colors font-bold text-xs uppercase tracking-wider">
                <Edit3 className="w-3.5 h-3.5 mr-2" /> Bulk Edit
              </button>
              <button className="flex items-center px-4 py-2 text-red-300 hover:bg-red-500/10 rounded-lg transition-colors font-bold text-xs uppercase tracking-wider">
                <Trash2 className="w-3.5 h-3.5 mr-2" /> Delete
              </button>
              <div className="w-px h-6 bg-white/20 mx-2" />
              <button 
                onClick={() => setSelectedTransactions([])}
                className="p-2 hover:bg-white/10 rounded-full transition-colors"
              >
                <X className="w-5 h-5 text-white/70" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Data Table */}
      <div className="bg-white rounded-xl shadow-md border border-slate-100 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-400 uppercase font-bold text-[10px] tracking-widest border-b border-slate-100">
              <tr>
                <th className="p-5 w-12">
                  <input 
                    type="checkbox" 
                    onChange={(e) => {
                      if (e.target.checked) setSelectedTransactions(filteredTransactions.map(t => t.id));
                      else setSelectedTransactions([]);
                    }}
                    checked={selectedTransactions.length > 0 && selectedTransactions.length === filteredTransactions.length}
                    className="rounded border-slate-300 text-brand-blue focus:ring-brand-blue" 
                  />
                </th>
                <th className="px-4 py-4">Date</th>
                <th className="px-4 py-4">Merchant</th>
                <th className="px-4 py-4">Category</th>
                <th className="px-4 py-4">Account</th>
                <th className="px-4 py-4 text-right">Amount</th>
                <th className="px-4 py-4 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                Array(5).fill(0).map((_, i) => (
                  <tr key={i} className="animate-pulse">
                    <td className="p-5 w-12"><div className="w-4 h-4 bg-slate-100 rounded" /></td>
                    <td className="px-4 py-8"><div className="w-20 h-4 bg-slate-100 rounded" /></td>
                    <td className="px-4 py-8"><div className="w-40 h-4 bg-slate-100 rounded" /></td>
                    <td className="px-4 py-8"><div className="w-24 h-6 bg-slate-100 rounded-full" /></td>
                    <td className="px-4 py-8"><div className="w-32 h-6 bg-slate-100 rounded-full" /></td>
                    <td className="px-4 py-8 text-right"><div className="ml-auto w-20 h-4 bg-slate-100 rounded" /></td>
                    <td className="px-4 py-8"><div className="w-16 h-8 bg-slate-100 rounded-lg mx-auto" /></td>
                  </tr>
                ))
              ) : filteredTransactions.map((t) => (
                <tr key={t.id} className={`group hover:bg-slate-50 transition-colors ${selectedTransactions.includes(t.id) ? 'bg-blue-50/50' : ''}`}>
                  <td className="p-5">
                    <input 
                      type="checkbox" 
                      checked={selectedTransactions.includes(t.id)}
                      onChange={() => toggleSelect(t.id)}
                      className="rounded border-slate-300 text-brand-blue focus:ring-brand-blue" 
                    />
                  </td>
                  <td className="px-4 py-4 text-slate-500 font-medium whitespace-nowrap">{t.date}</td>
                  <td className="px-4 py-4">
                    <div className="flex items-center gap-2 group/entity">
                      <div className="font-bold text-slate-800 whitespace-nowrap">{t.merchant}</div>
                      <button 
                        onClick={() => handleClassify(t.merchant)}
                        className="p-1.5 bg-slate-100 text-slate-400 rounded-md opacity-0 group-hover/entity:opacity-100 hover:text-indigo-600 hover:bg-indigo-50 transition-all text-[8px] font-black uppercase tracking-widest"
                      >
                        Classify
                      </button>
                    </div>
                    {t.notes && <div className="text-[10px] text-slate-400 font-medium truncate max-w-[200px]">{t.notes}</div>}
                    <div className="flex flex-wrap gap-1 mt-1">
                      {t.tags?.map((tag: string) => (
                        <span key={tag} className="text-[8px] font-bold bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded uppercase tracking-wider">
                          #{tag}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-tighter text-white whitespace-nowrap`} style={{ backgroundColor: t.categoryColor || '#94a3b8' }}>
                      {t.categoryName}
                    </span>
                  </td>
                  <td className="px-4 py-4">
                    <span 
                      className="px-2 py-0.5 rounded-full text-[10px] font-bold text-white shadow-sm"
                      style={{ backgroundColor: t.accountColor || '#94a3b8' }}
                    >
                      {t.accountName}
                    </span>
                  </td>
                  <td className="px-4 py-4 text-right whitespace-nowrap">
                    <span className={`font-black text-sm tracking-tight ${t.type === 'expense' ? 'text-slate-800' : 'text-green-600'}`}>
                      {t.type === 'expense' ? '-' : '+'}${Math.abs(t.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </span>
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex items-center justify-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button 
                        onClick={() => handleEdit(t)}
                        className="p-2 text-slate-400 hover:text-brand-blue hover:bg-brand-blue/5 rounded-lg transition-all"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                      <button 
                        onClick={() => handleDelete(t.id)}
                        className="p-2 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-lg transition-all"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="p-4 border-t border-slate-100 flex items-center justify-between bg-slate-50">
          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">Page 1 of 1 • {filteredTransactions.length} results</p>
          <div className="flex items-center gap-1">
            <button className="p-2 rounded-lg border border-slate-200 bg-white text-slate-400 disabled:opacity-30" disabled><ChevronLeft className="w-4 h-4" /></button>
            <button className="px-3 py-1.5 rounded-lg bg-brand-blue text-white font-bold text-xs">1</button>
            <button className="p-2 rounded-lg border border-slate-200 bg-white text-slate-600 font-bold text-xs hover:bg-slate-50"><ChevronRight className="w-4 h-4" /></button>
          </div>
        </div>
      </div>

      {/* Classify Modal */}
      <AnimatePresence>
        {isClassifyModalOpen && (
          <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsClassifyModalOpen(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative bg-white w-full max-w-sm rounded-[32px] p-8 shadow-2xl space-y-6"
            >
              <div className="space-y-2 text-center">
                <h3 className="text-lg font-black uppercase italic tracking-tighter">Classify Identity</h3>
                <p className="text-xs text-slate-500 font-medium">Define "{classifyingEntity}" character archetype</p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[
                  { id: 'person', label: 'Person', color: 'bg-blue-600' },
                  { id: 'merchant', label: 'Merchant', color: 'bg-emerald-600' },
                  { id: 'bank', label: 'Bank', color: 'bg-purple-600' },
                  { id: 'other', label: 'Other', color: 'bg-slate-600' }
                ].map((type) => (
                  <button
                    key={type.id}
                    onClick={() => confirmClassification(type.id)}
                    className={`p-4 rounded-2xl text-white font-black text-[10px] uppercase tracking-widest shadow-lg shadow-black/5 active:scale-95 transition-all ${type.color} group relative overflow-hidden`}
                  >
                    <span className="relative z-10">{type.label}</span>
                    <div className="absolute inset-0 bg-white/20 translate-y-full group-hover:translate-y-0 transition-transform" />
                  </button>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Edit/Create Modal */}
      <AnimatePresence>
        {(isEditModalOpen || isCreateModalOpen) && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => { setIsEditModalOpen(false); setIsCreateModalOpen(false); }}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative bg-white dark:bg-slate-800 w-full max-w-2xl rounded-[32px] overflow-hidden shadow-2xl border dark:border-slate-700"
            >
              <div className="p-6 border-b dark:border-slate-700 flex items-center justify-between bg-slate-50 dark:bg-slate-900/50">
                <h2 className="text-xl font-black italic uppercase tracking-tighter">
                  {isEditModalOpen ? 'Edit Transaction' : 'Manual Entry'}
                </h2>
                <button onClick={() => { setIsEditModalOpen(false); setIsCreateModalOpen(false); }} className="p-2 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full transition-colors"><X className="w-6 h-6" /></button>
              </div>

              <form onSubmit={handleSave} className="p-8 space-y-6 max-h-[70vh] overflow-y-auto no-scrollbar">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Merchant / Description</label>
                    <input 
                      required
                      className="w-full px-5 py-3 bg-slate-50 dark:bg-slate-900/50 border-none rounded-2xl focus:ring-2 focus:ring-blue-900 font-bold dark:text-slate-100"
                      placeholder="e.g. Walmart, Starbucks, Monthly Rent"
                      value={formData.merchant}
                      onChange={(e) => setFormData({...formData, merchant: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Amount</label>
                    <div className="relative">
                      <span className="absolute left-5 top-1/2 -translate-y-1/2 font-black text-slate-400">$</span>
                      <input 
                        required
                        type="number"
                        step="0.01"
                        className="w-full pl-10 pr-5 py-3 bg-slate-50 dark:bg-slate-900/50 border-none rounded-2xl focus:ring-2 focus:ring-blue-900 font-black dark:text-slate-100"
                        value={formData.amount}
                        onChange={(e) => setFormData({...formData, amount: parseFloat(e.target.value)})}
                      />
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Date</label>
                    <input 
                      required
                      type="date"
                      className="w-full px-5 py-3 bg-slate-50 dark:bg-slate-900/50 border-none rounded-2xl focus:ring-2 focus:ring-blue-900 font-bold dark:text-slate-100"
                      value={formData.date}
                      onChange={(e) => setFormData({...formData, date: e.target.value})}
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Type</label>
                    <div className="flex bg-slate-50 dark:bg-slate-900/50 p-1.5 rounded-2xl gap-1">
                      <button 
                        type="button"
                        onClick={() => setFormData({...formData, type: 'expense'})}
                        className={`flex-1 py-2 rounded-xl text-[10px] font-black uppercase transition-all ${formData.type === 'expense' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm ring-1 ring-slate-100 dark:ring-slate-700' : 'text-slate-400'}`}
                      >
                        Expense
                      </button>
                      <button 
                        type="button"
                        onClick={() => setFormData({...formData, type: 'income'})}
                        className={`flex-1 py-2 rounded-xl text-[10px] font-black uppercase transition-all ${formData.type === 'income' ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm ring-1 ring-slate-100 dark:ring-slate-700' : 'text-slate-400'}`}
                      >
                        Income
                      </button>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Account</label>
                    <select 
                      required
                      className="w-full px-5 py-3 bg-slate-50 dark:bg-slate-900/50 border-none rounded-2xl focus:ring-2 focus:ring-blue-900 font-bold dark:text-slate-100"
                      value={formData.accountId}
                      onChange={(e) => setFormData({...formData, accountId: e.target.value})}
                    >
                      {accounts.map(acc => <option key={acc.id} value={acc.id}>{acc.name} (${acc.balance})</option>)}
                    </select>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Category</label>
                    <select 
                      required
                      className="w-full px-5 py-3 bg-slate-50 dark:bg-slate-900/50 border-none rounded-2xl focus:ring-2 focus:ring-blue-900 font-bold dark:text-slate-100"
                      value={formData.categoryId}
                      onChange={(e) => setFormData({...formData, categoryId: e.target.value})}
                    >
                      {Array.isArray(categories) && categories.filter(c => c.type === formData.type).map(cat => <option key={cat.id} value={cat.id}>{cat.name}</option>)}
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Notes (Private)</label>
                  <textarea 
                    className="w-full px-5 py-4 bg-slate-50 dark:bg-slate-900/50 border-none rounded-3xl focus:ring-2 focus:ring-blue-900 font-bold dark:text-slate-100 min-h-[100px]"
                    placeholder="Add details about this transaction..."
                    value={formData.notes}
                    onChange={(e) => setFormData({...formData, notes: e.target.value})}
                  />
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">Neural Tags</label>
                    <button 
                      type="button"
                      disabled={suggesting || !formData.merchant}
                      onClick={handleSuggestTags}
                      className="text-[10px] font-black uppercase tracking-widest text-brand-blue flex items-center gap-1 hover:opacity-70 disabled:opacity-30"
                    >
                      {suggesting ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />}
                      AI Suggest
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {formData.tags.map(tag => (
                      <span key={tag} className="flex items-center gap-1 px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-[10px] font-black uppercase tracking-widest border border-blue-100">
                        {tag}
                        <button type="button" onClick={() => removeTag(tag)} className="hover:text-blue-900"><X className="w-3 h-3" /></button>
                      </span>
                    ))}
                    <div className="relative">
                      <input 
                        className="px-4 py-1.5 bg-slate-50 border-none rounded-full text-[10px] font-bold w-24 focus:ring-1 focus:ring-blue-900"
                        placeholder="+ Add Tag"
                        value={newTag}
                        onChange={(e) => setNewTag(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addTag())}
                        onBlur={addTag}
                      />
                    </div>
                  </div>
                </div>

                <button 
                  type="submit"
                  disabled={saving}
                  className="w-full py-5 bg-blue-900 text-white rounded-[24px] font-black text-lg shadow-2xl shadow-blue-900/20 active:scale-95 transition-all flex items-center justify-center gap-3 disabled:opacity-50"
                >
                  {saving ? <Loader2 className="w-6 h-6 animate-spin" /> : <Save className="w-6 h-6" />}
                  {saving ? 'PROCESSING...' : (isEditModalOpen ? 'SAVE CHANGES' : 'PROCESS TRANSACTION')}
                </button>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
