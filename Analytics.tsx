import { useState } from 'react';
import { 
  BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  ComposedChart, Area
} from 'recharts';
import { Settings2, Share2, Download, Filter } from 'lucide-react';

const mockTrendData = [
  { month: 'Jan', income: 4500, expenses: 3200 },
  { month: 'Feb', income: 4200, expenses: 2800 },
  { month: 'Mar', income: 5100, expenses: 4000 },
  { month: 'Apr', income: 4800, expenses: 3100 },
  { month: 'May', income: 5500, expenses: 2900 },
];

export default function Analytics() {
  const [chartType, setChartType] = useState('composed');

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Custom Analytics</h1>
          <p className="text-slate-500">Dive deep into your spending architecture.</p>
        </div>
        <div className="flex gap-2">
          <button className="flex items-center px-4 py-2 bg-white dark:bg-slate-800 border dark:border-slate-700 rounded-xl font-bold text-sm shadow-sm group">
            <Share2 className="w-4 h-4 mr-2 group-hover:text-blue-900" /> Share
          </button>
          <button className="flex items-center px-4 py-2 bg-white dark:bg-slate-800 border dark:border-slate-700 rounded-xl font-bold text-sm shadow-sm group">
            <Download className="w-4 h-4 mr-2 group-hover:text-blue-900" /> Export
          </button>
          <button className="flex items-center px-4 py-2 bg-blue-900 text-white rounded-xl font-bold text-sm shadow-md">
            <Settings2 className="w-4 h-4 mr-2" /> Builder
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-8">
        <aside className="space-y-6">
          <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border dark:border-slate-700 shadow-sm space-y-6">
            <div>
              <label className="block text-xs font-black text-slate-400 uppercase tracking-[0.2em] mb-3">Chart Type</label>
              <div className="grid grid-cols-2 gap-2">
                {['composed', 'bar', 'line', 'area'].map(type => (
                  <button 
                    key={type}
                    onClick={() => setChartType(type)}
                    className={`p-2 text-xs font-bold rounded-lg border transition-all truncate uppercase ${chartType === type ? 'bg-blue-900 border-blue-900 text-white' : 'bg-slate-50 dark:bg-slate-900 border-transparent hover:border-slate-200'}`}
                  >
                    {type}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-black text-slate-400 uppercase tracking-[0.2em] mb-3">Dimensions</label>
              <div className="space-y-2">
                <div className="flex items-center p-3 bg-slate-50 dark:bg-slate-900 rounded-xl">
                  <div className="w-2 h-2 rounded-full bg-blue-900 mr-3" />
                  <span className="text-sm font-bold">Income</span>
                </div>
                <div className="flex items-center p-3 bg-slate-50 dark:bg-slate-900 rounded-xl">
                  <div className="w-2 h-2 rounded-full bg-rose-500 mr-3" />
                  <span className="text-sm font-bold">Expenses</span>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-black text-slate-400 uppercase tracking-[0.2em] mb-3">Group By</label>
              <select className="w-full p-3 bg-slate-50 dark:bg-slate-900 rounded-xl border-none font-bold text-sm">
                <option>Month</option>
                <option>Quarter</option>
                <option>Category</option>
                <option>Account</option>
              </select>
            </div>
            
            <button className="w-full py-4 bg-slate-100 dark:bg-slate-900 text-slate-500 font-bold rounded-xl text-sm border-2 border-dashed border-slate-200 dark:border-slate-700 flex items-center justify-center">
              <Filter className="w-4 h-4 mr-2" /> Add Filter
            </button>
          </div>
        </aside>

        <div className="lg:col-span-3 space-y-6">
          <div className="bg-white dark:bg-slate-800 p-8 rounded-3xl border dark:border-slate-700 shadow-sm">
            <div className="flex items-center justify-between mb-8">
              <h3 className="text-xl font-bold italic tracking-tight">Financial Performance Architecture</h3>
              <div className="flex items-center gap-4 text-xs font-bold uppercase tracking-widest text-slate-400">
                <div className="flex items-center"><div className="w-3 h-3 rounded-full bg-blue-900 mr-2" /> Income</div>
                <div className="flex items-center"><div className="w-3 h-3 rounded-full bg-rose-500 mr-2" /> Expenses</div>
              </div>
            </div>
            <div style={{width:'100%',height:400}}><ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={mockTrendData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="month" axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 12, fontWeight: 700}} dy={10} />
                  <YAxis axisLine={false} tickLine={false} tick={{fill: '#94a3b8', fontSize: 12, fontWeight: 700}} />
                  <Tooltip 
                    contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)', padding: '16px' }}
                  />
                  <Bar dataKey="income" fill="#1E3A8A" radius={[4, 4, 0, 0]} barSize={40} />
                  <Bar dataKey="expenses" fill="#f43f5e" radius={[4, 4, 0, 0]} barSize={40} />
                  <Line type="monotone" dataKey="income" stroke="#10b981" strokeWidth={3} dot={{ r: 4, strokeWidth: 2, fill: '#fff' }} />
                </ComposedChart>
              </ResponsiveContainer></div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border dark:border-slate-700 flex items-center justify-between">
              <div>
                <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1">Average Monthly Expense</p>
                <h4 className="text-2xl font-black italic">$3,240</h4>
              </div>
              <div className="w-12 h-12 bg-rose-50 rounded-full flex items-center justify-center text-rose-500">
                <BarChart className="w-6 h-6" />
              </div>
            </div>
            <div className="bg-white dark:bg-slate-800 p-6 rounded-2xl border dark:border-slate-700 flex items-center justify-between">
              <div>
                <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-1">Projected Annual Savings</p>
                <h4 className="text-2xl font-black italic text-blue-900">$22,500</h4>
              </div>
              <div className="w-12 h-12 bg-blue-50 rounded-full flex items-center justify-center text-blue-900">
                <LineChart className="w-6 h-6" />
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
