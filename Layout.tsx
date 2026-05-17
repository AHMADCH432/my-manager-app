import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, 
  ArrowLeftRight, 
  Image as ImageIcon, 
  BarChart3, 
  Calendar as CalendarIcon, 
  Settings as SettingsIcon,
  ShieldAlert,
  User,
  LogOut,
  Menu,
  X,
  Users,
  Sun,
  Moon,
  Search
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import MultimodalFAB from './MultimodalFAB';
import QuickCaptureModal from '../capture/QuickCaptureModal';
import { getPublicConfig, getAssetUrl } from '../../services/api';
import { useAuthStore } from '../../store/useAuthStore';

interface LayoutProps {
  children: React.ReactNode;
}

export default function Layout({ children }: LayoutProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [captureMode, setCaptureMode] = useState<string | null>(null);
  const { user, clearAuth, theme, toggleTheme } = useAuthStore();
  
  const isAdmin = user?.role === 'admin' || user?.is_admin === 1 || user?.is_admin === true;

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);

  const [logoConfig, setLogoConfig] = useState({
    LOGO_BG_COLOR: '#f59e0b',
    LOGO_TEXT_COLOR: '#0f172a',
    APP_NAME: 'MY MANAGER',
    APP_LOGO_URL: null as string | null,
    LOGO_SHAPE: 'square'
  });
  const navigate = useNavigate();

  const fetchLogoConfig = async () => {
    try {
      const res = await getPublicConfig();
      setLogoConfig(res.data);
    } catch (err) {
      console.error('Failed to fetch public config');
    }
  };

  useEffect(() => {
    fetchLogoConfig();
    window.addEventListener('app-config-updated', fetchLogoConfig);
    return () => window.removeEventListener('app-config-updated', fetchLogoConfig);
  }, []);

  const handleLogout = () => {
    clearAuth();
    navigate('/login');
  };

  const navItems = [
    { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/accounts', icon: User, label: 'Accounts Management' },
    { to: '/groups', icon: Users, label: 'Group Expenses' },
    { to: '/transactions', icon: ArrowLeftRight, label: 'Transactions' },
    { to: '/gallery', icon: ImageIcon, label: 'Gallery' },
    { to: '/analytics', icon: BarChart3, label: 'Analytics' },
    { to: '/calendar', icon: CalendarIcon, label: 'Calendar' },
    { to: '/profile', icon: User, label: 'My Profile' },
    { to: '/settings', icon: SettingsIcon, label: 'Settings' },
  ];

  const getLogoRadius = (shape: string) => {
    switch (shape) {
      case 'square': return '8px';
      case 'rounded': return '20px';
      case 'pill': return '40px';
      case 'circle': return '9999px';
      case 'brutalist': return '0px';
      default: return '8px';
    }
  };

  if (isAdmin) {
    navItems.push({ to: '/admin', icon: ShieldAlert, label: 'Admin Panel' });
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col md:flex-row dark:bg-slate-900 dark:text-slate-100">
      {/* Mobile Header */}
      <header className="md:hidden flex items-center justify-between p-4 bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="flex items-center gap-2">
          <div 
            className="w-8 h-8 flex items-center justify-center font-bold text-xs shadow-sm overflow-hidden"
            style={{ 
              backgroundColor: logoConfig.APP_LOGO_URL ? 'transparent' : logoConfig.LOGO_BG_COLOR, 
              color: logoConfig.LOGO_TEXT_COLOR,
              borderRadius: getLogoRadius(logoConfig.LOGO_SHAPE)
            }}
          >
            {logoConfig.APP_LOGO_URL ? (
              <img src={getAssetUrl(logoConfig.APP_LOGO_URL)} alt="Logo" className="w-full h-full object-contain" />
            ) : (
              logoConfig.APP_NAME?.[0] || 'M'
            )}
          </div>
          <div className="flex flex-col">
            <span className="font-bold tracking-tight leading-none" style={{ color: logoConfig.LOGO_BG_COLOR }}>
              {logoConfig.APP_NAME}
            </span>
            <span className="text-[8px] italic text-slate-400 leading-tight">By Chudharyenterprises</span>
          </div>
        </div>
        <button onClick={() => setIsSidebarOpen(true)} className="text-slate-400">
          <Menu className="w-6 h-6" />
        </button>
      </header>

      {/* Sidebar */}
      <aside className={`
        fixed inset-y-0 left-0 z-50 w-64 bg-brand-blue text-white flex flex-col transform transition-transform duration-200 ease-in-out
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'}
        md:static md:flex md:flex-col h-full
      `}>
        <div className="p-6 flex items-center gap-3 border-b border-blue-800/50">
          <div 
            className="w-10 h-10 flex items-center justify-center font-bold text-2xl shadow-lg border-2 border-white/20 overflow-hidden"
            style={{ 
              backgroundColor: logoConfig.APP_LOGO_URL ? 'white' : logoConfig.LOGO_BG_COLOR, 
              color: logoConfig.LOGO_TEXT_COLOR,
              borderRadius: getLogoRadius(logoConfig.LOGO_SHAPE)
            }}
          >
            {logoConfig.APP_LOGO_URL ? (
              <img src={getAssetUrl(logoConfig.APP_LOGO_URL)} alt="Logo" className="w-full h-full object-contain" />
            ) : (
              logoConfig.APP_NAME?.[0] || 'M'
            )}
          </div>
          <div className="flex flex-col">
            <span className="font-bold tracking-tight text-lg uppercase leading-none">{logoConfig.APP_NAME}</span>
            <span className="text-[10px] italic text-white/50">By Chudharyenterprises</span>
          </div>
          <button className="md:hidden ml-auto text-white" onClick={() => setIsSidebarOpen(false)}>
            <X className="w-6 h-6" />
          </button>
        </div>

        <nav className="flex-1 py-6 px-4 space-y-1">
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setIsSidebarOpen(false)}
              className={({ isActive }) => `
                flex items-center px-4 py-3 rounded-lg transition-all duration-200 border-r-4
                ${isActive ? 'bg-white/10 text-white font-bold shadow-sm border-brand-amber' : 'text-white/70 hover:bg-white/5 hover:text-white border-transparent transition-colors'}
              `}
            >
              <item.icon className={`w-5 h-5 mr-3 ${isSidebarOpen ? 'opacity-100' : 'opacity-80'}`} />
              <span className="font-medium">{item.label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="p-4 border-t border-blue-800/50 flex flex-col gap-2">
          <button
            onClick={handleLogout}
            className="flex items-center w-full px-4 py-3 text-white/70 hover:bg-red-500/10 hover:text-red-400 rounded-lg transition-all"
          >
            <LogOut className="w-5 h-5 mr-3" />
            <span className="font-medium">Logout</span>
          </button>
          <div className="text-[10px] opacity-40 text-center uppercase tracking-widest mt-2">
            v2.4.0 • Enterprise Edition
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col relative overflow-hidden bg-slate-50">
        {/* Top Header Bar */}
        <header className="h-16 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-8 flex items-center justify-between shadow-sm hidden md:flex">
          <h1 className="text-xl font-bold text-slate-800 dark:text-white tracking-tight">Financial Overview</h1>
          <div className="flex items-center gap-6 text-sm">
            <div className="flex items-center gap-4">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input 
                  type="text" 
                  placeholder="Global search..." 
                  className="pl-10 pr-4 py-2 bg-slate-50 dark:bg-slate-800 border-none rounded-xl text-xs focus:ring-2 ring-brand-blue/20 outline-none w-48 dark:text-white"
                />
              </div>
              <button 
                onClick={toggleTheme}
                className="p-2 bg-slate-50 dark:bg-slate-800 rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                title={theme === 'light' ? 'Switch to Dark' : 'Switch to Light'}
              >
                {theme === 'light' ? <Moon className="w-5 h-5" /> : <Sun className="w-5 h-5" />}
              </button>
            </div>
            <div className="flex items-center gap-3 border-l dark:border-slate-800 pl-6 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 p-2 rounded-xl transition-colors" onClick={() => navigate('/profile')}>
              {user?.avatar_url ? (
                <img 
                  src={getAssetUrl(user.avatar_url)} 
                  alt="Avatar" 
                  className="w-8 h-8 rounded-full object-cover border-2 border-brand-light-blue"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-brand-light-blue flex items-center justify-center text-white text-xs font-bold">
                  {user?.username?.[0].toUpperCase() || 'U'}
                </div>
              )}
              <div className="flex flex-col">
                <span className="font-semibold leading-none text-slate-800 dark:text-white">
                  {user?.name || user?.username || 'User'}
                </span>
                <span className="text-[10px] text-slate-400 font-medium uppercase tracking-tighter">
                  {isAdmin ? 'Administrator' : 'Standard Account'}
                </span>
              </div>
            </div>
          </div>
        </header>

        <div className="flex-1 overflow-auto p-4 md:p-8 bg-slate-50 dark:bg-[#0f172a]">
          <div className="max-w-7xl mx-auto">
            {children}
          </div>
        </div>
        
        {/* Floating Action Button */}
        <MultimodalFAB setMode={setCaptureMode} />

        {/* Capture Modal */}
        <AnimatePresence>
          {captureMode && (
            <QuickCaptureModal mode={captureMode} onClose={() => setCaptureMode(null)} />
          )}
        </AnimatePresence>
      </main>

      {/* Mobile Overlay */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 md:hidden" 
          onClick={() => setIsSidebarOpen(false)}
        />
      )}
    </div>
  );
}
