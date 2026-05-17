import { useState, useEffect } from 'react';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isToday, addMonths, subMonths, isSameDay } from 'date-fns';
import { ChevronLeft, ChevronRight, Plus, StickyNote, X, Loader2, Trash2 } from 'lucide-react';
import { getTransactions, getCalendarNotes, createCalendarNote, deleteCalendarNote } from '../services/api';
import { motion, AnimatePresence } from 'motion/react';

export default function Calendar() {
  const [currentMonth, setCurrentMonth] = useState(new Date());
  const [transactions, setTransactions] = useState<any[]>([]);
  const [notes, setNotes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [newNote, setNewNote] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [transRes, notesRes] = await Promise.all([
        getTransactions(),
        getCalendarNotes()
      ]);
      setTransactions(transRes.data);
      setNotes(notesRes.data);
    } catch (err) {
      console.error('Failed to fetch calendar data', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddNote = async () => {
    if (!selectedDate || !newNote.trim()) return;
    setSavingNote(true);
    try {
      await createCalendarNote({
        date: format(selectedDate, 'yyyy-MM-dd'),
        note: newNote,
        type: 'reminder'
      });
      setNewNote('');
      setIsModalOpen(false);
      fetchData();
    } catch (err) {
      alert('Failed to save note');
    } finally {
      setSavingNote(false);
    }
  };

  const handleDeleteNote = async (id: number) => {
    if (!confirm('Delete this note?')) return;
    try {
      await deleteCalendarNote(id);
      fetchData();
    } catch (err) {
      alert('Failed to delete note');
    }
  };

  const days = eachDayOfInterval({
    start: startOfMonth(currentMonth),
    end: endOfMonth(currentMonth)
  });

  const getDayData = (date: Date) => {
    const dateStr = format(date, 'yyyy-MM-dd');
    const dayTransactions = transactions.filter(t => t.date === dateStr);
    const dayNotes = notes.filter(n => n.date === dateStr);
    return { dayTransactions, dayNotes };
  };

  const getDayColor = (date: Date) => {
    const { dayTransactions } = getDayData(date);
    if (dayTransactions.length === 0) return 'bg-white dark:bg-slate-800';
    const total = dayTransactions.reduce((acc, t) => acc + t.amount, 0);
    if (total > 500) return 'bg-rose-50 dark:bg-rose-900/10';
    if (total > 100) return 'bg-amber-50 dark:bg-amber-900/10';
    return 'bg-blue-50 dark:bg-blue-900/10';
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Financial Calendar</h1>
          <p className="text-slate-500">Track daily spending and important dates.</p>
        </div>
        <div className="flex items-center gap-2 bg-white dark:bg-slate-800 p-1.5 rounded-2xl shadow-sm border dark:border-slate-700">
          <button 
            onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-colors"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <span className="px-4 font-bold text-lg min-w-[150px] text-center">
            {format(currentMonth, 'MMMM yyyy')}
          </span>
          <button 
            onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
            className="p-2 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-xl transition-colors"
          >
            <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-800 rounded-3xl shadow-xl overflow-hidden border dark:border-slate-700">
        <div className="grid grid-cols-7 bg-slate-50 dark:bg-slate-900/50 border-b dark:border-slate-700">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => (
            <div key={day} className="py-4 text-center text-xs font-black uppercase tracking-widest text-slate-400">
              {day}
            </div>
          ))}
        </div>
        
        <div className="grid grid-cols-7">
          {/* Pad empty days */}
          {Array(startOfMonth(currentMonth).getDay()).fill(0).map((_, i) => (
            <div key={`empty-${i}`} className="h-32 md:h-40 border-r border-b dark:border-slate-700 bg-slate-50/10 dark:bg-slate-900/10" />
          ))}

          {days.map(day => {
            const { dayTransactions, dayNotes } = getDayData(day);
            return (
              <div 
                key={day.toString()} 
                className={`h-32 md:h-40 border-r border-b dark:border-slate-700 p-2 group relative transition-colors ${getDayColor(day)}`}
              >
                <div className="flex justify-between items-start">
                  <span className={`text-sm font-bold w-7 h-7 flex items-center justify-center rounded-full ${isToday(day) ? 'bg-blue-900 text-white' : 'text-slate-900 dark:text-slate-100'}`}>
                    {format(day, 'd')}
                  </span>
                  {dayNotes.length > 0 && (
                    <div className="relative group/notes">
                      <StickyNote className="w-4 h-4 text-amber-500 animate-pulse" />
                      <div className="absolute top-full right-0 z-20 hidden group-hover/notes:block bg-white dark:bg-slate-800 p-3 rounded-xl shadow-2xl border dark:border-slate-700 w-48 mt-2">
                        <div className="space-y-2">
                          {dayNotes.map(n => (
                            <div key={n.id} className="flex justify-between gap-2 border-b dark:border-slate-700 pb-1 last:border-0">
                              <p className="text-[10px] font-bold text-slate-600 dark:text-slate-300 italic">"{n.note}"</p>
                              <button onClick={() => handleDeleteNote(n.id)} className="text-rose-500 hover:text-rose-700">
                                <Plus className="w-3 h-3 rotate-45" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
                
                <div className="mt-2 space-y-1 overflow-y-auto max-h-[calc(100%-40px)] no-scrollbar">
                  {dayTransactions.map(t => (
                    <div 
                      key={t.id} 
                      className={`text-[9px] font-black p-1 rounded border truncate tracking-tighter ${
                        t.type === 'expense' 
                          ? 'bg-white/60 dark:bg-slate-800/60 border-blue-100 dark:border-slate-700 text-slate-700 dark:text-slate-200' 
                          : 'bg-emerald-50 dark:bg-emerald-900/30 border-emerald-100 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400'
                      }`}
                    >
                      {t.type === 'expense' ? '-' : '+'}${Number(t.amount).toFixed(0)} • {t.merchant || t.categoryName}
                    </div>
                  ))}
                </div>

                <button 
                  onClick={() => { setSelectedDate(day); setIsModalOpen(true); }}
                  className="absolute bottom-2 right-2 p-1.5 bg-blue-900 text-white rounded-lg opacity-0 group-hover:opacity-100 transition-all shadow-lg hover:scale-110 active:scale-95 z-10"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      </div>

      <AnimatePresence>
        {isModalOpen && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm"
          >
            <motion.div 
              initial={{ scale: 0.95, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 20 }}
              className="bg-white dark:bg-slate-800 rounded-[32px] shadow-2xl w-full max-w-md overflow-hidden border dark:border-slate-700"
            >
              <div className="p-6 border-b dark:border-slate-700 flex justify-between items-center bg-slate-50 dark:bg-slate-900/50">
                <div>
                  <h3 className="text-xl font-black text-slate-900 dark:text-slate-100">Add Date Note</h3>
                  <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-0.5">
                    {selectedDate && format(selectedDate, 'EEEE, d MMMM')}
                  </p>
                </div>
                <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-full transition-colors">
                  <X className="w-6 h-6 text-slate-400" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest ml-1">YOUR NOTE</label>
                  <textarea 
                    autoFocus
                    placeholder="E.g. Pay rent, Anniversary, Business meeting..."
                    className="w-full p-4 bg-slate-50 dark:bg-slate-900/50 rounded-2xl border-none text-sm font-bold min-h-[120px] focus:ring-2 focus:ring-blue-900 transition-all dark:text-slate-200"
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <button 
                    onClick={() => setIsModalOpen(false)}
                    className="flex-1 py-4 bg-slate-100 dark:bg-slate-700 rounded-2xl font-black text-xs uppercase tracking-widest text-slate-500 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-600 transition-all"
                  >
                    Discard
                  </button>
                  <button 
                    disabled={savingNote || !newNote.trim()}
                    onClick={handleAddNote}
                    className="flex-[2] py-4 bg-blue-900 text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-blue-800 transition-all shadow-xl shadow-blue-900/20 disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {savingNote ? <Loader2 className="w-4 h-4 animate-spin" /> : <StickyNote className="w-4 h-4" />}
                    {savingNote ? 'SAVING...' : 'SAVE NOTE'}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
