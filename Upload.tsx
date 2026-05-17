import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload as UploadIcon, FileJson, FileSpreadsheet, Check, ChevronRight, Play, ScanLine, Loader2, Save } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import api from '../services/api';

export default function Upload() {
  const [mode, setMode] = useState<'bulk' | 'ai'>('bulk');
  const [step, setStep] = useState(1);
  const [file, setFile] = useState<any>(null);
  const [attachmentId, setAttachmentId] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [ocrResult, setOcrResult] = useState<any>(null);
  const navigate = useNavigate();

  const handleFileDrop = (e: any) => {
    e.preventDefault();
    const droppedFile = e.dataTransfer.files[0];
    if (droppedFile) {
      setFile(droppedFile);
      processUpload(droppedFile);
    }
  };

  const processUpload = async (f: File) => {
    setLoading(true);
    try {
      const formData = new FormData();
      formData.append('document', f);
      const uploadRes = await api.post('/gallery/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setAttachmentId(uploadRes.data.id);

      if (mode === 'ai') {
        const reader = new FileReader();
        reader.readAsDataURL(f);
        reader.onload = async () => {
          const base64 = reader.result as string;
          const mimeType = f.type || 'image/jpeg';
          // Use common extract identity endpoint for quick feedback
          const res = await api.post('/extract-identity', { image: base64, mimeType });
          setOcrResult(res.data);
          setStep(2);
        };
      } else {
        setStep(2);
      }
    } catch (err) {
      alert('Upload failed');
    } finally {
      if (mode !== 'ai') setLoading(false);
    }
  };

  const handleAISave = async () => {
    setLoading(true);
    try {
      // 1. Ensure account with classification exists
      const accountsRes = await api.get('/accounts');
      let account = accountsRes.data.find((a: any) => a.name.toLowerCase() === ocrResult.merchant.toLowerCase());
      
      if (!account) {
        const newAcc = await api.post('/accounts', {
          name: ocrResult.merchant,
          type: 'Vendor',
          balance: 0,
          classification: ocrResult.classification,
          color: '#6366f1'
        });
        account = newAcc.data;
      }

      // 2. Create transaction and link attachment
      await api.post('/transactions', {
        accountId: account.id,
        amount: ocrResult.amount,
        merchant: ocrResult.merchant,
        date: ocrResult.date,
        type: 'expense',
        categoryId: 11, // Other/General
        attachmentId: attachmentId
      });

      setStep(3);
    } catch (err) {
      alert('Failed to save transaction');
    } finally {
      setLoading(false);
    }
  };

  const columns = ['Date', 'Merchant', 'Amount', 'Category', 'Account', 'Notes'];

  return (
    <div className="max-w-4xl mx-auto space-y-8 py-8">
      <div className="text-center space-y-4">
        <h1 className="text-4xl font-black tracking-tighter italic">DOCUMENT IMPORT</h1>
        <div className="flex justify-center gap-2">
          <button 
            onClick={() => { setMode('bulk'); setStep(1); setOcrResult(null); }}
            className={`px-6 py-2 rounded-full text-xs font-black uppercase tracking-widest transition-all ${mode === 'bulk' ? 'bg-blue-900 text-white shadow-xl' : 'bg-slate-100 text-slate-400 hover:bg-slate-200'}`}
          >
            Bulk Statement
          </button>
          <button 
            onClick={() => { setMode('ai'); setStep(1); setOcrResult(null); }}
            className={`px-6 py-2 rounded-full text-xs font-black uppercase tracking-widest transition-all ${mode === 'ai' ? 'bg-indigo-600 text-white shadow-xl' : 'bg-slate-100 text-slate-400 hover:bg-slate-200'}`}
          >
            AI Receipt Scan
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 p-8 rounded-3xl shadow-xl border dark:border-slate-700 min-h-[400px] flex flex-col justify-center relative overflow-hidden">
        {loading && (
          <div className="absolute inset-0 z-50 bg-white/80 dark:bg-slate-900/80 backdrop-blur-sm flex flex-col items-center justify-center">
            <Loader2 className="w-12 h-12 text-blue-900 animate-spin mb-4" />
            <p className="font-black italic uppercase tracking-tighter text-blue-900 animate-pulse">Gemini is analyzing your document...</p>
          </div>
        )}

        <AnimatePresence mode="wait">
          {step === 1 && (
            <motion.div 
              key="step1"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.05 }}
              className="text-center space-y-8"
            >
              <div 
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleFileDrop}
                className="border-4 border-dashed border-slate-100 dark:border-slate-700 rounded-3xl p-16 hover:border-blue-200 dark:hover:border-blue-900 hover:bg-slate-50 dark:hover:bg-slate-900/50 transition-all cursor-pointer group"
              >
                <div className="w-20 h-20 bg-blue-50 dark:bg-blue-900/30 rounded-2xl mx-auto flex items-center justify-center mb-6 group-hover:scale-110 transition-transform">
                  {mode === 'bulk' ? <UploadIcon className="w-10 h-10 text-blue-900" /> : <ScanLine className="w-10 h-10 text-indigo-600" />}
                </div>
                <h3 className="text-xl font-bold">{mode === 'bulk' ? 'Drop your statement here' : 'Scan Receipt or Invoice'}</h3>
                <p className="text-slate-400 mt-2">{mode === 'bulk' ? 'Supports .csv, .xlsx and OFX formats' : 'Upload photo or PDF for AI Identity Extraction'}</p>
                <input 
                  type="file" 
                  className="hidden" 
                  id="file-upload" 
                  onChange={(e) => { 
                    if (e.target.files && e.target.files[0]) {
                      const f = e.target.files[0];
                      setFile(f);
                      processUpload(f);
                    }
                  }} 
                />
                <label 
                  htmlFor="file-upload" 
                  className={`mt-8 inline-block px-8 py-3 text-white rounded-xl font-bold cursor-pointer transition-shadow shadow-lg ${mode === 'ai' ? 'bg-indigo-600 hover:bg-indigo-700' : 'bg-blue-900 hover:bg-blue-800'}`}
                >
                  {mode === 'ai' ? 'SCAN DOCUMENT' : 'CHOOSE FILE'}
                </label>
              </div>
            </motion.div>
          )}

          {step === 2 && mode === 'bulk' && (
            <motion.div 
              key="bulk-step2"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="space-y-6"
            >
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-xl font-bold">Map Columns</h3>
                <p className="text-sm font-medium text-blue-900 bg-blue-50 px-3 py-1 rounded-full">{file?.name}</p>
              </div>
              
              <div className="space-y-4">
                {columns.map(col => (
                  <div key={col} className="flex items-center gap-4 bg-slate-50 dark:bg-slate-900 p-4 rounded-2xl border dark:border-slate-700">
                    <div className="w-32 text-sm font-black uppercase tracking-widest text-slate-400">{col}</div>
                    <ChevronRight className="w-4 h-4 text-slate-300" />
                    <select className="flex-1 bg-white dark:bg-slate-800 border-none rounded-xl font-bold text-sm p-2 shadow-sm">
                      <option>Select Column from File</option>
                      <option>{col.toUpperCase()}</option>
                      <option>DATA_INDEX_{col}</option>
                    </select>
                  </div>
                ))}
              </div>

              <button 
                onClick={() => setStep(3)}
                className="w-full py-4 bg-blue-900 text-white rounded-2xl font-black text-lg shadow-xl mt-8 flex items-center justify-center group"
              >
                Continue to Review <ChevronRight className="ml-2 w-6 h-6 group-hover:translate-x-1 transition-transform" />
              </button>
            </motion.div>
          )}

          {step === 2 && mode === 'ai' && ocrResult && (
            <motion.div 
              key="ai-step2"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-8"
            >
              <div className="flex items-center gap-6 p-6 bg-slate-50 dark:bg-slate-900/50 rounded-[32px] border">
                <div className="w-32 h-32 bg-slate-200 rounded-2xl overflow-hidden shadow-inner">
                  {file && <img src={URL.createObjectURL(file)} className="w-full h-full object-cover" />}
                </div>
                <div className="flex-1 space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Identified merchant</label>
                      <input 
                        className="w-full bg-white px-4 py-2 rounded-xl font-bold text-lg border-none ring-1 ring-slate-100"
                        value={ocrResult.merchant}
                        onChange={(e) => setOcrResult({...ocrResult, merchant: e.target.value})}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Amount</label>
                      <input 
                        type="number"
                        className="w-full bg-white px-4 py-2 rounded-xl font-black text-lg border-none ring-1 ring-slate-100"
                        value={ocrResult.amount}
                        onChange={(e) => setOcrResult({...ocrResult, amount: parseFloat(e.target.value)})}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Date</label>
                      <input 
                        type="date"
                        className="w-full bg-white px-4 py-2 rounded-xl font-bold border-none ring-1 ring-slate-100"
                        value={ocrResult.date}
                        onChange={(e) => setOcrResult({...ocrResult, date: e.target.value})}
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Classification</label>
                      <select 
                        className="w-full bg-white px-4 py-2 rounded-xl font-bold border-none ring-1 ring-slate-100 uppercase text-xs tracking-widest"
                        value={ocrResult.classification}
                        onChange={(e) => setOcrResult({...ocrResult, classification: e.target.value})}
                      >
                        <option value="person">Person</option>
                        <option value="merchant">Merchant</option>
                        <option value="bank">Bank</option>
                        <option value="other">Other</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex gap-4">
                <button 
                  onClick={() => setStep(1)}
                  className="flex-1 py-4 bg-slate-100 text-slate-600 rounded-2xl font-black uppercase text-xs tracking-widest hover:bg-slate-200 transition-all"
                >
                  Discard
                </button>
                <button 
                  onClick={handleAISave}
                  className="flex-[2] py-4 bg-indigo-600 text-white rounded-2xl font-black text-lg shadow-xl shadow-indigo-600/20 hover:scale-[1.02] flex items-center justify-center gap-3 transition-all"
                >
                  <Save className="w-6 h-6" /> SAVE TRANSACTION
                </button>
              </div>
            </motion.div>
          )}

          {step === 3 && (
            <motion.div 
              key="step3"
              initial={{ opacity: 0, scale: 1.1 }}
              animate={{ opacity: 1, scale: 1 }}
              className="text-center space-y-8 py-12"
            >
              <div className="w-24 h-24 bg-emerald-100 rounded-full mx-auto flex items-center justify-center text-emerald-600">
                <Check className="w-12 h-12 stroke-[3]" />
              </div>
              <div>
                <h3 className="text-3xl font-black italic tracking-tighter">DATA PROCESSED</h3>
                <p className="text-slate-500 mt-2">New records successfully added to your history.</p>
              </div>
              <button 
                onClick={() => navigate('/transactions')}
                className="w-full max-w-xs py-4 bg-emerald-600 text-white rounded-2xl font-black text-lg shadow-xl flex items-center justify-center transition-transform hover:scale-105 mx-auto"
              >
                View Transactions <Play className="ml-2 w-5 h-5 fill-current" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
