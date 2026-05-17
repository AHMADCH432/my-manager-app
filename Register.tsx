import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { register } from '../services/api';
import { UserPlus } from 'lucide-react';
import { useAuthStore } from '../store/useAuthStore';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';

const registerSchema = z.object({
  name: z.string().min(2, 'Name is required'),
  username: z.string().min(3, 'Username must be at least 3 characters'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

type RegisterForm = z.infer<typeof registerSchema>;

export default function Register() {
  const [error, setError] = useState('');
  const setAuth = useAuthStore(state => state.setAuth);
  const navigate = useNavigate();

  const { register: regInput, handleSubmit, formState: { errors } } = useForm<RegisterForm>({
    resolver: zodResolver(registerSchema)
  });

  const onSubmit = async (data: RegisterForm) => {
    try {
      const res = await register(data);
      setAuth(res.data.token, res.data.user);
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Registration failed');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900 p-4 transition-colors">
      <div className="max-w-md w-full bg-white dark:bg-slate-800 rounded-3xl shadow-2xl p-8 border border-slate-100 dark:border-slate-700">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-black text-slate-900 dark:text-white tracking-tighter italic uppercase">Create Account</h1>
          <p className="text-slate-500 dark:text-slate-400 mt-2">Start your financial journey with us.</p>
        </div>

        {error && <div className="bg-rose-50 text-rose-600 p-3 rounded-xl mb-6 text-sm font-medium border border-rose-100">{error}</div>}

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2 px-1">Full Name</label>
            <input 
              type="text" 
              className={`w-full px-5 py-3 bg-slate-50 dark:bg-slate-900 border-none rounded-2xl focus:ring-2 focus:ring-blue-900 transition-all font-medium text-slate-900 dark:text-white ${errors.name ? 'ring-2 ring-rose-500' : ''}`}
              {...regInput('name')}
              placeholder="e.g. John Doe"
            />
            {errors.name && <p className="mt-1 text-[9px] text-rose-500 font-bold uppercase">{errors.name.message}</p>}
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2 px-1">Username</label>
            <input 
              type="text" 
              className={`w-full px-5 py-3 bg-slate-50 dark:bg-slate-900 border-none rounded-2xl focus:ring-2 focus:ring-blue-900 transition-all font-medium text-slate-900 dark:text-white ${errors.username ? 'ring-2 ring-rose-500' : ''}`}
              {...regInput('username')}
            />
            {errors.username && <p className="mt-1 text-[9px] text-rose-500 font-bold uppercase">{errors.username.message}</p>}
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2 px-1">Email</label>
            <input 
              type="email" 
              className={`w-full px-5 py-3 bg-slate-50 dark:bg-slate-900 border-none rounded-2xl focus:ring-2 focus:ring-blue-900 transition-all font-medium text-slate-900 dark:text-white ${errors.email ? 'ring-2 ring-rose-500' : ''}`}
              {...regInput('email')}
            />
            {errors.email && <p className="mt-1 text-[9px] text-rose-500 font-bold uppercase">{errors.email.message}</p>}
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-400 uppercase tracking-widest mb-2 px-1">Password</label>
            <input 
              type="password" 
              className={`w-full px-5 py-3 bg-slate-50 dark:bg-slate-900 border-none rounded-2xl focus:ring-2 focus:ring-blue-900 transition-all font-medium text-slate-900 dark:text-white ${errors.password ? 'ring-2 ring-rose-500' : ''}`}
              {...regInput('password')}
            />
            {errors.password && <p className="mt-1 text-[9px] text-rose-500 font-bold uppercase">{errors.password.message}</p>}
          </div>
          <button type="submit" className="w-full py-4 bg-blue-900 text-white rounded-2xl font-black text-lg hover:bg-blue-800 transition-all shadow-xl flex items-center justify-center uppercase italic">
            Register <UserPlus className="ml-2 w-5 h-5" />
          </button>
        </form>

        <div className="mt-8 text-center text-sm">
          <p className="text-slate-500 dark:text-slate-400">Already have an account? <Link to="/login" className="text-blue-900 dark:text-blue-400 font-bold hover:underline">Sign in</Link></p>
        </div>
      </div>
    </div>
  );
}
