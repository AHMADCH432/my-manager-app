import React, { useState, useEffect } from 'react';
import { 
  getGroups, 
  createGroup, 
  getGroupMembers, 
  addGroupMember, 
  getGroupExpenses, 
  createGroupExpense,
  updateGroupExpense,
  deleteGroupExpense,
  getGroupBalances,
  clearGroupSplit,
  deleteGroup
} from '../services/api';
import { 
  Users, 
  Plus, 
  UserPlus, 
  Receipt, 
  Share2, 
  MessageCircle, 
  Trash2, 
  ChevronRight, 
  Calendar,
  DollarSign,
  AlertCircle,
  X,
  CheckCircle2,
  Clock,
  ArrowRight,
  HandCoins,
  Edit3
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format } from 'date-fns';

export default function Groups() {
  const [groups, setGroups] = useState<any[]>([]);
  const [activeGroup, setActiveGroup] = useState<any>(null);
  const [members, setMembers] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [balances, setBalances] = useState<any[]>([]);
  const [settlements, setSettlements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Modals
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [showAddMember, setShowAddMember] = useState(false);
  const [showAddExpense, setShowAddExpense] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingExpenseId, setEditingExpenseId] = useState<number | null>(null);

  // Forms
  const [groupTitle, setGroupTitle] = useState('');
  const [memberName, setMemberName] = useState('');
  const [memberPhone, setMemberPhone] = useState('');
  const [memberEmail, setMemberEmail] = useState('');
  
  const [expenseForm, setExpenseForm] = useState({
    title: '',
    amount: '',
    date: new Date().toISOString().split('T')[0],
    paidBy: '',
    splits: [] as { memberId: number, amount: string, selected: boolean }[]
  });

  useEffect(() => {
    fetchGroups();
  }, []);

  const fetchGroups = async () => {
    try {
      const res = await getGroups();
      setGroups(res.data);
      if (res.data.length > 0 && !activeGroup) {
        selectGroup(res.data[0]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const selectGroup = async (group: any) => {
    setActiveGroup(group);
    try {
      const [membersRes, expensesRes, balancesRes] = await Promise.all([
        getGroupMembers(group.id),
        getGroupExpenses(group.id),
        getGroupBalances(group.id)
      ]);
      setMembers(membersRes.data);
      setExpenses(expensesRes.data);
      setBalances(balancesRes.data.balances);
      setSettlements(balancesRes.data.suggestedSettlements);
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await createGroup({ title: groupTitle });
      setGroups([...groups, res.data]);
      setGroupTitle('');
      setShowCreateGroup(false);
      selectGroup(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (members.length >= 10) {
      alert("Limit of 10 people per group reached.");
      return;
    }
    try {
      await addGroupMember(activeGroup.id, { 
        name: memberName, 
        phone: memberPhone, 
        email: memberEmail 
      });
      setMemberName('');
      setMemberPhone('');
      setMemberEmail('');
      setShowAddMember(false);
      getGroupMembers(activeGroup.id).then(res => setMembers(res.data));
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const selectedSplits = expenseForm.splits.filter(s => s.selected);
    if (!expenseForm.paidBy || selectedSplits.length === 0) {
      alert("Please select payer and at least one person to split with.");
      return;
    }

    const totalAmount = parseFloat(expenseForm.amount);
    const data = {
      title: expenseForm.title,
      total_amount: totalAmount,
      date: expenseForm.date,
      paidByMemberId: parseInt(expenseForm.paidBy),
      splits: selectedSplits.map(s => ({ 
        memberId: s.memberId, 
        amount: parseFloat(s.amount) || 0 
      }))
    };

    try {
      if (isEditing && editingExpenseId) {
        await updateGroupExpense(activeGroup.id, editingExpenseId, data);
      } else {
        await createGroupExpense(activeGroup.id, data);
      }
      setShowAddExpense(false);
      setIsEditing(false);
      setEditingExpenseId(null);
      setExpenseForm({ title: '', amount: '', date: new Date().toISOString().split('T')[0], paidBy: '', splits: [] });
      selectGroup(activeGroup);
    } catch (err) {
      console.error(err);
    }
  };

  const handleEditExpense = (expense: any) => {
    setIsEditing(true);
    setEditingExpenseId(expense.id);
    setExpenseForm({
      title: expense.title,
      amount: expense.total_amount.toString(),
      date: expense.date,
      paidBy: expense.paidByMemberId.toString(),
      splits: members.map(m => {
        const split = expense.splits.find((s: any) => s.memberId === m.id);
        return {
          memberId: m.id,
          amount: split ? split.amount.toString() : '0',
          selected: !!split
        };
      })
    });
    setShowAddExpense(true);
  };

  const handleDeleteExpense = async (expenseId: number) => {
    if (!window.confirm('Delete this expense?')) return;
    try {
      await deleteGroupExpense(activeGroup.id, expenseId);
      selectGroup(activeGroup);
    } catch (err) {
      console.error(err);
    }
  };

  const handleAutoSplit = () => {
    const total = parseFloat(expenseForm.amount) || 0;
    const selected = expenseForm.splits.filter(s => s.selected);
    if (selected.length === 0) return;
    
    const perPerson = (total / selected.length).toFixed(2);
    const newSplits = expenseForm.splits.map(s => ({
      ...s,
      amount: s.selected ? perPerson : '0'
    }));
    setExpenseForm({ ...expenseForm, splits: newSplits });
  };

  const sendReminder = (member: any, expense: any, amount: number) => {
    if (!member.phone) {
      alert("No Whatsapp number registered for this person.");
      return;
    }
    const message = `Hi ${member.name}, reminder for group expense "${activeGroup.title}": You owe $${amount.toFixed(2)} for "${expense.title}" paid by ${expense.paidByName}.`;
    const encoded = encodeURIComponent(message);
    window.open(`https://wa.me/${member.phone}?text=${encoded}`, '_blank');
  };

  const handleClearSplit = async (expenseId: number, memberId: number) => {
    try {
      await clearGroupSplit(expenseId, memberId);
      getGroupExpenses(activeGroup.id).then(res => setExpenses(res.data));
    } catch (err) {
      console.error(err);
    }
  };

  if (loading) return <div className="p-8">Loading...</div>;

  return (
    <div className="max-w-7xl mx-auto space-y-8 pb-20">
      <div className="flex items-center justify-between">
        <h1 className="text-4xl font-black uppercase italic tracking-tighter text-slate-900 flex items-center gap-3">
          <Users className="w-10 h-10 text-indigo-600" />
          Group Expenses
        </h1>
        <button 
          onClick={() => setShowCreateGroup(true)}
          className="bg-indigo-600 text-white px-6 py-3 rounded-2xl font-bold flex items-center gap-2 shadow-xl shadow-indigo-600/20 hover:scale-105 transition-all"
        >
          <Plus className="w-5 h-5" />
          New Group
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        <div className="space-y-4">
          <h2 className="text-xs font-bold text-slate-400 uppercase tracking-widest px-2">Your Groups</h2>
          {groups.map(group => (
            <button 
              key={group.id}
              onClick={() => selectGroup(group)}
              className={`w-full text-left p-4 rounded-3xl transition-all border flex items-center justify-between ${
                activeGroup?.id === group.id 
                  ? 'bg-white border-indigo-200 shadow-xl shadow-indigo-600/5 ring-2 ring-indigo-600/10' 
                  : 'bg-white border-slate-100 hover:border-slate-200'
              }`}
            >
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-2xl flex items-center justify-center font-bold text-lg ${
                  activeGroup?.id === group.id ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-500'
                }`}>
                  {group.title[0].toUpperCase()}
                </div>
                <div>
                  <p className="font-bold text-slate-900">{group.title}</p>
                  <p className="text-[10px] text-slate-400 font-bold uppercase tracking-tight">
                    {format(new Date(group.created_at), 'MMM d, yyyy')}
                  </p>
                </div>
              </div>
              {activeGroup?.id === group.id && <ChevronRight className="w-5 h-5 text-indigo-600" />}
            </button>
          ))}
        </div>

        <div className="lg:col-span-3 space-y-8">
          {activeGroup ? (
            <div className="space-y-8">
              <div className="bg-indigo-900 text-white p-8 rounded-[40px] shadow-2xl relative overflow-hidden">
                <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full -mr-32 -mt-32 blur-3xl" />
                <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                  <div>
                    <h2 className="text-3xl font-black italic uppercase tracking-tighter">{activeGroup.title}</h2>
                    <div className="flex flex-wrap gap-2 mt-4">
                      {members.map(m => (
                        <span key={m.id} className="bg-indigo-800/50 text-indigo-100 px-3 py-1 rounded-xl text-xs font-bold border border-indigo-700/50">
                          {m.name}
                        </span>
                      ))}
                      <button 
                        onClick={() => setShowAddMember(true)}
                        className="bg-indigo-700 text-white px-3 py-1 rounded-xl text-xs font-bold hover:bg-white hover:text-indigo-900 transition-colors flex items-center gap-1 border border-white/20"
                      >
                        <UserPlus className="w-3 h-3" /> Add person
                      </button>
                    </div>
                  </div>

                  <div className="flex gap-3">
                    <button 
                      onClick={() => {
                        setIsEditing(false);
                        setEditingExpenseId(null);
                        setExpenseForm({
                          title: '',
                          amount: '',
                          date: new Date().toISOString().split('T')[0],
                          paidBy: '',
                          splits: members.map(m => ({ memberId: m.id, amount: '0', selected: true }))
                        });
                        setShowAddExpense(true);
                      }}
                      className="bg-white text-indigo-900 px-8 py-3 rounded-2xl font-black text-sm uppercase tracking-tighter hover:bg-indigo-50 transition-colors shadow-lg active:scale-95"
                    >
                      Record Expense
                    </button>
                    <button 
                      onClick={async () => {
                        if(window.confirm('Delete this group?')) {
                          await deleteGroup(activeGroup.id);
                          fetchGroups();
                          setActiveGroup(null);
                        }
                      }}
                      className="p-3 bg-red-500/20 text-red-300 rounded-2xl hover:bg-red-500 hover:text-white transition-all underline-none border-none"
                    >
                      <Trash2 className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Group Balances & Settlements */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-white border rounded-[32px] p-8 shadow-sm">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center text-indigo-600">
                      <DollarSign className="w-5 h-5" />
                    </div>
                    <h3 className="text-sm font-black uppercase text-slate-800 tracking-widest">Net Balances</h3>
                  </div>
                  <div className="space-y-3">
                    {balances.map(b => (
                      <div key={b.id} className="flex items-center justify-between p-3 rounded-2xl bg-slate-50">
                        <span className="font-bold text-slate-700">{b.name}</span>
                        <span className={`font-black ${b.balance >= 0 ? 'text-emerald-600' : 'text-rose-500'}`}>
                          {b.balance >= 0 ? '+' : ''}${Math.abs(b.balance).toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white border rounded-[32px] p-8 shadow-sm">
                  <div className="flex items-center gap-3 mb-6">
                    <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center text-emerald-600">
                      <HandCoins className="w-5 h-5" />
                    </div>
                    <h3 className="text-sm font-black uppercase text-slate-800 tracking-widest">Suggested Settlements</h3>
                  </div>
                  <div className="space-y-3">
                    {settlements.length === 0 ? (
                      <p className="text-center py-4 text-slate-400 font-bold italic text-sm">Everyone is settled up!</p>
                    ) : (
                      settlements.map((s, idx) => (
                        <div key={idx} className="flex items-center gap-3 p-3 rounded-2xl bg-emerald-50/50 border border-emerald-100">
                          <span className="font-bold text-slate-700 text-sm whitespace-nowrap">{s.from}</span>
                          <ArrowRight className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                          <span className="font-bold text-slate-700 text-sm whitespace-nowrap">{s.to}</span>
                          <span className="ml-auto font-black text-emerald-700">${s.amount.toFixed(2)}</span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>

              <div className="space-y-6">
                <h3 className="text-lg font-black uppercase text-slate-400 tracking-widest pl-4">Expense History</h3>
                <div className="space-y-4">
                  {expenses.length === 0 ? (
                    <div className="bg-white border rounded-[32px] p-12 text-center">
                      <Receipt className="w-16 h-16 text-slate-200 mx-auto mb-4" />
                      <p className="text-slate-400 font-bold uppercase tracking-widest">No expenses recorded yet</p>
                    </div>
                  ) : (
                    expenses.map(expense => (
                      <div key={expense.id} className="bg-white border rounded-[32px] overflow-hidden shadow-sm hover:shadow-md transition-shadow">
                        <div className="p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
                          <div className="flex items-center gap-4">
                            <div className="w-12 h-12 bg-indigo-50 rounded-2xl flex items-center justify-center text-indigo-600">
                              <Receipt className="w-6 h-6" />
                            </div>
                            <div>
                              <p className="font-black text-slate-900 text-lg uppercase tracking-tight">{expense.title}</p>
                              <p className="text-xs font-bold text-slate-400 uppercase tracking-tighter">
                                Paid by <span className="text-indigo-600">{expense.paidByName}</span> • {format(new Date(expense.date), 'MMMM d, yyyy')}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-6">
                            <div className="text-right">
                              <p className="text-2xl font-black text-slate-900 tracking-tighter">${expense.total_amount.toLocaleString()}</p>
                            </div>
                            <div className="flex gap-2">
                              <button 
                                onClick={() => handleEditExpense(expense)}
                                className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-xl transition-all"
                              >
                                <Edit3 className="w-4 h-4" />
                              </button>
                              <button 
                                onClick={() => handleDeleteExpense(expense.id)}
                                className="p-2 text-slate-400 hover:text-rose-500 hover:bg-rose-50 rounded-xl transition-all"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="bg-slate-50/50 border-t px-6 py-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                          {expense.splits.map((split: any) => {
                            if (split.memberId === expense.paidByMemberId) return null;
                            return (
                              <div key={split.id} className="bg-white p-3 rounded-2xl border shadow-xs flex items-center justify-between gap-3">
                                <div className="space-y-0.5">
                                  <p className="text-xs font-black text-slate-900 line-clamp-1">{split.memberName}</p>
                                  <p className="text-[10px] font-bold text-indigo-600">${split.amount.toFixed(2)}</p>
                                </div>
                                <div className="flex gap-1">
                                  {split.is_cleared ? (
                                    <span className="p-1.5 bg-emerald-100 text-emerald-600 rounded-lg">
                                      <CheckCircle2 className="w-4 h-4" />
                                    </span>
                                  ) : (
                                    <div className="flex gap-1">
                                      <button 
                                        onClick={() => handleClearSplit(expense.id, split.memberId)}
                                        className="p-1.5 bg-slate-100 text-slate-400 hover:bg-emerald-500 hover:text-white rounded-lg transition-all"
                                      >
                                        <CheckCircle2 className="w-4 h-4" />
                                      </button>
                                      <button 
                                        onClick={() => {
                                          const member = members.find(m => m.id === split.memberId);
                                          sendReminder(member, expense, split.amount);
                                        }}
                                        className="p-1.5 bg-emerald-50 text-emerald-600 hover:bg-emerald-600 hover:text-white rounded-lg transition-all"
                                      >
                                        <MessageCircle className="w-4 h-4" />
                                      </button>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center p-20 bg-white border border-dashed rounded-[40px] text-slate-300">
               <Share2 className="w-20 h-20 mb-6" />
               <p className="text-xl font-bold uppercase tracking-widest italic">Select or Create a Group to Begin</p>
            </div>
          )}
        </div>
      </div>

      <AnimatePresence>
        {showCreateGroup && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowCreateGroup(false)} className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" />
            <motion.div initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }} className="relative bg-white w-full max-w-md rounded-[32px] overflow-hidden p-8 space-y-6">
              <h2 className="text-2xl font-bold italic uppercase tracking-tighter">New Group Title</h2>
              <form onSubmit={handleCreateGroup} className="space-y-6">
                <input required className="w-full px-6 py-4 bg-slate-50 rounded-2xl font-bold border-none text-slate-900" placeholder="e.g. Summer Trip" value={groupTitle} onChange={(e) => setGroupTitle(e.target.value)} />
                <button type="submit" className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold uppercase shadow-xl">CREATE GROUP</button>
              </form>
            </motion.div>
          </div>
        )}

        {showAddMember && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowAddMember(false)} className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" />
            <motion.div initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }} className="relative bg-white w-full max-w-md rounded-[32px] p-8 space-y-6">
              <h2 className="text-2xl font-bold italic uppercase tracking-tighter">Invite Person</h2>
              <form onSubmit={handleAddMember} className="space-y-4">
                <input required className="w-full px-5 py-3 bg-slate-50 rounded-xl font-bold border-none text-slate-900" placeholder="Name" value={memberName} onChange={(e) => setMemberName(e.target.value)} />
                <input className="w-full px-5 py-3 bg-slate-50 rounded-xl font-bold border-none text-slate-900" placeholder="Whatsapp Number" value={memberPhone} onChange={(e) => setMemberPhone(e.target.value)} />
                <input type="email" className="w-full px-5 py-3 bg-slate-50 rounded-xl font-bold border-none text-slate-900" placeholder="Email (Optional)" value={memberEmail} onChange={(e) => setMemberEmail(e.target.value)} />
                <button type="submit" className="w-full py-4 bg-indigo-600 text-white rounded-2xl font-bold uppercase shadow-xl">ADD TO GROUP</button>
              </form>
            </motion.div>
          </div>
        )}

        {showAddExpense && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => { setShowAddExpense(false); setIsEditing(false); }} className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" />
            <motion.div initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.9, y: 20 }} className="relative bg-white w-full max-w-xl rounded-[40px] p-10 space-y-8 max-h-[90vh] overflow-y-auto no-scrollbar">
              <div className="flex justify-between items-center">
                <h2 className="text-3xl font-bold italic uppercase tracking-tighter">{isEditing ? 'Edit Expense' : 'Record Shared Expense'}</h2>
                <button onClick={() => { setShowAddExpense(false); setIsEditing(false); }} className="p-2 hover:bg-slate-100 rounded-full transition-colors"><X className="w-6 h-6" /></button>
              </div>
              <form onSubmit={handleAddExpense} className="space-y-6">
                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest ml-2">Title</label>
                  <input required className="w-full px-6 py-4 bg-slate-50 rounded-2xl font-bold border-none text-xl text-slate-900" placeholder="What for?" value={expenseForm.title} onChange={(e) => setExpenseForm({...expenseForm, title: e.target.value})} />
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest ml-2">Total Amount</label>
                    <input required type="number" step="0.01" className="w-full px-6 py-4 bg-slate-50 rounded-2xl font-bold border-none text-xl text-slate-900" placeholder="0.00" value={expenseForm.amount} onChange={(e) => setExpenseForm({...expenseForm, amount: e.target.value})} />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest ml-2">Date</label>
                    <input type="date" className="w-full px-6 py-4 bg-slate-50 rounded-2xl font-bold border-none text-slate-900" value={expenseForm.date} onChange={(e) => setExpenseForm({...expenseForm, date: e.target.value})} />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest ml-2">Paid By</label>
                  <select required className="w-full px-6 py-4 bg-slate-50 rounded-2xl font-bold border-none text-slate-900" value={expenseForm.paidBy} onChange={(e) => setExpenseForm({...expenseForm, paidBy: e.target.value})}>
                    <option value="">Who paid?</option>
                    {members.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </select>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between px-2">
                    <label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">Split Among Members</label>
                    <button 
                      type="button" 
                      onClick={handleAutoSplit}
                      className="text-[10px] font-black uppercase text-indigo-600 hover:text-indigo-800 transition-colors bg-indigo-50 px-3 py-1.5 rounded-lg border border-indigo-100"
                    >
                      Equal Auto-Split
                    </button>
                  </div>
                  <div className="space-y-3">
                    {expenseForm.splits.map((s, idx) => {
                      const member = members.find(m => m.id === s.memberId);
                      return (
                        <div key={s.memberId} className={`flex items-center gap-4 p-3 rounded-2xl border transition-all ${s.selected ? 'bg-indigo-50/50 border-indigo-200' : 'bg-slate-50 border-slate-100 opacity-60'}`}>
                          <button 
                            type="button"
                            onClick={() => {
                              const newSplits = [...expenseForm.splits];
                              newSplits[idx].selected = !newSplits[idx].selected;
                              setExpenseForm({...expenseForm, splits: newSplits});
                            }}
                            className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center transition-all ${s.selected ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-slate-300'}`}
                          >
                            {s.selected && <CheckCircle2 className="w-4 h-4" />}
                          </button>
                          <span className="flex-1 font-bold text-slate-700">{member?.name}</span>
                          <div className="relative w-32">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-black text-slate-400">$</span>
                            <input 
                              type="number"
                              step="0.01"
                              disabled={!s.selected}
                              className="w-full pl-6 pr-4 py-2 bg-white rounded-xl border border-slate-200 text-right font-black text-slate-900 text-sm focus:ring-1 focus:ring-indigo-600 outline-none"
                              value={s.amount}
                              onChange={(e) => {
                                const newSplits = [...expenseForm.splits];
                                newSplits[idx].amount = e.target.value;
                                setExpenseForm({...expenseForm, splits: newSplits});
                              }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-4">
                  <button type="submit" className="w-full py-5 bg-indigo-900 text-white rounded-3xl font-bold uppercase shadow-2xl shadow-indigo-900/20 active:scale-95 transition-all text-lg tracking-widest italic">
                    {isEditing ? 'SAVE CHANGES' : 'RECORD EXPENSE'}
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
