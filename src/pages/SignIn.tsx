import React, { useState } from 'react';
import { LayoutGrid, ShieldAlert } from 'lucide-react';
import { motion } from 'motion/react';
import { BrandingSection } from '../components/BrandingSection';
import { LoginForm } from '../components/LoginForm';
import { RoleToggle } from '../components/RoleToggle';
import { useAuth } from '../context/AuthContext';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import apiClient from '../services/apiClient';
import { supabase } from '../supabaseClient';

export const SignIn = () => {
  const [role, setRole] = useState<'employee' | 'admin'>('employee');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isSuspended = searchParams.get('suspended') === 'true';

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      // Use our own backend — works without Supabase being active.
      const res = await apiClient.post('/auth/login', { email, password });
      const { token, user: userData } = res.data;

      if (role === 'admin' && userData.role !== 'ADMIN') {
        setError('This account does not have admin privileges. Please use the Employee tab.');
        return;
      }

      login(token, userData);
      navigate(userData.role === 'ADMIN' ? '/admin' : '/');
    } catch (err: any) {
      const status: number | undefined = err.response?.status;
      const code: string | undefined = err.response?.data?.code;

      if (!err.response) {
        setError('Cannot reach the server. Make sure the application is running and try again.');
      } else if (status === 403 && code === 'SUSPENDED') {
        setError('Your account has been suspended by an administrator. Please contact IT support.');
      } else if (status === 401 && code === 'NEEDS_LOCAL_PASSWORD') {
        setError('This account uses Google/Supabase login. Go to Sign Up and register with the same email to set a local password — it only takes a few seconds.');
      } else if (status === 401) {
        setError('Incorrect email or password. Please try again.');
      } else {
        setError(err.response?.data?.message || 'Sign in failed. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setError('');
    const { error: oauthError } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: window.location.origin }
    });
    if (oauthError) setError(oauthError.message);
  };

  return (
    <div className="min-h-screen flex w-full bg-white overflow-x-hidden">
      <BrandingSection />

      <div className="w-full lg:w-1/2 flex flex-col items-center justify-center p-6 md:p-8 lg:p-10 bg-slate-50/30 min-h-screen overflow-y-auto">
        <div className="lg:hidden flex items-center gap-3 mb-8 self-start">
          <div className="p-2 bg-blue-600 rounded-lg">
            <LayoutGrid className="w-6 h-6 text-white" />
          </div>
          <span className="font-bold text-xl tracking-tight text-slate-900">Enterprise KB</span>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-md"
        >
          <div className="mb-1">
            <h2 className="text-slate-900 text-3xl font-black tracking-tight mb-1">
              {role === 'admin' ? 'Admin Portal' : 'Welcome Back'}
            </h2>
            <p className="text-slate-500 text-lg font-medium">
              {role === 'admin'
                ? 'Access the management console to update the knowledge base.'
                : 'Please enter your credentials to access the internal knowledge base.'}
            </p>
          </div>

          <RoleToggle role={role} setRole={setRole} />

          {isSuspended && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-4 p-4 bg-orange-50 border border-orange-200 rounded-xl flex items-start gap-3"
            >
              <ShieldAlert className="w-5 h-5 text-orange-500 flex-shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-black text-orange-700">Account Suspended</p>
                <p className="text-xs font-medium text-orange-600 mt-0.5">
                  Your account has been suspended by an administrator. Please contact IT support for assistance.
                </p>
              </div>
            </motion.div>
          )}

          {error && (
            <div className="mb-1 p-2 bg-red-50 border border-red-100 text-red-600 rounded-xl text-xs font-bold">
              {error}
            </div>
          )}

          <LoginForm
            email={email}
            setEmail={setEmail}
            password={password}
            setPassword={setPassword}
            onSubmit={handleSignIn}
            onGoogleSignIn={handleGoogleSignIn}
            loading={loading}
          />

          <p className="mt-2 text-center text-sm font-bold text-slate-500">
            Don't have an account?{' '}
            <Link to="/signup" className="text-blue-600 hover:underline">
              Sign Up
            </Link>
          </p>

          <div className="mt-1 pt-1 border-t border-slate-200 flex flex-col md:flex-row items-center justify-between gap-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
            <p>© 2024 Enterprise IT Knowledge Base</p>
            <div className="flex gap-6">
              <a href="#" className="hover:text-blue-600 transition-colors">Help Desk</a>
              <a href="#" className="hover:text-blue-600 transition-colors">Privacy Policy</a>
              <a href="#" className="hover:text-blue-600 transition-colors">Terms</a>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  );
};
