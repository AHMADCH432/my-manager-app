import { useState, useEffect } from 'react';
import { TrendingUp, TrendingDown, DollarSign, PiggyBank, ArrowRight, BrainCircuit } from 'lucide-react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts';
import api from '../services/api';
import { motion } from 'motion/react';

const COLORS = ['#1E3A8A', '#3B82F6', '#60A5FA', '#93C5FD', '#BFDBFE'];

export default function Dashboard() {
  const [summary, setSummary] = useState<any>(null);
  const [recentTransactions, setRecentTransactions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      try {
        const [sumRes, transRes] = await Promise.all([
          api.get('/analytics/summary'),
          api.get('/transactions?limit=5')
        ]);
        setSummary(sumRes.data);
        setRecentTransactions(transRes.data.slice(0, 5));
      } catch (error) {
        console.error('Error fetching dashboard data:', error);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, []);

  if (loading) return (
    <div className="space-y-6 p-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map(i => (
          <div key={i} className="h-32 bg-slate-100 rounded-xl animate-pulse" />
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 h-[450px] bg-slate-100 rounded-xl animate-pulse" />
        <div className="h-[450px] bg-slate-100 rounded-xl animate-pulse" />
      </div>
    </div>
  );

  const kpis = [
    { label: 'Net Worth', value: summary?.netWorth || 0, icon: DollarSign, color: 'text-brand-blue', border: 'border-brand-light-blue', trend: '+2.4% vs last month', trendColor: 'text-green-500' },
    { label: 'Monthly Income', value: summary?.totalIncome || 0, icon: TrendingUp, color: 'text-brand-blue', border: 'border-green-500', trend: '2 active sources', trendColor: 'text-slate-400' },
    { label: 'Monthly Expenses', value: summary?.totalExpenses || 0, icon: TrendingDown, color: 'text-brand-blue', border: 'border-red-500', trend: '$120 over budget', trendColor: 'text-red-400' },
    { label: 'Savings Rate', value: '62.8%', icon: PiggyBank, color: 'text-brand-blue', border: 'border-brand-amber', trend: 'Target: 50.0%', trendColor: 'text-brand-light-blue' },
  ];

  const chartData = summary?.trend?.map((t: any) => ({
    name: new Date(t.month + '-01').toLocaleString('default', { month: 'short' }),
    income: t.income,
    expense: t.expense
  })) || [];

  const pieData = summary?.categories || [];

  return (
    <div className="space-y-6">
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi, i) => (
          <motion.div
            key={kpi.label}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.1 }}
            className={`bg-white p-4 rounded-xl shadow-md border-t-4 ${kpi.border}`}
          >
            <p className="text-xs text-slate-500 uppercase tracking-wider font-semibold mb-1">{kpi.label}</p>
            <p className="text-2xl font-bold text-brand-blue">
              {typeof kpi.value === 'number' ? `$${kpi.value.toLocaleString(undefined, { minimumFractionDigits: 2 })}` : kpi.value}
            </p>
            <p className={`text-[10px] ${kpi.trendColor} mt-2 font-medium`}>{kpi.trend}</p>
          </motion.div>
        ))}
      </div>

      {/* Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl shadow-md p-5 flex flex-col">
          <div className="flex justify-between items-center mb-4">
            <h3 className="font-bold text-slate-700">Spending Trend</h3>
            <div className="flex gap-2">
              <div className="flex items-center gap-1">
                <span className="w-3 h-3 bg-brand-blue rounded-sm"></span>
                <span className="text-[10px] text-slate-500 font-medium">Income</span>
              </div>
              <div className="flex items-center gap-1">
                <span className="w-3 h-3 bg-brand-light-blue rounded-sm"></span>
                <span className="text-[10px] text-slate-500 font-medium">Expense</span>
              </div>
            </div>
          </div>
          <div style={{width:'100%',height:400}}><ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="colorInc" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1E3A8A" stopOpacity={0.1}/>
                    <stop offset="95%" stopColor="#1E3A8A" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 10, fontWeight: 700}} />
                <YAxis axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 10}} />
                <Tooltip />
                <Area type="monotone" dataKey="income" stroke="#1E3A8A" strokeWidth={2} fill="url(#colorInc)" />
                <Area type="monotone" dataKey="expense" stroke="#3B82F6" strokeWidth={2} fill="transparent" />
              </AreaChart>
            </ResponsiveContainer></div>
        </div>

        <div className="bg-white rounded-xl shadow-md p-5 flex flex-col">
          <h3 className="font-bold text-slate-700 mb-4">Category Breakdown</h3>
          <div className="flex-1 flex items-center justify-center relative">
            <div style={{width:'100%',height:400}}><ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={pieData}
                    innerRadius={50}
                    outerRadius={70}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {pieData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer></div>
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <span className="font-bold text-slate-700 text-sm">$3.1k</span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 mt-4">
            {pieData.map((item, i) => (
              <div key={item.name} className="flex items-center gap-2 text-[10px] font-medium text-slate-600">
                <div className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[i % COLORS.length] }} />
                {item.name}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl shadow-md overflow-hidden flex flex-col">
          <div className="px-5 py-3 border-b border-slate-100 flex justify-between items-center bg-white">
            <h3 className="font-bold text-slate-700">Recent Transactions</h3>
            <button className="text-xs text-brand-light-blue font-bold hover:underline">View All</button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 text-slate-400 uppercase font-bold text-[10px] tracking-widest">
                <tr className="border-b border-slate-100">
                  <th className="px-5 py-3">Date</th>
                  <th className="px-5 py-3">Merchant</th>
                  <th className="px-5 py-3">Account</th>
                  <th className="px-5 py-3 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentTransactions.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-50">
                    <td className="px-5 py-3 text-slate-500 font-medium">{t.date}</td>
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-700">{t.merchant}</span>
                        <span className="px-1.5 py-0.5 bg-slate-100 rounded text-[9px] text-slate-500 font-bold uppercase tracking-tighter">#{t.categoryName}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3">
                      <span 
                        className="px-2 py-0.5 rounded-full text-[10px] font-bold text-white shadow-sm"
                        style={{ backgroundColor: t.accountColor || '#94a3b8' }}
                      >
                        {t.accountName}
                      </span>
                    </td>
                    <td className={`px-5 py-3 text-right font-bold text-slate-700`}>
                      ${Math.abs(t.amount).toLocaleString(undefined, { minimumFractionDigits: 2 })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-brand-blue text-white rounded-xl shadow-md p-5 flex flex-col">
          <div className="flex items-center gap-2 mb-4">
            <span className="text-xl">✨</span>
            <h3 className="font-bold">AI Insights</h3>
          </div>
          <div className="space-y-4">
            <div className="p-3 bg-white/10 rounded-lg border border-white/10">
              <p className="text-xs font-semibold text-brand-amber mb-1">Anomaly Detected</p>
              <p className="text-[11px] leading-relaxed opacity-90">Grocery spending is 45% higher than your 30-day average. Visit your gallery to review recent receipts.</p>
            </div>
            <div className="p-3 bg-white/10 rounded-lg border border-white/10">
              <p className="text-xs font-semibold text-green-300 mb-1">Savings Opportunity</p>
              <p className="text-[11px] leading-relaxed opacity-90">Switching your Netflix subscription to annual could save you $24.20 per year.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
