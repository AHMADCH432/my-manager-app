import React, { useState, useEffect } from 'react';
import { Search, Tag, Trash2, Download, CheckSquare, Square, Filter, Brain, Link as LinkIcon, Eye, X, Loader2, Sparkles, AlertCircle } from 'lucide-react';
import api, { getGallery, analyzeDocument, deleteDocument, getAssetUrl } from '../services/api';
import { motion, AnimatePresence } from 'motion/react';

export default function Gallery() {
  const [receipts, setReceipts] = useState<any[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [analyzing, setAnalyzing] = useState<number | null>(null);
  const [viewingDoc, setViewingDoc] = useState<any>(null);
  const [filter, setFilter] = useState<'all' | 'pending' | 'analyzed'>('all');
  const [isLinking, setIsLinking] = useState(false);
  const [transactions, setTransactions] = useState<any[]>([]);

  useEffect(() => {
    fetchReceipts();
    fetchTransactions();
  }, []);

  const fetchReceipts = async () => {
    setLoading(true);
    try {
      const res = await getGallery();
      setReceipts(res.data);
    } catch (err) {
      console.error('Failed to fetch gallery', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchTransactions = async () => {
    try {
      const res = await api.get('/transactions');
      setTransactions(res.data);
    } catch (err) {
      console.error('Failed to fetch transactions', err);
    }
  };

  const handleLinkTransaction = async (transactionId: number) => {
    if (!viewingDoc) return;
    try {
      await api.post(`/gallery/${viewingDoc.id}/link`, { transactionId });
      await fetchReceipts();
      setViewingDoc(null);
      setIsLinking(false);
      alert('Linked successfully');
    } catch (err) {
      alert('Linking failed');
    }
  };

  const toggleSelect = (id: number) => {
    setSelected(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const handleAnalyze = async (id: number) => {
    setAnalyzing(id);
    try {
      await analyzeDocument(id);
      await fetchReceipts();
    } catch (err) {
      alert('Analysis failed');
    } finally {
      setAnalyzing(null);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this document?')) return;
    try {
      await deleteDocument(id);
      setReceipts(prev => prev.filter(r => r.id !== id));
      setSelected(prev => prev.filter(x => x !== id));
    } catch (err) {
      alert('Delete failed');
    }
  };

  const handleBatchDelete = async () => {
    if (!confirm(`Delete ${selected.length} documents?`)) return;
    try {
      await Promise.all(selected.map(id => deleteDocument(id)));
      fetchReceipts();
      setSelected([]);
    } catch (err) {
      alert('Batch delete failed');
    }
  };

  const filteredReceipts = receipts.filter(r => {
    const matchesSearch = (r.merchant || r.fileName || '').toLowerCase().includes(search.toLowerCase());
    const isAnalyzed = !!r.ocr_data;
    if (filter === 'pending') return matchesSearch && !isAnalyzed;
    if (filter === 'analyzed') return matchesSearch && isAnalyzed;
    return matchesSearch;
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-black italic tracking-tighter">ARCHIVE HUB</h1>
          <p className="text-slate-500 font-medium">Digital document repository with neural extraction.</p>
        </div>
        <div className="flex bg-slate-100 p-1 rounded-xl">
          {(['all', 'pending', 'analyzed'] as const).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${filter === f ? 'bg-white text-blue-900 shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col md:flex-row gap-4 items-center">
        <div className="relative flex-1 w-full">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
          <input 
            type="text" 
            placeholder="Search documents, merchants, filenames..."
            className="w-full pl-12 pr-4 py-4 bg-white dark:bg-slate-800 border-none rounded-3xl shadow-xl shadow-slate-200/50 focus:ring-2 focus:ring-blue-900 transition-all font-medium"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <AnimatePresence>
        {selected.length > 0 && (
          <motion.div
            initial={{ y: 50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 50, opacity: 0 }}
            className="fixed bottom-8 left-1/2 -translate-x-1/2 bg-slate-900 text-white px-8 py-5 rounded-[32px] flex items-center gap-8 shadow-2xl z-50 border border-white/10 backdrop-blur-xl"
          >
            <div className="flex items-center gap-4 border-r border-white/10 pr-8">
              <div className="bg-amber-400 text-slate-900 w-10 h-10 rounded-full flex items-center justify-center font-black text-lg">{selected.length}</div>
              <p className="font-black italic uppercase tracking-tighter text-sm">Selection Active</p>
            </div>
            <div className="flex gap-4">
              <button className="flex items-center px-4 py-2 hover:bg-white/10 rounded-xl transition-all text-xs font-bold uppercase tracking-widest"><Download className="w-4 h-4 mr-2" /> Download</button>
              <button 
                onClick={handleBatchDelete}
                className="flex items-center px-4 py-2 text-rose-400 hover:bg-rose-500/20 rounded-xl transition-all text-xs font-bold uppercase tracking-widest"
              >
                <Trash2 className="w-4 h-4 mr-2" /> Delete
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-8">
        {loading ? (
          Array(8).fill(0).map((_, i) => (
            <div key={i} className="aspect-[4/5] bg-slate-100 rounded-[32px] animate-pulse" />
          ))
        ) : filteredReceipts.length === 0 ? (
          <div className="col-span-full py-32 text-center space-y-4 bg-slate-50 rounded-[48px] border-4 border-dashed border-slate-100">
            <div className="w-20 h-20 bg-slate-200 rounded-full mx-auto flex items-center justify-center">
              <Filter className="w-10 h-10 text-slate-400" />
            </div>
            <h3 className="text-xl font-black italic tracking-tighter text-slate-400 uppercase">Archive is empty</h3>
            <p className="text-slate-400 text-sm font-medium">Upload documents to start your neural repository.</p>
          </div>
        ) : filteredReceipts.map((receipt, i) => (
          <motion.div
            key={receipt.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.03 }}
            className={`group relative bg-white dark:bg-slate-800 rounded-[32px] overflow-hidden border-2 transition-all duration-500 ${selected.includes(receipt.id) ? 'ring-4 ring-blue-900 border-transparent shadow-2xl scale-[1.02]' : 'border-slate-50 dark:border-slate-700 hover:shadow-2xl hover:border-blue-100'}`}
          >
            <div 
              className="absolute top-6 left-6 z-10 cursor-pointer"
              onClick={() => toggleSelect(receipt.id)}
            >
              {selected.includes(receipt.id) ? (
                <div className="bg-blue-900 text-white p-2 rounded-xl shadow-lg ring-4 ring-white"><CheckSquare className="w-5 h-5" /></div>
              ) : (
                <div className="bg-white/80 backdrop-blur-md text-slate-300 p-2 rounded-xl opacity-0 group-hover:opacity-100 transition-all border border-slate-100"><Square className="w-5 h-5" /></div>
              )}
            </div>

            <div className="absolute top-6 right-6 z-10 opacity-0 group-hover:opacity-100 transition-all flex gap-2">
              <button 
                onClick={() => setViewingDoc(receipt)}
                className="bg-white/90 backdrop-blur-md p-2 rounded-xl hover:text-blue-600 border border-slate-100 shadow-lg"
              >
                <Eye className="w-4 h-4" />
              </button>
              <button 
                onClick={() => handleDelete(receipt.id)}
                className="bg-white/90 backdrop-blur-md p-2 rounded-xl hover:text-rose-600 border border-slate-100 shadow-lg"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
            
            <div className="aspect-[4/5] overflow-hidden bg-slate-50 dark:bg-slate-900 relative">
              <img 
                src={getAssetUrl(receipt.filePath)} 
                className={`w-full h-full object-cover transition-transform duration-700 group-hover:scale-110 ${selected.includes(receipt.id) ? 'opacity-40 grayscale' : ''}`} 
                referrerPolicy="no-referrer"
              />
              
              {!receipt.ocr_data && analyzing !== receipt.id && (
                <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-6 text-center">
                  <button 
                    onClick={() => handleAnalyze(receipt.id)}
                    className="bg-white text-blue-900 px-6 py-3 rounded-2xl font-black italic uppercase tracking-tighter flex items-center gap-2 shadow-xl hover:scale-105 active:scale-95 transition-all"
                  >
                    <Brain className="w-5 h-5" /> Analyze with AI
                  </button>
                </div>
              )}

              {analyzing === receipt.id && (
                <div className="absolute inset-0 bg-blue-900/60 backdrop-blur-md flex flex-col items-center justify-center text-white p-6 text-center">
                  <Loader2 className="w-10 h-10 animate-spin mb-4" />
                  <p className="font-black italic uppercase tracking-tighter text-sm animate-pulse">Neural Extraction...</p>
                </div>
              )}

              {receipt.ocr_data && (
                <div className="absolute top-6 right-6 bg-emerald-500 text-white p-2 rounded-xl shadow-lg ring-4 ring-emerald-500/20">
                  <Sparkles className="w-4 h-4" />
                </div>
              )}
            </div>
            
            <div className="p-6 space-y-4">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="font-black italic text-xl tracking-tighter leading-none mb-2 truncate max-w-[150px]">
                    {receipt.transMerchant || (receipt.ocr_data ? JSON.parse(receipt.ocr_data).merchant : receipt.fileName)}
                  </h3>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                      {receipt.transDate || (receipt.ocr_data ? JSON.parse(receipt.ocr_data).date : receipt.created_at.split(' ')[0])}
                    </span>
                    {receipt.transactionId ? (
                      <span className="flex items-center bg-emerald-50 text-emerald-600 px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest">
                        <LinkIcon className="w-2 h-2 mr-1" /> Linked
                      </span>
                    ) : (
                      <span className="flex items-center bg-slate-100 text-slate-400 px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest">
                        Unlinked
                      </span>
                    )}
                  </div>
                </div>
                <p className="text-2xl font-black tracking-tighter italic text-blue-900 dark:text-blue-400">
                  ${(receipt.transAmount || (receipt.ocr_data ? JSON.parse(receipt.ocr_data).amount : 0)).toFixed(2)}
                </p>
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      {/* Doc Viewer Modal */}
      <AnimatePresence>
        {viewingDoc && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 md:p-12">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setViewingDoc(null)}
              className="absolute inset-0 bg-slate-900/90 backdrop-blur-md"
            />
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative bg-white w-full max-w-6xl rounded-[48px] overflow-hidden shadow-2xl flex flex-col md:flex-row h-full max-h-[90vh]"
            >
              <button 
                onClick={() => setViewingDoc(null)}
                className="absolute top-6 right-6 z-10 bg-slate-900 text-white p-3 rounded-full hover:scale-110 active:scale-90 transition-all shadow-xl"
              >
                <X className="w-6 h-6" />
              </button>

              <div className="flex-[2] bg-slate-100 p-8 h-full">
                <div className="w-full h-full rounded-[32px] overflow-hidden shadow-2xl">
                  <img src={getAssetUrl(viewingDoc.filePath)} className="w-full h-full object-contain bg-white" />
                </div>
              </div>

              <div className="flex-1 p-12 overflow-y-auto space-y-12">
                <div className="space-y-4">
                  <h2 className="text-4xl font-black italic tracking-tighter uppercase leading-tight">Document Details</h2>
                  <p className="text-slate-400 font-medium">Neural insights and linked record identification.</p>
                </div>

                {viewingDoc.ocr_data ? (
                  <div className="space-y-8">
                    <div className="p-8 bg-emerald-50 rounded-[32px] space-y-6">
                      <div className="flex items-center gap-3 text-emerald-600">
                        <Sparkles className="w-6 h-6" />
                        <h4 className="font-black italic uppercase tracking-tighter">AI Extraction Successful</h4>
                      </div>
                      <div className="grid grid-cols-2 gap-8">
                        <div>
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Merchant</label>
                          <p className="text-xl font-bold">{JSON.parse(viewingDoc.ocr_data).merchant}</p>
                        </div>
                        <div>
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Total Amount</label>
                          <p className="text-2xl font-black text-emerald-600 italic">${JSON.parse(viewingDoc.ocr_data).amount.toFixed(2)}</p>
                        </div>
                        <div>
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Transaction Date</label>
                          <p className="text-lg font-bold">{JSON.parse(viewingDoc.ocr_data).date}</p>
                        </div>
                        <div>
                          <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-2">Archetype</label>
                          <p className="text-lg font-black uppercase tracking-widest text-blue-900">{JSON.parse(viewingDoc.ocr_data).classification}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="p-8 bg-amber-50 rounded-[32px] space-y-6">
                    <div className="flex items-center gap-3 text-amber-600">
                      <AlertCircle className="w-6 h-6" />
                      <h4 className="font-black italic uppercase tracking-tighter">Pending Analysis</h4>
                    </div>
                    <p className="text-sm text-amber-800 font-medium leading-relaxed">This document has not been processed. Trigger neural extraction to identify transactional data automatically.</p>
                    <button 
                      onClick={() => handleAnalyze(viewingDoc.id)}
                      className="w-full py-4 bg-amber-500 text-white rounded-2xl font-black uppercase tracking-widest shadow-xl shadow-amber-500/20 hover:scale-[1.02] active:scale-95 transition-all text-sm"
                    >
                      Process with Gemini
                    </button>
                  </div>
                )}

                <div className="space-y-6 pt-12 border-t">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Metadata</label>
                    <div className="grid grid-cols-2 gap-4 text-xs font-bold text-slate-600">
                      <div className="bg-slate-50 p-3 rounded-xl">Size: {(viewingDoc.fileSize / 1024).toFixed(1)} KB</div>
                      <div className="bg-slate-50 p-3 rounded-xl">Type: {viewingDoc.fileType.split('/')[1].toUpperCase()}</div>
                    </div>
                  </div>

                  <div className="flex gap-4 pt-8">
                    <button className="flex-1 py-4 bg-slate-900 text-white rounded-2xl font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2">
                      <Download className="w-4 h-4" /> Download
                    </button>
                    {!viewingDoc.transactionId && (
                      <button 
                        onClick={() => setIsLinking(true)}
                        className="flex-1 py-4 bg-blue-600 text-white rounded-2xl font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2"
                      >
                        <LinkIcon className="w-4 h-4" /> Link Trans
                      </button>
                    )}
                  </div>
                </div>

                {isLinking && (
                  <div className="absolute inset-0 bg-white z-20 p-12 overflow-y-auto">
                    <div className="flex justify-between items-center mb-10">
                      <h3 className="text-3xl font-black italic uppercase tracking-tighter">Choose Transaction</h3>
                      <button onClick={() => setIsLinking(false)} className="p-2 hover:bg-slate-100 rounded-full"><X className="w-6 h-6" /></button>
                    </div>
                    <div className="space-y-3">
                      {transactions.filter(t => !t.hasAttachment).map(t => (
                        <button 
                          key={t.id}
                          onClick={() => handleLinkTransaction(t.id)}
                          className="w-full p-6 text-left bg-slate-50 hover:bg-blue-50 rounded-[24px] border border-transparent hover:border-blue-200 transition-all group"
                        >
                          <div className="flex justify-between items-center">
                            <div>
                              <p className="font-black italic text-lg uppercase tracking-tight">{t.merchant}</p>
                              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{t.date} • {t.categoryName}</p>
                            </div>
                            <p className="text-xl font-black italic text-blue-900">${t.amount.toFixed(2)}</p>
                          </div>
                        </button>
                      ))}
                      {transactions.length === 0 && <p className="text-center text-slate-400 py-10">No recent transactions found.</p>}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
