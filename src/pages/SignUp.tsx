import React, { useState } from 'react';
import { LayoutGrid } from 'lucide-react';
import { motion } from 'motion/react';
import { BrandingSection } from '../components/BrandingSection';
import { SignUpForm } from '../components/SignUpForm';
import { RoleToggle } from '../components/RoleToggle';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import apiClient from '../services/apiClient';

export const SignUp = () => {
  const [role, setRole] = useState<'employee' | 'admin'>('employee');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await apiClient.post('/auth/signup', {
        email,
        password,
        firstName,
        lastName,
        role: role === 'admin' ? 'ADMIN' : 'USER',
      });

      const { token, user: userData } = res.data;
      login(token, userData);
      navigate(userData.role === 'ADMIN' ? '/admin' : '/');
    } catch (err: any) {
      const status: number | undefined = err.response?.status;

      if (!err.response) {
        setError('Cannot reach the server. Make sure the application is running and try again.');
      } else if (status === 409) {
        setError('An account with this email already exists. Try signing in instead.');
      } else if (status === 400) {
        setError(err.response.data?.message || 'Please fill in all required fields.');
      } else {
        setError(err.response?.data?.message || 'Failed to create account. Please try again.');
      }
    } finally {
      setLoading(false);
    }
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
              {role === 'admin' ? 'Admin Registration' : 'Join the Hub'}
            </h2>
            <p className="text-slate-500 text-lg font-medium">
              {role === 'admin'
                ? 'Create an administrator account to manage resources.'
                : 'Create your account to access the internal knowledge base.'}
            </p>
          </div>

          <RoleToggle role={role} setRole={setRole} />

          {error && (
            <div className="mb-1 p-2 bg-red-50 border border-red-100 text-red-600 rounded-xl text-xs font-bold">
              {error}
            </div>
          )}

          <SignUpForm
            email={email}
            setEmail={setEmail}
            password={password}
            setPassword={setPassword}
            firstName={firstName}
            setFirstName={setFirstName}
            lastName={lastName}
            setLastName={setLastName}
            onSubmit={handleSignUp}
            loading={loading}
          />

          <p className="mt-2 text-center text-sm font-bold text-slate-500">
            Already have an account?{' '}
            <Link to="/login" className="text-blue-600 hover:underline">
              Sign In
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
