import React, { useState, useEffect, useMemo } from 'react';
import { 
  getAdminUsers, 
  deleteAdminUser, 
  getAdminTransactions, 
  getAdminStats, 
  updateAdminUserRole,
  requestAdminBackup,
  suspendUser,
  verifyUserKYC,
  getAdminGroups,
  getAdminAuditLogs,
  getAdminSupportTickets,
  updateSupportTicket,
  getFraudAlerts,
  updateFraudStatus,
  getAppConfig,
  updateAppConfig,
  changeAdminPassword,
  triggerAdminDeploy,
  uploadAdminLogo
} from '../services/api';
import { 
  Users, 
  Receipt, 
  Trash2, 
  Shield, 
  User as UserIcon, 
  TrendingUp, 
  DollarSign, 
  Activity,
  AlertCircle,
  BarChart3,
  Settings as SettingsIcon,
  Download,
  Calendar,
  Search,
  ShieldAlert,
  MessageSquare,
  History,
  CheckCircle2,
  XCircle,
  UserCheck,
  Ban,
  ArrowUpRight,
  ArrowDownRight,
  Filter,
  MoreVertical,
  Bell,
  Globe,
  Database,
  Lock,
  Cpu,
  Palette,
  Key,
  Zap,
  Wifi,
  Mail,
  MessageCircle,
  Box,
  Terminal,
  Server,
  Upload
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { format } from 'date-fns';
import Cropper from 'react-easy-crop';
import getCroppedImg from '../lib/image-utils';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  PieChart, Pie, Cell, LineChart, Line, BarChart, Bar, Legend
} from 'recharts';

type TabType = 'dashboard' | 'users' | 'identity' | 'security' | 'deployment' | 'config' | 'activity' | 'support';

export default function Admin() {
  const [activeTab, setActiveTab] = useState<TabType>('dashboard');
  const [users, setUsers] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [groups, setGroups] = useState<any[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [supportTickets, setSupportTickets] = useState<any[]>([]);
  const [fraudAlerts, setFraudAlerts] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [config, setConfig] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [newAdminPassword, setNewAdminPassword] = useState('');
  const [passwordChangeLoading, setPasswordChangeLoading] = useState(false);
  const [passwordChangeSuccess, setPasswordChangeSuccess] = useState(false);
  const [logoUploadLoading, setLogoUploadLoading] = useState(false);
  const logoInputRef = React.useRef<HTMLInputElement>(null);

  // Logo Cropping State
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [tempImage, setTempImage] = useState<string | null>(null);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<any>(null);
  const [isCropping, setIsCropping] = useState(false);

  useEffect(() => {
    fetchData();
  }, [activeTab]);

  const fetchData = async () => {
    setLoading(true);
    try {
      // Basic data needed for most tabs
      const [statsRes, userRes] = await Promise.all([
        getAdminStats(),
        getAdminUsers()
      ]);
      setStats(statsRes.data);
      setUsers(userRes.data);

      // Load tab-specific data
      if (activeTab === 'activity') {
        const [auditRes, trxRes, fraudRes] = await Promise.all([
          getAdminAuditLogs(),
          getAdminTransactions(),
          getFraudAlerts()
        ]);
        setAuditLogs(auditRes.data);
        setTransactions(trxRes.data);
        setFraudAlerts(fraudRes.data);
      } else if (activeTab === 'support') {
        const res = await getAdminSupportTickets();
        setSupportTickets(res.data);
      } else if (activeTab === 'identity' || activeTab === 'security' || activeTab === 'config') {
        const res = await getAppConfig();
        setConfig(res.data);
      }
      
      setError(null);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to fetch admin data');
    } finally {
      setLoading(false);
    }
  };

  const handleSuspendUser = async (id: number, suspended: boolean) => {
    try {
      await suspendUser(id, suspended);
      fetchData();
    } catch (err) {
      alert('Action failed');
    }
  };

  const handleVerifyKYC = async (id: number, status: string) => {
    try {
      await verifyUserKYC(id, status);
      fetchData();
    } catch (err) {
      alert('Action failed');
    }
  };

  const handleUpdateConfig = async (key: string, value: string) => {
    try {
      await updateAppConfig(key, value);
      fetchData();
      // Dispatch custom event to notify Layout to update logo colors
      window.dispatchEvent(new CustomEvent('app-config-updated'));
    } catch (err) {
      alert('Update failed');
    }
  };

  const onCropComplete = (_: any, croppedAreaPixels: any) => {
    setCroppedAreaPixels(croppedAreaPixels);
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.addEventListener('load', () => {
      setTempImage(reader.result as string);
      setIsCropping(true);
    });
    reader.readAsDataURL(file);
  };

  const handleConfirmCrop = async () => {
    if (!tempImage || !croppedAreaPixels) return;

    try {
      setLogoUploadLoading(true);
      const croppedImageBlob = await getCroppedImg(tempImage, croppedAreaPixels);
      if (!croppedImageBlob) throw new Error('Crop failed');

      const formData = new FormData();
      formData.append('logo', croppedImageBlob, 'logo.png');

      await uploadAdminLogo(formData);
      fetchData();
      window.dispatchEvent(new CustomEvent('app-config-updated'));
      setIsCropping(false);
      setTempImage(null);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Logo upload failed');
    } finally {
      setLogoUploadLoading(false);
      if (logoInputRef.current) logoInputRef.current.value = '';
    }
  };

  const getLogoRadius = (shape: string) => {
    switch (shape) {
      case 'square': return '12px';
      case 'rounded': return '28px';
      case 'pill': return '48px';
      case 'circle': return '9999px';
      case 'brutalist': return '0px';
      default: return '12px';
    }
  };

  const handleChangeAdminPassword = async () => {
    if (!newAdminPassword || newAdminPassword.length < 6) {
      alert('Password must be at least 6 characters');
      return;
    }
    setPasswordChangeLoading(true);
    setPasswordChangeSuccess(false);
    try {
      await changeAdminPassword(newAdminPassword);
      setPasswordChangeSuccess(true);
      setNewAdminPassword('');
      setTimeout(() => setPasswordChangeSuccess(false), 3000);
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to change password');
    } finally {
      setPasswordChangeLoading(false);
    }
  };

  const handleTriggerDeploy = async (action: string) => {
    if (!window.confirm(`Initiate ${action}? This will be logged in system audit.`)) return;
    try {
      await triggerAdminDeploy(action);
      alert(`${action} request sent successfully!`);
    } catch (err: any) {
      alert('Deployment trigger failed');
    }
  };

  const filteredUsers = useMemo(() => {
    return users.filter(u => 
      u.name.toLowerCase().includes(searchQuery.toLowerCase()) || 
      u.email.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [users, searchQuery]);

  if (loading && !stats) {
    return (
      <div className="flex flex-col md:flex-row min-h-screen bg-[#F8FAFC]">
        <div className="w-64 bg-slate-900 p-6 hidden md:block space-y-4">
           {Array(8).fill(0).map((_, i) => (
             <div key={i} className="h-10 bg-slate-800 rounded-xl animate-pulse" />
           ))}
        </div>
        <div className="flex-1 p-8 space-y-8">
          <div className="h-12 bg-slate-100 rounded-xl animate-pulse w-48" />
          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {Array(4).fill(0).map((_, i) => (
              <div key={i} className="h-32 bg-slate-100 rounded-3xl animate-pulse" />
            ))}
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div className="md:col-span-2 h-[400px] bg-slate-100 rounded-3xl animate-pulse" />
            <div className="h-[400px] bg-slate-100 rounded-3xl animate-pulse" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col md:flex-row">
      {/* Sidebar navigation */}
      <div className="w-full md:w-64 bg-slate-900 text-slate-400 p-6 flex flex-col gap-2">
        <div className="mb-8 p-2">
           <h1 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
             <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center">
               <Shield className="w-5 h-5 text-white" />
             </div>
             ADMIN PRO
           </h1>
           <p className="text-[10px] font-black text-slate-500 tracking-[0.2em] mt-1 uppercase">Cloud Management</p>
        </div>

        {[
          { id: 'dashboard', icon: BarChart3, label: 'Overview' },
          { id: 'users', icon: Users, label: 'User Directory' },
          { id: 'identity', icon: Palette, label: 'Identity' },
          { id: 'security', icon: Lock, label: 'Security' },
          { id: 'activity', icon: History, label: 'Activity' },
          { id: 'deployment', icon: Zap, label: 'Deployment' },
          { id: 'config', icon: SettingsIcon, label: 'Config' },
          { id: 'support', icon: MessageSquare, label: 'Support' },
        ].map(item => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id as TabType)}
            className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-bold transition-all ${
              activeTab === item.id ? 'bg-blue-600 text-white shadow-lg shadow-blue-900/20' : 'hover:bg-slate-800'
            }`}
          >
            <item.icon className="w-4 h-4" />
            {item.label}
          </button>
        ))}

        <div className="mt-auto pt-8 border-t border-slate-800">
           <div className="p-4 bg-slate-800/50 rounded-2xl">
              <p className="text-[10px] font-bold text-slate-500 uppercase mb-2">Server Status</p>
              <div className="flex items-center gap-2 text-emerald-400 text-[10px] font-black">
                <div className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></div>
                OPERATIONAL
              </div>
           </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto">
        {/* Top Header */}
        <header className="h-20 bg-white border-b border-slate-200 px-8 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-4">
             <h2 className="text-lg font-black text-slate-900 uppercase tracking-tighter">
               {activeTab.replace('_', ' ')}
             </h2>
             <div className="h-4 w-[2px] bg-slate-200"></div>
             <p className="text-xs text-slate-500 font-medium">May 15, 2026</p>
          </div>
          <div className="flex items-center gap-4">
            <button className="p-2 bg-slate-50 rounded-full text-slate-400 hover:text-blue-600 transition-colors">
              <Bell className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-3 bg-slate-50 p-1.5 pr-4 rounded-full border border-slate-200">
               <div className="w-8 h-8 rounded-full bg-blue-600 flex items-center justify-center font-bold text-white text-xs">
                 JD
               </div>
               <div>
                  <p className="text-xs font-bold text-slate-900">Chief Admin</p>
                  <p className="text-[10px] text-slate-500 leading-none">chudhary.enterprises432@gmail.com</p>
               </div>
            </div>
          </div>
        </header>

        <main className="p-8 max-w-[1600px] mx-auto">
          <AnimatePresence mode="wait">
            {activeTab === 'deployment' && (
              <motion.div key="deploy" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  <div className="md:col-span-2 space-y-8">
                    <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
                      <div className="flex items-center gap-4 mb-8">
                        <div className="w-14 h-14 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                           <Server className="w-8 h-8" />
                        </div>
                        <div>
                           <h3 className="text-xl font-black text-slate-900">Infrastructure Management</h3>
                           <p className="text-xs text-slate-400 font-bold uppercase tracking-wider">Node.js Engine v20.x • SQLite Runtime</p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {[
                          { title: 'Rebuild UI Assets', desc: 'Flush Vite cache and re-bundle frontend components.', action: 'Frontend Rebuild' },
                          { title: 'Clear Server Cache', desc: 'Wipe all temporary server-side storage and session tokens.', action: 'Cache Purge' },
                          { title: 'Optimize Database', desc: 'Run VACUUM and ANALYZE on the SQLite core.', action: 'DB Optimization' },
                          { title: 'Restart Node Instance', desc: 'Perform a soft restart of the application container.', action: 'System Restart' },
                        ].map((box, i) => (
                          <div key={i} className="p-6 bg-slate-50 rounded-2xl border border-slate-100 group hover:border-blue-500 transition-all">
                             <h4 className="text-sm font-black text-slate-900 mb-2">{box.title}</h4>
                             <p className="text-[10px] text-slate-500 font-medium leading-relaxed mb-6">{box.desc}</p>
                             <button 
                               onClick={() => handleTriggerDeploy(box.action)}
                               className="w-full py-3 bg-white border border-slate-200 text-slate-900 rounded-xl font-black text-[10px] uppercase tracking-widest hover:bg-slate-900 hover:text-white transition-all shadow-sm"
                             >
                               Execute Action
                             </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="bg-slate-900 p-8 rounded-3xl text-white relative overflow-hidden">
                       <div className="relative z-10">
                         <h3 className="text-lg font-black mb-2">Live Logs Console</h3>
                         <p className="text-xs text-slate-400 font-bold uppercase mb-6">Real-time system debug stream</p>
                         
                         <div className="bg-black/50 rounded-2xl p-6 font-mono text-[10px] text-emerald-500 space-y-2 max-h-[300px] overflow-y-auto custom-scrollbar border border-slate-700">
                           <p><span className="text-slate-500">[{format(new Date(), 'HH:mm:ss')}]</span> INFO: Deployment tab initialized by Admin</p>
                           <p><span className="text-slate-500">[{format(new Date(), 'HH:mm:ss')}]</span> WARN: Database I/O is normal (3.4ms)</p>
                           <p><span className="text-slate-500">[{format(new Date(), 'HH:mm:ss')}]</span> DEBUG: Environment variables parsed from .env</p>
                           <p><span className="text-slate-500">[{format(new Date(), 'HH:mm:ss')}]</span> INFO: HTTPS handshake secure for all endpoints</p>
                           <div className="animate-pulse">_</div>
                         </div>
                       </div>
                       <Terminal className="absolute -bottom-10 -right-10 w-48 h-48 text-white/5 opacity-10" />
                    </div>
                  </div>

                  <div className="space-y-8">
                     <div className="bg-white p-8 rounded-3xl border border-slate-200">
                        <h3 className="text-lg font-black text-slate-900 mb-6 flex items-center gap-2">
                          <Box className="w-5 h-5 text-blue-600" />
                          Build Metadata
                        </h3>
                        <div className="space-y-4">
                           {[
                             { label: 'Environment', value: 'Production' },
                             { label: 'Branch', value: 'main' },
                             { label: 'Version', value: 'v1.4.2-beta' },
                             { label: 'Uptime', value: '14d 2h 31m' },
                           ].map((item, i) => (
                             <div key={i} className="flex justify-between items-center py-3 border-b border-slate-50 last:border-0">
                               <span className="text-[10px] font-bold text-slate-400 uppercase">{item.label}</span>
                               <span className="text-[10px] font-black text-slate-900 uppercase">{item.value}</span>
                             </div>
                           ))}
                        </div>
                     </div>

                     <div className="bg-gradient-to-br from-indigo-600 to-blue-700 p-8 rounded-3xl text-white shadow-xl">
                        <h3 className="text-lg font-black mb-4">Manual Rollback</h3>
                        <p className="text-xs text-white/70 font-medium leading-relaxed mb-8">In case of catastrophic failure, you can revert to the last stable SQLite snapshot automatically.</p>
                        <button className="w-full py-4 bg-white/10 hover:bg-white/20 border border-white/20 rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] transition-all">
                           Initiate Rollback
                        </button>
                     </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'dashboard' && stats && (
              <motion.div key="db" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-8">
                {/* Stats Widgets */}
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                   {[
                     { label: 'Total Users', value: stats.total_users, trend: '+12%', icon: Users, color: 'text-blue-600', bg: 'bg-blue-50' },
                     { label: 'System Vol', value: `₹${stats.total_expenses.toLocaleString()}`, trend: '+8.4%', icon: DollarSign, color: 'text-emerald-600', bg: 'bg-emerald-50' },
                     { label: 'Fraud Alerts', value: stats.fraud_alerts, trend: '-2', icon: ShieldAlert, color: 'text-rose-600', bg: 'bg-rose-50' },
                     { label: 'Live Traffic', value: stats.active_users_today, trend: 'High', icon: Activity, color: 'text-purple-600', bg: 'bg-purple-50' },
                   ].map((stat, i) => (
                     <div key={i} className="bg-white p-6 rounded-3xl shadow-sm border border-slate-200 flex items-start justify-between">
                        <div>
                           <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">{stat.label}</p>
                           <h3 className="text-3xl font-black text-slate-900 leading-none">{stat.value}</h3>
                           <div className="flex items-center gap-1 mt-2">
                             <span className="text-[10px] font-black text-emerald-500">{stat.trend}</span>
                             <span className="text-[10px] text-slate-400 font-bold uppercase italic">this month</span>
                           </div>
                        </div>
                        <div className={`p-4 rounded-2xl ${stat.bg} ${stat.color}`}>
                           <stat.icon className="w-6 h-6" />
                        </div>
                     </div>
                   ))}
                </div>

                {/* High Priority Queues & Recent Activity */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                   <div className="lg:col-span-2 space-y-8">
                     <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-200">
                        <div className="flex justify-between items-center mb-8">
                           <div>
                              <h3 className="text-lg font-black text-slate-900 tracking-tight">Financial & Activity Volume</h3>
                              <p className="text-xs text-slate-500 font-medium">Daily transaction volume vs User Growth</p>
                           </div>
                           <div className="flex gap-2">
                              <span className="flex items-center gap-1 text-[10px] font-black uppercase text-blue-600">
                                <div className="w-2 h-2 rounded-full bg-blue-600"></div> User Growth
                              </span>
                           </div>
                        </div>
                        <div className="h-[300px]">
                          <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={stats.user_growth}>
                              <defs>
                                <linearGradient id="colorUsers" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="5%" stopColor="#2563EB" stopOpacity={0.1}/>
                                  <stop offset="95%" stopColor="#2563EB" stopOpacity={0}/>
                                </linearGradient>
                              </defs>
                              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                              <XAxis dataKey="date" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748B' }} />
                              <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748B' }} />
                              <Tooltip contentStyle={{ borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)' }} />
                              <Area type="monotone" dataKey="count" stroke="#2563EB" strokeWidth={3} fillOpacity={1} fill="url(#colorUsers)" />
                            </AreaChart>
                          </ResponsiveContainer>
                        </div>
                     </div>

                     <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-200">
                       <h3 className="text-lg font-black text-slate-900 mb-6 flex items-center gap-2">
                         <History className="w-5 h-5 text-amber-500" />
                         Recent System Activity
                       </h3>
                       <div className="space-y-4">
                         {(stats.recent_audit_logs || []).length > 0 ? (
                            stats.recent_audit_logs.map((log: any) => (
                              <div key={log.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                                <div className="flex items-center gap-4">
                                  <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center border border-slate-200">
                                    <Shield className={`w-5 h-5 ${log.action.includes('DELETE') ? 'text-rose-500' : 'text-blue-500'}`} />
                                  </div>
                                  <div>
                                    <p className="text-sm font-black text-slate-900 leading-none">{log.action.replace(/_/g, ' ')}</p>
                                    <p className="text-[10px] text-slate-500 font-bold mt-1 uppercase tracking-wider">
                                       {log.admin_name || 'Admin'} • {format(new Date(log.created_at), 'MMM d, p')}
                                    </p>
                                  </div>
                                </div>
                                <div className="text-right">
                                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{log.target_type || 'SYSTEM'}</p>
                                  {log.details && <p className="text-[9px] text-slate-400 italic max-w-[200px] truncate">{log.details}</p>}
                                </div>
                              </div>
                            ))
                         ) : (
                           <p className="text-center py-10 text-slate-400 text-xs font-bold uppercase tracking-widest italic">No recent system records</p>
                         )}
                       </div>
                       <button 
                         onClick={() => setActiveTab('audit')}
                         className="w-full mt-6 py-4 bg-slate-100 text-slate-900 rounded-2xl font-black text-[10px] uppercase tracking-[0.2em] hover:bg-slate-200 transition-all"
                       >
                         View Full Audit Trail
                       </button>
                     </div>
                   </div>

                   <div className="space-y-8">
                     <div className="bg-slate-900 p-8 rounded-3xl shadow-xl text-white relative overflow-hidden">
                        <h3 className="text-lg font-black tracking-tight mb-8 relative z-10">System Integrity</h3>
                        <div className="space-y-6 relative z-10">
                           <div>
                              <div className="flex justify-between text-[10px] font-black uppercase tracking-widest mb-2 text-slate-400">
                                 <span>DATABASE ENGINE</span>
                                 <span>84% HEALTHY</span>
                              </div>
                              <div className="w-full bg-slate-800 rounded-full h-2">
                                 <div className="bg-blue-500 w-[84%] h-2 rounded-full shadow-[0_0_10px_#3b82f6]"></div>
                              </div>
                           </div>
                           <div>
                              <div className="flex justify-between text-[10px] font-black uppercase tracking-widest mb-2 text-slate-400">
                                 <span>API LOAD BALANCER</span>
                                 <span>OPTIMAL</span>
                              </div>
                              <div className="grid grid-cols-8 gap-1">
                                 {Array.from({length: 8}).map((_, i) => (
                                   <div key={i} className={`h-8 rounded-sm ${i < 6 ? 'bg-emerald-500/20 border border-emerald-500/50' : 'bg-slate-800'}`}></div>
                                 ))}
                              </div>
                           </div>
                           <div className="p-4 bg-slate-800/50 rounded-2xl border border-slate-700">
                              <p className="text-xs text-slate-400 font-bold mb-2">Storage</p>
                              <div className="flex items-end gap-2">
                                 <p className="text-3xl font-black text-white">{stats.db_size}</p>
                                 <p className="text-[10px] text-emerald-400 font-black mb-1.5 uppercase tracking-widest">Active SQLite</p>
                              </div>
                           </div>
                        </div>
                        <Shield className="absolute -bottom-10 -right-10 w-48 h-48 text-slate-800 opacity-20 rotate-12" />
                     </div>

                     <div className="bg-white p-6 rounded-3xl border border-slate-200">
                        <h4 className="text-xs font-black text-slate-900 uppercase mb-4 flex items-center gap-2">
                           <SettingsIcon className="w-4 h-4 text-slate-400" />
                           Quick Access
                        </h4>
                        <div className="grid grid-cols-2 gap-2">
                           <button onClick={() => setActiveTab('settings')} className="p-4 bg-slate-50 rounded-2xl hover:bg-blue-50 hover:text-blue-600 transition-all text-left">
                              <Palette className="w-4 h-4 mb-2" />
                              <p className="text-[10px] font-black uppercase">Identity</p>
                           </button>
                           <button onClick={() => setActiveTab('settings')} className="p-4 bg-slate-50 rounded-2xl hover:bg-amber-50 hover:text-amber-600 transition-all text-left">
                              <Lock className="w-4 h-4 mb-2" />
                              <p className="text-[10px] font-black uppercase">Security</p>
                           </button>
                           <button onClick={() => setActiveTab('audit')} className="p-4 bg-slate-50 rounded-2xl hover:bg-slate-900 hover:text-white transition-all text-left">
                              <History className="w-4 h-4 mb-2" />
                              <p className="text-[10px] font-black uppercase">Logs</p>
                           </button>
                           <button onClick={() => setActiveTab('users')} className="p-4 bg-slate-50 rounded-2xl hover:bg-emerald-50 hover:text-emerald-600 transition-all text-left">
                              <Users className="w-4 h-4 mb-2" />
                              <p className="text-[10px] font-black uppercase">Users</p>
                           </button>
                        </div>
                     </div>
                   </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'users' && (
              <motion.div key="users" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-6">
                <div className="flex flex-col md:flex-row gap-4 justify-between items-center bg-white p-6 rounded-3xl border border-slate-200">
                  <div className="relative w-full md:w-96">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <input 
                      type="text" 
                      placeholder="Search accounts name, email or ID..."
                      className="w-full pl-12 pr-4 py-3 bg-slate-50 border border-slate-100 rounded-2xl text-sm focus:ring-2 ring-blue-500 outline-none transition-all"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>
                  <div className="flex gap-2 w-full md:w-auto">
                     <button className="flex-1 md:flex-none flex items-center justify-center gap-2 px-6 py-3 bg-slate-900 text-white rounded-2xl font-bold text-sm">
                        <Download className="w-4 h-4" />
                        Export
                     </button>
                     <button className="flex-1 md:flex-none flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-2xl font-bold text-sm">
                        <ArrowUpRight className="w-4 h-4" />
                        Upgrade Plan
                     </button>
                  </div>
                </div>

                <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead className="bg-slate-50/50 text-[10px] font-black uppercase text-slate-400 border-b border-slate-100">
                        <tr>
                          <th className="px-6 py-4">User Identity</th>
                          <th className="px-6 py-4">Security Level</th>
                          <th className="px-6 py-4">KYC STATUS</th>
                          <th className="px-6 py-4">Activity Log</th>
                          <th className="px-6 py-4">Current Balance</th>
                          <th className="px-6 py-4 text-right">Protection</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-50">
                        {filteredUsers.map(user => (
                          <tr key={user.id} className="group hover:bg-slate-50/50 transition-all">
                            <td className="px-6 py-5">
                               <div className="flex items-center gap-4">
                                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-500 to-indigo-600 flex items-center justify-center font-black text-white shadow-lg shadow-blue-200">
                                    {user.name[0].toUpperCase()}
                                  </div>
                                  <div>
                                     <p className="text-sm font-black text-slate-900 truncate max-w-[150px]">{user.name}</p>
                                     <p className="text-[10px] text-slate-400 font-bold">{user.email}</p>
                                  </div>
                               </div>
                            </td>
                            <td className="px-6 py-5">
                               <select 
                                 value={user.role} 
                                 onChange={(e) => handleUpdateRole(user.id, e.target.value)}
                                 className={`text-[10px] font-black uppercase px-2 py-1 rounded-md border-none outline-none appearance-none transition-all cursor-pointer ${
                                   user.role === 'admin' ? 'bg-purple-100 text-purple-700' : 'bg-slate-100 text-slate-600'
                                 }`}
                               >
                                 <option value="user">USER</option>
                                 <option value="admin">ADMIN</option>
                               </select>
                            </td>
                            <td className="px-6 py-5">
                               <div className="flex gap-1">
                                  {['pending', 'verified', 'rejected'].map(st => (
                                    <button 
                                      key={st}
                                      onClick={() => handleVerifyKYC(user.id, st)}
                                      className={`p-1 rounded-md transition-all ${user.kyc_status === st ? (st === 'verified' ? 'bg-emerald-100 text-emerald-600' : st === 'rejected' ? 'bg-rose-100 text-rose-600' : 'bg-amber-100 text-amber-600') : 'text-slate-300 hover:bg-slate-100'}`}
                                    >
                                       {st === 'verified' ? <CheckCircle2 className="w-4 h-4" /> : st === 'rejected' ? <XCircle className="w-4 h-4" /> : <Activity className="w-4 h-4" />}
                                    </button>
                                  ))}
                               </div>
                            </td>
                            <td className="px-6 py-5">
                               <p className="text-[10px] font-bold text-slate-900 uppercase">{user.transaction_count} Operations</p>
                               <div className="w-24 bg-slate-100 h-1 rounded-full mt-1 overflow-hidden">
                                 <div className="bg-blue-500 h-full" style={{ width: `${Math.min(100, user.transaction_count * 5)}%` }}></div>
                               </div>
                            </td>
                            <td className="px-6 py-5">
                               <p className="text-sm font-black text-rose-600 leading-none">₹{(user.total_spent || 0).toLocaleString()}</p>
                               <p className="text-[10px] text-slate-400 font-bold uppercase mt-1">Total Expense</p>
                            </td>
                            <td className="px-6 py-5 text-right">
                               <div className="flex justify-end gap-2">
                                  <button 
                                    onClick={() => handleSuspendUser(user.id, !user.is_suspended)}
                                    className={`p-2 rounded-xl border transition-all ${user.is_suspended ? 'bg-rose-600 text-white border-rose-600' : 'bg-white text-slate-400 border-slate-200 hover:text-rose-600 hover:border-rose-600'}`}
                                    title={user.is_suspended ? 'Reactivate User' : 'Suspend User'}
                                  >
                                    <Ban className="w-4 h-4" />
                                  </button>
                                  <button onClick={() => handleDeleteUser(user.id)} className="p-2 bg-white text-slate-400 border border-slate-200 rounded-xl hover:text-slate-900 hover:border-slate-900 transition-all">
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                               </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'support' && (
              <motion.div key="support" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">
                <div className="grid grid-cols-1 gap-4">
                  {supportTickets.map((item: any) => (
                    <div key={item.id} className="bg-white p-6 rounded-3xl border border-slate-200 flex flex-col md:flex-row justify-between items-start md:items-center gap-4 group hover:border-blue-200 transition-all">
                       <div className="flex gap-4">
                          <div className="w-12 h-12 rounded-2xl flex items-center justify-center bg-indigo-50 text-indigo-600">
                            <MessageSquare className="w-6 h-6" />
                          </div>
                          <div>
                             <h4 className="font-black text-slate-900">{item.title || 'Support Ticket'}</h4>
                             <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest mt-1">
                               {item.username || 'User'} • {format(new Date(item.created_at), 'MMM d, p')}
                             </p>
                             {item.message && (
                               <p className="text-xs text-slate-400 mt-2 italic flex items-center gap-1">
                                 <ArrowDownRight className="w-3 h-3" />
                                 {item.message}
                               </p>
                             )}
                          </div>
                       </div>
                       <div className="flex items-center gap-3 w-full md:w-auto">
                          <span className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-tighter ${
                            item.status === 'open' ? 'bg-amber-100 text-amber-600' : 'bg-emerald-100 text-emerald-600'
                          }`}>
                            {item.status}
                          </span>
                          <button className="flex-1 md:flex-none px-6 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-black transition-all">
                            Resolve
                          </button>
                       </div>
                    </div>
                  ))}
                  {!supportTickets.length && (
                    <div className="bg-white p-20 rounded-3xl border-2 border-dashed border-slate-200 text-center">
                       <div className="inline-flex p-4 bg-slate-50 rounded-full mb-4">
                          <CheckCircle2 className="w-8 h-8 text-slate-300" />
                       </div>
                       <h3 className="text-lg font-black text-slate-900">No Tickets</h3>
                       <p className="text-slate-500 text-sm max-w-xs mx-auto">Great! Your support queue is empty.</p>
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {activeTab === 'activity' && (
              <motion.div key="activity" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-8">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                  <div className="space-y-6">
                    <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                       <ShieldAlert className="w-4 h-4" />
                       Fraud Alerts
                    </h3>
                    <div className="space-y-4">
                      {fraudAlerts.map((alert: any) => (
                        <div key={alert.id} className="bg-white p-6 rounded-3xl border border-rose-100 shadow-sm">
                           <div className="flex justify-between items-start mb-4">
                             <div className="bg-rose-50 text-rose-600 p-2 rounded-lg">
                               <ShieldAlert className="w-4 h-4" />
                             </div>
                             <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase ${
                               alert.status === 'flagged' ? 'bg-rose-100 text-rose-600' : 'bg-slate-100 text-slate-600'
                             }`}>
                               {alert.status}
                             </span>
                           </div>
                           <p className="text-sm font-black text-slate-900 mb-1">{alert.type}</p>
                           <p className="text-[10px] text-slate-500 font-bold mb-4">{alert.reason}</p>
                           <p className="text-[9px] text-slate-400 font-medium uppercase tracking-widest">
                             {alert.username} • {format(new Date(alert.created_at), 'MMM d, p')}
                           </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-6">
                    <h3 className="text-sm font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                       <History className="w-4 h-4" />
                       Recent Audit Logs
                    </h3>
                    <div className="space-y-4">
                       {auditLogs.slice(0, 10).map((log: any) => (
                         <div key={log.id} className="bg-white p-5 rounded-3xl border border-slate-200">
                            <div className="flex items-center gap-4">
                               <div className="w-10 h-10 rounded-xl bg-slate-50 flex items-center justify-center text-slate-400">
                                  <Activity className="w-5 h-5" />
                               </div>
                               <div>
                                  <p className="text-sm font-black text-slate-900 leading-none">{log.action.replace(/_/g, ' ')}</p>
                                  <p className="text-[10px] text-slate-400 font-bold mt-1">
                                    {log.username || 'Admin'} • {format(new Date(log.created_at), 'MMM d, p')}
                                  </p>
                               </div>
                            </div>
                         </div>
                       ))}
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'identity' && (
              <motion.div key="identity" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="max-w-4xl space-y-8">
                 <div className="bg-white p-10 rounded-[32px] border border-slate-200 shadow-sm">
                    <div className="flex items-center gap-6 mb-10">
                       <div className="w-16 h-16 rounded-[20px] bg-pink-50 text-pink-600 flex items-center justify-center">
                          <Palette className="w-8 h-8" />
                       </div>
                       <div>
                          <h3 className="text-2xl font-black text-slate-900">Identity & Branding</h3>
                          <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">Visual presence and application naming</p>
                       </div>
                    </div>

                    <div className="space-y-10">
                       <div>
                          <label className="text-[10px] font-black uppercase text-slate-400 mb-4 block tracking-[0.2em]">Application Logo</label>
                          <div className="flex items-center gap-6 p-8 bg-slate-50 rounded-[24px] border border-slate-100">
                            <div 
                              className="w-24 h-24 flex items-center justify-center overflow-hidden border-2 border-dashed border-slate-200 bg-white"
                              style={{ 
                                backgroundColor: !config['APP_LOGO_URL'] ? config['LOGO_BG_COLOR'] : 'white',
                                color: config['LOGO_TEXT_COLOR'],
                                borderRadius: getLogoRadius(config['LOGO_SHAPE'])
                              }}
                            >
                              {config['APP_LOGO_URL'] ? (
                                <img src={config['APP_LOGO_URL']} alt="Logo" className="w-full h-full object-contain" />
                              ) : (
                                <span className="text-4xl font-black">{config['APP_NAME']?.[0] || 'M'}</span>
                              )}
                            </div>
                            <div className="flex-1 space-y-4">
                              <p className="text-xs text-slate-500 font-medium">Upload a custom image logo (PNG/JPG, max 2MB). If no logo is uploaded, application uses text-based logo.</p>
                              <div className="flex gap-2">
                                <input 
                                  type="file" 
                                  ref={logoInputRef}
                                  className="hidden" 
                                  accept="image/*"
                                  onChange={handleLogoUpload}
                                />
                                <button 
                                  onClick={() => logoInputRef.current?.click()}
                                  disabled={logoUploadLoading}
                                  className="px-6 py-3 bg-slate-900 text-white rounded-xl font-bold text-xs uppercase tracking-widest flex items-center gap-2 hover:bg-black transition-all"
                                >
                                  <Upload className="w-4 h-4" />
                                  {logoUploadLoading ? 'Uploading...' : 'Choose Logo'}
                                </button>
                                {config['APP_LOGO_URL'] && (
                                  <button 
                                    onClick={() => handleUpdateConfig('APP_LOGO_URL', '')}
                                    className="px-6 py-3 bg-white text-rose-600 border border-rose-100 rounded-xl font-bold text-xs uppercase tracking-widest hover:bg-rose-50 transition-all"
                                  >
                                    Remove
                                 </button>
                                )}
                              </div>
                            </div>
                          </div>
                       </div>

                       <div>
                          <label className="text-[10px] font-black uppercase text-slate-400 mb-4 block tracking-[0.2em]">Application Name</label>
                          <div className="flex gap-3">
                             <input 
                               type="text" 
                               className="flex-1 bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 text-base font-bold focus:ring-4 ring-pink-500/10 outline-none"
                               value={config['APP_NAME'] || ''}
                               onChange={(e) => setConfig({ ...config, APP_NAME: e.target.value })}
                               placeholder="e.g. CHOUDHARY MANAGER"
                             />
                             <button 
                               onClick={() => handleUpdateConfig('APP_NAME', config['APP_NAME'])}
                               className="px-8 bg-slate-900 text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-black transition-all"
                             >
                               Update
                             </button>
                          </div>
                       </div>

                       <div>
                          <label className="text-[10px] font-black uppercase text-slate-400 mb-4 block tracking-[0.2em]">Logo Shape</label>
                          <div className="grid grid-cols-3 sm:grid-cols-5 gap-4">
                             {[
                               { id: 'square', label: 'Square', radius: '8px' },
                               { id: 'rounded', label: 'Rounded', radius: '20px' },
                               { id: 'pill', label: 'Pill', radius: '40px' },
                               { id: 'circle', label: 'Circle', radius: '9999px' },
                               { id: 'brutalist', label: 'Brutalist', radius: '0px' },
                             ].map((shape) => (
                               <button
                                 key={shape.id}
                                 onClick={() => handleUpdateConfig('LOGO_SHAPE', shape.id)}
                                 className={`p-4 rounded-2xl border-2 transition-all flex flex-col items-center gap-3 ${
                                   config['LOGO_SHAPE'] === shape.id 
                                     ? 'border-pink-500 bg-pink-50/50' 
                                     : 'border-slate-100 bg-white hover:border-slate-200'
                                 }`}
                               >
                                 <div 
                                   className="w-10 h-10 border-2 border-slate-900 bg-white" 
                                   style={{ borderRadius: shape.radius }}
                                 />
                                 <span className="text-[10px] font-black uppercase tracking-tighter">{shape.label}</span>
                               </button>
                             ))}
                          </div>
                       </div>

                       <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                          <div className="p-8 bg-slate-50 rounded-[24px] border border-slate-100">
                             <label className="text-[10px] font-black uppercase text-slate-400 mb-4 block tracking-[0.2em]">Logo Background</label>
                             <div className="flex items-center gap-4">
                                <input 
                                  type="color" 
                                  className="w-20 h-20 rounded-2xl p-0 border-none cursor-pointer shadow-lg"
                                  value={config['LOGO_BG_COLOR'] || '#f59e0b'}
                                  onChange={(e) => setConfig({ ...config, LOGO_BG_COLOR: e.target.value })}
                                />
                                <div className="flex-1 space-y-2">
                                   <p className="text-[10px] font-bold text-slate-500 uppercase">{config['LOGO_BG_COLOR']}</p>
                                   <button 
                                     onClick={() => handleUpdateConfig('LOGO_BG_COLOR', config['LOGO_BG_COLOR'])}
                                     className="w-full py-2.5 bg-white text-slate-900 border border-slate-200 rounded-xl font-black text-[10px] uppercase tracking-widest shadow-sm"
                                   >
                                     Apply Color
                                   </button>
                                </div>
                             </div>
                          </div>

                          <div className="p-8 bg-slate-50 rounded-[24px] border border-slate-100">
                             <label className="text-[10px] font-black uppercase text-slate-400 mb-4 block tracking-[0.2em]">Logo Lettering</label>
                             <div className="flex items-center gap-4">
                                <input 
                                  type="color" 
                                  className="w-20 h-20 rounded-2xl p-0 border-none cursor-pointer shadow-lg"
                                  value={config['LOGO_TEXT_COLOR'] || '#0f172a'}
                                  onChange={(e) => setConfig({ ...config, LOGO_TEXT_COLOR: e.target.value })}
                                />
                                <div className="flex-1 space-y-2">
                                   <p className="text-[10px] font-bold text-slate-500 uppercase">{config['LOGO_TEXT_COLOR']}</p>
                                   <button 
                                     onClick={() => handleUpdateConfig('LOGO_TEXT_COLOR', config['LOGO_TEXT_COLOR'])}
                                     className="w-full py-2.5 bg-white text-slate-900 border border-slate-200 rounded-xl font-black text-[10px] uppercase tracking-widest shadow-sm"
                                   >
                                     Apply Color
                                   </button>
                                </div>
                             </div>
                          </div>
                       </div>
                    </div>
                 </div>
              </motion.div>
            )}

            {activeTab === 'security' && (
              <motion.div key="security" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="max-w-4xl space-y-8">
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                   <div className="bg-white p-10 rounded-[32px] border border-slate-200 shadow-sm">
                      <div className="flex items-center gap-4 mb-10">
                         <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center">
                            <Key className="w-6 h-6" />
                         </div>
                         <h3 className="text-xl font-black text-slate-900">Admin Access</h3>
                      </div>
                      
                      <div className="space-y-6">
                         <div>
                            <label className="text-[10px] font-black uppercase text-slate-400 mb-3 block">Update Admin Password</label>
                            <input 
                              type="password" 
                              className="w-full bg-slate-50 border border-slate-100 rounded-2xl px-6 py-4 text-sm font-bold focus:ring-4 ring-amber-500/10 outline-none mb-4"
                              value={newAdminPassword}
                              onChange={(e) => setNewAdminPassword(e.target.value)}
                              placeholder="New Strong Password"
                            />
                            <button 
                              onClick={handleChangeAdminPassword}
                              disabled={passwordChangeLoading}
                              className={`w-full py-4 rounded-2xl font-black text-xs uppercase tracking-[0.2em] transition-all shadow-lg ${
                                passwordChangeSuccess ? 'bg-emerald-500 text-white' : 'bg-slate-900 text-white hover:bg-black'
                              }`}
                            >
                              {passwordChangeLoading ? 'Verifying...' : passwordChangeSuccess ? 'Identity Updated!' : 'Change Admin Password'}
                            </button>
                         </div>
                      </div>
                   </div>

                   <div className="bg-white p-10 rounded-[32px] border border-slate-200 shadow-sm">
                      <div className="flex items-center gap-4 mb-10">
                         <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
                            <Wifi className="w-6 h-6" />
                         </div>
                         <h3 className="text-xl font-black text-slate-900">OTP Multi-Factor</h3>
                      </div>

                      <div className="space-y-4">
                         {[
                           { key: 'ENABLE_EMAIL_OTP', label: 'Email Authority', icon: Mail },
                           { key: 'ENABLE_WHATSAPP_OTP', label: 'WhatsApp Authority', icon: MessageCircle },
                         ].map(cfg => (
                           <div key={cfg.key} className="flex items-center justify-between p-5 bg-slate-50 rounded-2xl border border-slate-100">
                              <div className="flex items-center gap-4">
                                 <div className="w-10 h-10 rounded-xl bg-white flex items-center justify-center text-slate-400 border border-slate-200">
                                   <cfg.icon className="w-5 h-5" />
                                 </div>
                                 <div>
                                    <p className="text-xs font-black text-slate-900 uppercase leading-none">{cfg.label}</p>
                                    <p className="text-[9px] text-slate-400 font-bold mt-1">Status: {config[cfg.key] !== '0' ? 'ACTIVE' : 'INACTIVE'}</p>
                                 </div>
                              </div>
                              <button 
                                onClick={() => handleUpdateConfig(cfg.key, config[cfg.key] === '0' ? '1' : '0')}
                                className={`w-14 h-7 rounded-full transition-all relative ${config[cfg.key] !== '0' ? 'bg-emerald-500' : 'bg-slate-300'}`}
                              >
                                <div className={`absolute top-1 w-5 h-5 rounded-full bg-white transition-all shadow-md ${config[cfg.key] !== '0' ? 'left-8' : 'left-1'}`}></div>
                              </button>
                           </div>
                         ))}
                      </div>
                   </div>
                 </div>
              </motion.div>
            )}

            {activeTab === 'config' && (
              <motion.div key="config" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="max-w-4xl space-y-8">
                 <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="bg-white p-10 rounded-[32px] border border-slate-200">
                       <h3 className="text-lg font-black text-slate-900 mb-8 flex items-center gap-3">
                          <Cpu className="w-6 h-6 text-blue-600" />
                          System Constants
                       </h3>
                       <div className="space-y-6">
                          {[
                            { key: 'APP_FEE', label: 'Transaction Fee %', placeholder: '0.00' },
                            { key: 'MAX_GROUP_SIZE', label: 'Max Group Size', placeholder: '10' },
                            { key: 'SUPPORT_EMAIL', label: 'Support Email', placeholder: 'support@choudhary.com' },
                          ].map(field => (
                            <div key={field.key}>
                               <label className="text-[10px] font-black uppercase text-slate-400 mb-2 block">{field.label}</label>
                               <div className="flex gap-2">
                                  <input 
                                    type="text" 
                                    className="flex-1 bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-sm font-bold focus:ring-2 ring-blue-500/20 outline-none"
                                    value={config[field.key] || ''}
                                    onChange={(e) => setConfig({ ...config, [field.key]: e.target.value })}
                                  />
                                  <button onClick={() => handleUpdateConfig(field.key, config[field.key])} className="px-5 bg-slate-900 text-white rounded-xl font-black text-[10px] uppercase tracking-widest">
                                    Save
                                  </button>
                               </div>
                            </div>
                          ))}
                       </div>
                    </div>

                    <div className="space-y-8">
                       <div className="bg-white p-10 rounded-[32px] border border-slate-200">
                          <h3 className="text-lg font-black text-slate-900 mb-8 flex items-center gap-3">
                             <Shield className="w-6 h-6 text-emerald-600" />
                             Compliance
                          </h3>
                          <div className="space-y-4">
                             {[
                               { key: 'KYC_BLOCK_TRX', label: 'Force KYC for Cash Flow' },
                               { key: 'MAINTENANCE_MODE', label: 'Global Maintenance' },
                             ].map(cfg => (
                               <div key={cfg.key} className="flex items-center justify-between p-5 bg-slate-50 rounded-2xl border border-slate-100">
                                  <p className="text-xs font-black text-slate-900 uppercase">{cfg.label}</p>
                                  <button 
                                    onClick={() => handleUpdateConfig(cfg.key, config[cfg.key] === '1' ? '0' : '1')}
                                    className={`w-12 h-6 rounded-full transition-all relative ${config[cfg.key] === '1' ? 'bg-blue-600' : 'bg-slate-300'}`}
                                  >
                                    <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${config[cfg.key] === '1' ? 'left-7' : 'left-1'}`}></div>
                                  </button>
                               </div>
                             ))}
                          </div>
                       </div>

                       <div className="bg-slate-900 p-8 rounded-[32px] text-white">
                          <h3 className="text-lg font-black mb-4">Core Persistence</h3>
                          <p className="text-xs text-slate-400 mb-8">Generate an immutable SQLite snapshot of the entire environment state.</p>
                          <button onClick={handleBackup} className="w-full flex items-center justify-center gap-3 py-4 bg-blue-600 text-white rounded-2xl font-black text-sm hover:bg-blue-500 transition-all shadow-xl shadow-blue-900/20">
                             <Database className="w-5 h-5" />
                             SQLITE EXPORT
                          </button>
                       </div>
                    </div>
                 </div>
              </motion.div>
            )}
          </AnimatePresence>
        </main>
        <AnimatePresence>
          {isCropping && tempImage && (
            <motion.div 
              initial={{ opacity: 0 }} 
              animate={{ opacity: 1 }} 
              exit={{ opacity: 0 }}
              className="fixed inset-0 z-[100] bg-slate-900/90 backdrop-blur-xl flex items-center justify-center p-4 md:p-10"
            >
              <div className="bg-white w-full max-w-2xl rounded-[40px] overflow-hidden flex flex-col h-[80vh] shadow-2xl">
                <div className="p-8 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                  <div>
                    <h3 className="text-xl font-black text-slate-900">Crop Logo</h3>
                    <p className="text-xs text-slate-400 font-bold uppercase tracking-widest mt-1">Reframing visual identity</p>
                  </div>
                  <button 
                    onClick={() => { setIsCropping(false); setTempImage(null); }}
                    className="w-10 h-10 rounded-full bg-white border border-slate-200 flex items-center justify-center text-slate-400 hover:text-slate-900 transition-colors"
                  >
                    <XCircle className="w-6 h-6" />
                  </button>
                </div>

                <div className="flex-1 relative bg-slate-100">
                  <Cropper
                    image={tempImage}
                    crop={crop}
                    zoom={zoom}
                    aspect={1}
                    onCropChange={setCrop}
                    onCropComplete={onCropComplete}
                    onZoomChange={setZoom}
                    classes={{ containerClassName: 'rounded-none' }}
                  />
                </div>

                <div className="p-8 bg-white space-y-6">
                  <div className="space-y-3">
                     <div className="flex justify-between text-[10px] font-black uppercase text-slate-400 tracking-widest">
                        <span>Zoom Intensity</span>
                        <span>{Math.round(zoom * 100)}%</span>
                     </div>
                     <input 
                       type="range"
                       min={1}
                       max={3}
                       step={0.1}
                       value={zoom}
                       onChange={(e) => setZoom(Number(e.target.value))}
                       className="w-full h-2 bg-slate-100 rounded-lg appearance-none cursor-pointer accent-slate-900"
                     />
                  </div>

                  <div className="flex gap-4">
                    <button 
                      onClick={() => { setIsCropping(false); setTempImage(null); }}
                      className="flex-1 py-4 border-2 border-slate-100 rounded-2xl font-black text-xs uppercase tracking-widest text-slate-400 hover:bg-slate-50 transition-all"
                    >
                      Cancel
                    </button>
                    <button 
                      onClick={handleConfirmCrop}
                      disabled={logoUploadLoading}
                      className="flex-1 py-4 bg-slate-900 text-white rounded-2xl font-black text-xs uppercase tracking-widest hover:bg-black transition-all shadow-xl shadow-slate-900/20 disabled:opacity-50"
                    >
                      {logoUploadLoading ? 'Finalizing...' : 'Save & Apply'}
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );

  async function handleUpdateRole(userId: number, role: string) {
    try {
      await updateAdminUserRole(userId, { role, is_admin: role === 'admin' });
      fetchData();
    } catch (err: any) {
      alert('Failed to update role');
    }
  }

  async function handleDeleteUser(id: number) {
    if (!window.confirm('CRITICAL: Purge this entity and all associated data permanently?')) return;
    try {
      await deleteAdminUser(id);
      fetchData();
    } catch (err: any) {
      alert(err.response?.data?.error || 'Failed to delete user');
    }
  }

  async function handleBackup() {
    try {
      const res = await requestAdminBackup();
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `CORE_BACKUP_${Date.now()}.sqlite`);
      document.body.appendChild(link);
      link.click();
      link.remove();
    } catch (err) {
      alert('Backup generation failed');
    }
  }
}
