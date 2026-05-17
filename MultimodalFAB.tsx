import { useState } from 'react';
import { Camera, Mic, Type, FileUp, X } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';

export default function MultimodalFAB({ setMode }: { setMode: (mode: string) => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const navigate = useNavigate();

  const options = [
    { icon: FileUp, label: 'Bulk File', color: 'bg-blue-500', mode: 'file', emoji: '📄' },
    { icon: Mic, label: 'Voice Input', color: 'bg-indigo-500', mode: 'voice', emoji: '🎙️' },
    { icon: Camera, label: 'Scan Receipt', color: 'bg-green-500', mode: 'photo', emoji: '📷' },
  ];

  return (
    <div className="fixed bottom-8 right-8 z-50 flex flex-col items-end gap-3">
      <AnimatePresence>
        {isOpen && (
          <div className="flex flex-col gap-2 mb-2 items-end">
            {options.map((opt, i) => (
              <motion.div
                key={opt.label}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ delay: i * 0.05 }}
                className="flex items-center gap-3 bg-white px-3 py-2 rounded-lg shadow-lg border border-slate-100 cursor-pointer hover:bg-slate-50 transition-colors group"
                onClick={() => {
                  if (opt.mode === 'file') {
                    navigate('/upload');
                  } else {
                    setMode(opt.mode);
                  }
                  setIsOpen(false);
                }}
              >
                <span className="text-xs font-bold text-slate-600">{opt.label}</span>
                <div className={`w-8 h-8 rounded-full ${opt.color} flex items-center justify-center text-white text-sm group-hover:scale-110 transition-transform`}>
                  {opt.emoji}
                </div>
              </motion.div>
            ))}
          </div>
        )}
      </AnimatePresence>

      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`
          w-14 h-14 rounded-full shadow-2xl flex items-center justify-center text-white text-3xl font-light hover:scale-105 active:scale-95 transition-transform border-4 border-white
          ${isOpen ? 'bg-slate-800 rotate-0' : 'bg-brand-amber'}
        `}
      >
        {isOpen ? <X className="w-6 h-6" /> : '×'}
      </button>
    </div>
  );
}
