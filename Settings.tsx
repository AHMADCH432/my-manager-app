import { useState } from 'react';
import { User, Wallet, Tag, Palette, ShieldCheck, Database, Trash2, Plus } from 'lucide-react';

export default function Settings() {
  const [activeTab, setActiveTab] = useState('accounts');

  const tabs = [
    { id: 'accounts', label: 'Accounts', icon: Wallet },
    { id: 'categories', label: 'Categories', icon: Tag },
    { id: 'appearance', label: 'Appearance', icon: Palette },
    { id: 'security', label: 'Security', icon: ShieldCheck },
    { id: 'data', label: 'Data', icon: Database },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-800">Settings</h1>
        <p className="text-sm font-medium text-slate-500">Configure your personal preferences and enterprise data controls.</p>
      </div>

      <div className="flex flex-col md:flex-row gap-8">
        <aside className="w-full md:w-64 flex flex-col gap-1">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`
                w-full flex items-center px-4 py-3 rounded-lg font-bold text-sm transition-all border-r-4
                ${activeTab === tab.id 
                  ? 'bg-brand-blue/5 text-brand-blue border-brand-amber shadow-sm' 
                  : 'text-slate-500 hover:bg-slate-50 border-transparent'}
              `}
            >
              <tab.icon className={`w-5 h-5 mr-3 ${activeTab === tab.id ? 'opacity-100' : 'opacity-60'}`} />
              {tab.label}
            </button>
          ))}
        </aside>

        <div className="flex-1 space-y-6">
          <div className="bg-white rounded-xl p-8 border border-slate-100 shadow-md">
            {activeTab === 'accounts' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold text-slate-800">Linked Accounts</h2>
                  <button className="flex items-center px-4 py-2 bg-brand-blue text-white rounded-lg font-bold text-xs uppercase tracking-wider shadow-md hover:scale-105 transition-transform">
                    <Plus className="w-4 h-4 mr-2" /> Add Account
                  </button>
                </div>
                <div className="grid gap-3">
                  {['Chase Checking', 'AMEX Gold', 'Marcus Savings'].map((acc, i) => (
                    <div key={acc} className="flex items-center justify-between p-4 bg-slate-50 rounded-lg border border-slate-100 group hover:border-brand-blue/20 transition-colors">
                      <div className="flex items-center gap-4">
                        <div className={`w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold text-lg ${i === 0 ? 'bg-green-500' : i === 1 ? 'bg-red-500' : 'bg-brand-blue'}`}>
                          {acc[0]}
                        </div>
                        <div>
                          <h4 className="font-bold text-slate-700 text-sm">{acc}</h4>
                          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{i === 2 ? 'Savings' : 'External'}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button className="p-2 text-slate-400 hover:text-brand-blue hover:bg-brand-blue/5 rounded-lg"><User className="w-4 h-4" /></button>
                        <button className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'appearance' && (
              <div className="space-y-8">
                <div>
                  <h2 className="text-xl font-bold text-slate-800 mb-6">Visual Style</h2>
                  <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 border-2 border-brand-blue rounded-xl bg-white shadow-sm ring-4 ring-brand-blue/10">
                      <div className="w-full h-20 rounded-lg bg-slate-100 mb-4" />
                      <p className="font-bold text-center text-sm text-brand-blue">Professional Blue</p>
                    </div>
                    <div className="p-4 border-2 border-transparent hover:border-slate-300 rounded-xl bg-slate-900 transition-colors">
                      <div className="w-full h-20 rounded-lg bg-slate-800 mb-4" />
                      <p className="font-bold text-center text-sm text-slate-100">Midnight Enterprise</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-4 pt-6 border-t border-slate-100">
                  <h3 className="font-bold text-slate-400 uppercase text-[10px] tracking-[0.2em]">Interface Preferences</h3>
                  <div className="flex items-center justify-between p-4 bg-slate-50 rounded-lg">
                    <div>
                      <p className="font-bold text-sm text-slate-700">Compact Dashboard</p>
                      <p className="text-xs text-slate-500 font-medium">Increase data density for analytical overview</p>
                    </div>
                    <div className="w-10 h-5 bg-brand-blue rounded-full relative">
                      <div className="absolute right-1 top-1 w-3 h-3 bg-white rounded-full" />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'data' && (
              <div className="space-y-8">
                <h2 className="text-xl font-bold">Data Management</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="p-6 bg-brand-blue/5 rounded-xl border border-brand-blue/10">
                    <h3 className="font-bold text-slate-800 mb-2">Manual Backup</h3>
                    <p className="text-xs text-slate-500 mb-4 font-medium">Download a complete snapshot of your database in SQLite format.</p>
                    {JSON.parse(localStorage.getItem('user') || '{}').role === 'admin' || JSON.parse(localStorage.getItem('user') || '{}').is_admin === 1 ? (
                      <a 
                        href="/api/admin/backup/download" 
                        className="inline-block px-4 py-2 bg-brand-blue text-white rounded-lg font-bold text-sm hover:scale-105 active:scale-95 transition-transform"
                      >
                        Download .sqlite
                      </a>
                    ) : (
                      <div className="p-3 bg-amber-50 text-amber-700 text-[10px] font-black uppercase rounded-lg border border-amber-100 italic">
                        Admin authorization required for database export
                      </div>
                    )}
                  </div>
                  <div className="p-6 bg-brand-amber/5 rounded-xl border border-brand-amber/10">
                    <h3 className="font-bold text-slate-800 mb-2">Cloud Sync</h3>
                    <p className="text-xs text-slate-500 mb-4 font-medium">Automate backups to Google Drive or Dropbox (Coming Soon).</p>
                    <div className="flex gap-2">
                       <button className="px-3 py-2 bg-white border border-slate-200 text-slate-600 rounded-lg font-bold text-xs flex items-center gap-2 opacity-50 cursor-not-allowed">
                         <span>Google Drive</span>
                       </button>
                       <button className="px-3 py-2 bg-white border border-slate-200 text-slate-600 rounded-lg font-bold text-xs flex items-center gap-2 opacity-50 cursor-not-allowed">
                         <span>Dropbox</span>
                       </button>
                    </div>
                  </div>
                </div>

                <div className="p-6 bg-slate-50 rounded-xl border border-slate-100">
                  <h3 className="font-bold text-slate-800 mb-2 text-sm uppercase tracking-widest">Backup Policy</h3>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-sm font-medium text-slate-600">Daily Automated Backups</span>
                    <div className="w-10 h-5 bg-brand-blue rounded-full relative">
                      <div className="absolute right-1 top-1 w-3 h-3 bg-white rounded-full" />
                    </div>
                  </div>
                  <div className="flex items-center justify-between py-2">
                    <span className="text-sm font-medium text-slate-600">Save Receipts to Cloud</span>
                    <div className="w-10 h-5 bg-slate-300 rounded-full relative">
                      <div className="absolute left-1 top-1 w-3 h-3 bg-white rounded-full" />
                    </div>
                  </div>
                </div>

                <div className="p-6 bg-red-50 rounded-xl border border-red-100">
                  <h3 className="font-bold mb-2 text-red-600">Factory Reset</h3>
                  <p className="text-xs text-slate-600 mb-4 font-medium">Permanently remove all your financial data and account settings.</p>
                  <button className="px-4 py-2 bg-red-600 text-white rounded-lg font-bold text-sm hover:bg-red-700 transition-colors">Delete All Data</button>
                </div>
              </div>
            )}
            
            {!['accounts', 'appearance', 'data'].includes(activeTab) && (
              <div className="p-20 text-center">
                <p className="text-slate-400 font-bold italic">This module is coming soon.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
