import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { login, getPublicConfig, sendEmailOtp, verifyEmailOtp } from '../services/api';
import { LayoutDashboard, LogIn, Lock, User, Loader2, Mail, CheckCircle2, RefreshCw, ArrowLeft } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { useAuthStore } from '../store/useAuthStore';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

const loginSchema = z.object({
  username: z.string().min(3, 'Username must be at least 3 characters'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const otpSchema = z.object({
  otp: z.string().length(6, 'OTP must be 6 digits'),
});

type LoginForm = z.infer<typeof loginSchema>;
type OtpForm = z.infer<typeof otpSchema>;

export default function Login() {
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [otpMode, setOtpMode] = useState(false);
  const [emailForOtp, setEmailForOtp] = useState('');
  const [resendLoading, setResendLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const [successMessage, setSuccessMessage] = useState('');
  const [logoConfig, setLogoConfig] = useState<any>(null);
  const setAuth = useAuthStore(state => state.setAuth);
  const navigate = useNavigate();

  const { register: registerLogin, handleSubmit: handleLoginSubmit, formState: { errors: loginErrors } } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      username: '',
      password: ''
    }
  });

  const { register: registerOtp, handleSubmit: handleOtpSubmit, formState: { errors: otpErrors }, setValue: setOtpValue, watch } = useForm<OtpForm>({
    resolver: zodResolver(otpSchema)
  });

  const otp = watch('otp');

  useEffect(() => {
    let timer: any;
    if (resendTimer > 0) {
      timer = setInterval(() => setResendTimer(prev => prev - 1), 1000);
    }
    return () => clearInterval(timer);
  }, [resendTimer]);

  useEffect(() => {
    const fetchConfig = async () => {
      try {
        const res = await getPublicConfig();
        setLogoConfig(res.data);
      } catch (err) {}
    };
    fetchConfig();
  }, []);

  const onLoginSubmit = async (data: LoginForm) => {
    setLoading(true);
    setError('');
    try {
      const res = await login({ username: data.username, password: data.password });
      if (res.data.requires_otp) {
        setOtpMode(true);
        setEmailForOtp(res.data.email);
        setSuccessMessage('Verification code sent to your email');
        setResendTimer(60);
      } else {
        setAuth(res.data.token, res.data.user);
        navigate('/dashboard');
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'Login failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const onOtpSubmit = async (data: OtpForm) => {
    setLoading(true);
    setError('');
    try {
      const res = await verifyEmailOtp(emailForOtp, data.otp);
      setAuth(res.data.token, res.data.user);
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Verification failed');
    } finally {
      setLoading(false);
    }
  };

  const currentSubmitHandler = otpMode ? handleOtpSubmit(onOtpSubmit) : handleLoginSubmit(onLoginSubmit);

  const handleResendOtp = async () => {
    if (resendTimer > 0) return;
    setResendLoading(true);
    setError('');
    setSuccessMessage('');
    try {
      await sendEmailOtp(emailForOtp);
      setSuccessMessage('New verification code sent');
      setResendTimer(60);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to resend OTP');
    } finally {
      setResendLoading(false);
    }
  };

  const getLogoRadius = (shape: string) => {
    switch (shape) {
      case 'square': return '24px';
      case 'rounded': return '32px';
      case 'pill': return '64px';
      case 'circle': return '9999px';
      case 'brutalist': return '0px';
      default: return '24px';
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="max-w-md w-full bg-white rounded-[40px] shadow-2xl p-10 border border-slate-100 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-blue-50 rounded-bl-full -mr-16 -mt-16" />
        
        <div className="text-center mb-8 relative z-10">
          <div 
            className="w-20 h-20 mx-auto flex items-center justify-center mb-6 shadow-2xl shadow-blue-900/20 rotate-3 overflow-hidden"
            style={{ 
              backgroundColor: (logoConfig?.APP_LOGO_URL || !logoConfig) ? '#1e3a8a' : logoConfig.LOGO_BG_COLOR,
              color: logoConfig?.LOGO_TEXT_COLOR || 'white',
              borderRadius: getLogoRadius(logoConfig?.LOGO_SHAPE)
            }}
          >
            {logoConfig?.APP_LOGO_URL ? (
              <img src={logoConfig.APP_LOGO_URL} alt="Logo" className="w-full h-full object-contain -rotate-3" />
            ) : (
              <LayoutDashboard className="text-white w-10 h-10 -rotate-3" />
            )}
          </div>
          <h1 className="text-4xl font-black text-slate-900 tracking-tighter uppercase">{logoConfig?.APP_NAME || 'MY MANAGER'}</h1>
          <p className="text-slate-500 mt-1 font-medium italic text-xs">By Chudharyenterprises</p>
        </div>

        <AnimatePresence mode="wait">
          {error && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: -10 }}
              className="bg-rose-50 text-rose-600 p-4 rounded-2xl mb-6 text-[10px] font-black border border-rose-100 flex items-center gap-3"
            >
              <div className="w-2 h-2 bg-rose-600 rounded-full animate-pulse" />
              {error}
            </motion.div>
          )}

          {successMessage && (
            <motion.div 
              initial={{ opacity: 0, y: -10 }} 
              animate={{ opacity: 1, y: 0 }} 
              exit={{ opacity: 0, y: -10 }}
              className="bg-emerald-50 text-emerald-600 p-4 rounded-2xl mb-6 text-[10px] font-black border border-emerald-100 flex items-center gap-3"
            >
              <CheckCircle2 className="w-4 h-4" />
              <p>{successMessage}</p>
            </motion.div>
          )}
        </AnimatePresence>

        <form onSubmit={handleLoginSubmit(onLoginSubmit)} className="space-y-6 relative z-10">
          <div>
            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 px-1 flex items-center gap-2">
              <User className="w-3 h-3 text-blue-900" /> Username
            </label>
            <input 
              type="text" 
              placeholder="Username or email"
              autoCapitalize="none"
              autoCorrect="off"
              className={`w-full px-6 py-4 bg-slate-50 border-none rounded-2xl focus:ring-4 focus:ring-blue-900/10 transition-all font-bold text-slate-900 ${loginErrors.username ? 'ring-2 ring-rose-500' : ''}`}
              {...registerLogin('username')}
            />
            {loginErrors.username && <p className="mt-1 text-[9px] text-rose-500 font-bold uppercase pl-1">{loginErrors.username.message}</p>}
          </div>

          <div>
            <label className="block text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 px-1 flex items-center gap-2">
              <Lock className="w-3 h-3 text-blue-900" /> Password
            </label>
            <input 
              type="password" 
              placeholder="••••••••"
              className={`w-full px-6 py-4 bg-slate-50 border-none rounded-2xl focus:ring-4 focus:ring-blue-900/10 transition-all font-bold text-slate-900 ${loginErrors.password ? 'ring-2 ring-rose-500' : ''}`}
              {...registerLogin('password')}
            />
            {loginErrors.password && <p className="mt-1 text-[9px] text-rose-500 font-bold uppercase pl-1">{loginErrors.password.message}</p>}
          </div>

          <button 
            type="submit" disabled={loading}
            className="w-full py-5 bg-blue-900 text-white rounded-3xl font-black text-lg shadow-xl shadow-blue-900/30 flex items-center justify-center gap-3 active:scale-95 transition-all uppercase italic tracking-widest"
          >
            {loading ? <Loader2 className="w-6 h-6 animate-spin" /> : <>LOGIN <LogIn className="w-5 h-5" /></>}
          </button>
        </form>

        <div className="mt-10 text-center text-[10px] font-black uppercase tracking-widest text-slate-400">
          <p>Don't have an account? <Link to="/register" className="text-blue-900 hover:underline">Register now</Link></p>
        </div>
      </div>
    </div>
  );
}


