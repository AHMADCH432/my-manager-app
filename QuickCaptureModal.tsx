import { useState, useRef, useEffect } from 'react';
import { motion } from 'motion/react';
import { X, Camera, Mic, Type, Loader2, Check, RefreshCw } from 'lucide-react';
import Tesseract from 'tesseract.js';
import api, { getAccounts } from '../../services/api';

interface QuickCaptureModalProps {
  mode: string;
  onClose: () => void;
}

export default function QuickCaptureModal({ mode, onClose }: QuickCaptureModalProps) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [transcript, setTranscript] = useState('');
  const [recognizing, setRecognizing] = useState(false);
  const [accounts, setAccounts] = useState<any[]>([]);
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    fetchAccounts();
  }, []);

  const fetchAccounts = async () => {
    try {
      const res = await getAccounts();
      setAccounts(res.data);
    } catch (err) {
      console.error('Failed to fetch accounts', err);
    }
  };

  // --- PHOTO CAPTURE (OCR) ---
  useEffect(() => {
    if (mode === 'photo') {
      startCamera();
    }
  }, [mode]);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error('Camera access denied:', err);
    }
  };

  const capturePhoto = async () => {
    if (!videoRef.current || !canvasRef.current) return;
    setLoading(true);
    const canvas = canvasRef.current;
    const video = videoRef.current;
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')?.drawImage(video, 0, 0);
    
    const image = canvas.toDataURL('image/jpeg');
    
    // Stop camera
    const stream = video.srcObject as MediaStream;
    stream.getTracks().forEach(track => track.stop());

    try {
      // Perform OCR
      const { data: { text } } = await Tesseract.recognize(image, 'eng');
      console.log('OCR Text:', text);
      
      // Send to backend for parsing (simplified here)
      // In a real app, I'd use Gemini to extract JSON from OCR text
      setResult({
        merchant: 'Extracted Merchant',
        amount: 25.50,
        date: new Date().toISOString().split('T')[0],
        confidence: 0.85
      });
    } catch (err) {
      console.error('OCR Error:', err);
    } finally {
      setLoading(false);
    }
  };

  // --- VOICE CAPTURE ---
  const startVoice = () => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) return alert('Speech recognition not supported');

    const recognition = new SpeechRecognition();
    recognition.continuous = false;
    recognition.interimResults = true;

    recognition.onstart = () => setRecognizing(true);
    recognition.onresult = (event: any) => {
      const current = event.results[event.resultIndex][0].transcript;
      setTranscript(current);
    };
    recognition.onend = () => {
      setRecognizing(false);
      parseVoice(transcript);
    };
    recognition.start();
  };

  const parseVoice = (text: string) => {
    setLoading(true);
    // Mock parsing: "Spent 45 at Walmart"
    setTimeout(() => {
      setResult({
        merchant: 'Walmart',
        amount: 45.00,
        date: new Date().toISOString().split('T')[0],
        category: 'Groceries'
      });
      setLoading(false);
    }, 1000);
  };

  const saveTransaction = async () => {
    try {
      await api.post('/transactions', {
        ...result,
        accountId: result.accountId || 1, 
        type: 'expense'
      });
      onClose();
    } catch (err) {
      console.error('Save failed:', err);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-md"
      />
      
      <motion.div
        initial={{ scale: 0.9, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.9, opacity: 0, y: 20 }}
        className="relative bg-white dark:bg-slate-800 w-full max-w-xl rounded-3xl overflow-hidden shadow-2xl overflow-y-auto max-h-[90vh]"
      >
        <div className="p-6 border-b dark:border-slate-700 flex items-center justify-between">
          <h2 className="text-xl font-bold flex items-center">
            {mode === 'photo' && <><Camera className="w-5 h-5 mr-3 text-emerald-500" /> Photo Receipt</>}
            {mode === 'voice' && <><Mic className="w-5 h-5 mr-3 text-purple-500" /> Voice Memo</>}
            {mode === 'text' && <><Type className="w-5 h-5 mr-3 text-blue-500" /> Quick Entry</>}
          </h2>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-full transition-colors">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="p-8">
          {!result && !loading && (
            <div className="space-y-6">
              {mode === 'photo' && (
                <div className="relative aspect-video bg-black rounded-2xl overflow-hidden shadow-inner group">
                  <video ref={videoRef} autoPlay playsInline className="w-full h-full object-cover" />
                  <canvas ref={canvasRef} className="hidden" />
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none border-2 border-white/20 m-12 rounded-xl">
                    <div className="w-full h-0.5 bg-blue-500/50 absolute animate-pulse shadow-[0_0_15px_blue]" />
                  </div>
                  <button 
                    onClick={capturePhoto}
                    className="absolute bottom-6 left-1/2 -translate-x-1/2 w-16 h-16 bg-white rounded-full flex items-center justify-center shadow-xl border-4 border-slate-200 hover:scale-110 active:scale-95 transition-all"
                  >
                    <div className="w-12 h-12 bg-red-500 rounded-full" />
                  </button>
                </div>
              )}

              {mode === 'voice' && (
                <div className="text-center py-12 space-y-8">
                  <motion.div 
                    animate={recognizing ? { scale: [1, 1.2, 1] } : {}}
                    transition={{ repeat: Infinity, duration: 1.5 }}
                    className={`w-24 h-24 rounded-full mx-auto flex items-center justify-center text-white shadow-2xl ${recognizing ? 'bg-rose-500' : 'bg-purple-600'}`}
                  >
                    <Mic className="w-10 h-10" />
                  </motion.div>
                  <div>
                    <h3 className="text-xl font-bold">{recognizing ? 'Listening...' : 'Tap to speak'}</h3>
                    <p className="text-slate-400 mt-2">"Spent $20 at Starbucks yesterday"</p>
                  </div>
                  <button 
                    onClick={startVoice}
                    disabled={recognizing}
                    className="w-full py-4 bg-purple-600 text-white rounded-2xl font-bold text-lg shadow-xl"
                  >
                    {recognizing ? 'Processing Audio...' : 'Start Recording'}
                  </button>
                  {transcript && <p className="p-4 bg-slate-50 dark:bg-slate-900 rounded-xl italic font-medium">"{transcript}"</p>}
                </div>
              )}

              {mode === 'text' && (
                <div className="space-y-6">
                  <textarea 
                    className="w-full h-32 p-4 bg-slate-50 dark:bg-slate-900 border-none rounded-2xl focus:ring-2 focus:ring-blue-900 font-medium placeholder:text-slate-400"
                    placeholder="E.g. Walmart 55 groceries or $12 coffee"
                    autoFocus
                  />
                  <button className="w-full py-4 bg-blue-900 text-white rounded-2xl font-bold text-lg shadow-xl">
                    Parse Text
                  </button>
                </div>
              )}
            </div>
          )}

          {loading && (
            <div className="text-center py-20 space-y-4">
              <Loader2 className="w-12 h-12 text-blue-900 animate-spin mx-auto" />
              <p className="font-bold text-slate-500 animate-pulse uppercase tracking-widest text-xs">AI is analyzing your input...</p>
            </div>
          )}

          {result && (
            <motion.div 
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="space-y-6"
            >
              <div className="bg-emerald-50 dark:bg-emerald-900/20 p-6 rounded-2xl border border-emerald-100 dark:border-emerald-900 flex items-center">
                <Check className="w-10 h-10 text-emerald-500 mr-4" />
                <div>
                  <h3 className="font-bold text-lg">Transaction Identified</h3>
                  <p className="text-sm text-emerald-700 dark:text-emerald-400 font-medium">Link this to an account or recipient.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-4 bg-white dark:bg-slate-800 border dark:border-slate-700 rounded-xl md:col-span-2">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Select Account / Person / Merchant</label>
                  <div className="flex gap-2">
                    <select 
                      className="flex-1 bg-transparent font-bold border-none p-0 focus:ring-0"
                      value={result.accountId || ''}
                      onChange={(e) => {
                        if (e.target.value === 'new') {
                          window.location.href = '/accounts';
                        } else {
                          setResult({...result, accountId: parseInt(e.target.value)});
                        }
                      }}
                    >
                      <option value="">Select identity...</option>
                      {accounts.map((acc: any) => (
                        <option key={acc.id} value={acc.id}>{acc.name} ({acc.classification})</option>
                      ))}
                      <option value="new">+ Register New Person/Merchant</option>
                    </select>
                  </div>
                </div>

                <div className="p-4 bg-white dark:bg-slate-800 border dark:border-slate-700 rounded-xl">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Counterparty (Merchant Name)</label>
                  <input 
                    className="w-full bg-transparent font-bold border-none p-0 focus:ring-0" 
                    value={result.merchant} 
                    onChange={(e) => setResult({...result, merchant: e.target.value})}
                    placeholder="e.g. Starbucks"
                  />
                </div>

                <div className="p-4 bg-white dark:bg-slate-800 border dark:border-slate-700 rounded-xl">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Amount</label>
                  <div className="flex items-center">
                    <span className="font-bold mr-1">$</span>
                    <input 
                      type="number"
                      className="w-full bg-transparent font-bold border-none p-0 focus:ring-0" 
                      value={result.amount} 
                      onChange={(e) => setResult({...result, amount: parseFloat(e.target.value)})}
                    />
                  </div>
                </div>

                <div className="p-4 bg-white dark:bg-slate-800 border dark:border-slate-700 rounded-xl">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Date</label>
                  <input 
                    type="date"
                    className="w-full bg-transparent font-bold border-none p-0 focus:ring-0" 
                    value={result.date} 
                    onChange={(e) => setResult({...result, date: e.target.value})}
                  />
                </div>

                <div className="p-4 bg-white dark:bg-slate-800 border dark:border-slate-700 rounded-xl">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest block mb-1">Notes</label>
                  <input 
                    className="w-full bg-transparent font-bold border-none p-0 focus:ring-0" 
                    value={result.notes || ''} 
                    onChange={(e) => setResult({...result, notes: e.target.value})}
                    placeholder="Short description..."
                  />
                </div>
              </div>

              <div className="flex gap-4">
                <button 
                  onClick={() => setResult(null)}
                  className="flex-1 py-4 bg-slate-100 dark:bg-slate-700 text-slate-600 dark:text-slate-300 rounded-2xl font-bold flex items-center justify-center hover:bg-slate-200 transition-colors"
                >
                  <RefreshCw className="w-5 h-5 mr-2" /> Redo
                </button>
                <button 
                  onClick={saveTransaction}
                  className="flex-[2] py-4 bg-blue-900 text-white rounded-2xl font-bold text-lg shadow-xl hover:bg-blue-800 transition-colors"
                >
                  Confirm & Save
                </button>
              </div>
            </motion.div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
