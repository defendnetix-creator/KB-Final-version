import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export const PublicRoute = () => {
  const { user, loading } = useAuth();

  // Wait for validation — prevents the login page from briefly flashing for
  // already-authenticated users, and prevents bypassing auth on the login page.
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-blue-600 rounded-full animate-spin" />
      </div>
    );
  }

  // Authenticated and active users are redirected to their dashboard
  if (user && user.status !== 'INACTIVE' && user.status !== 'SUSPENDED') {
    return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/'} replace />;
  }

  return <Outlet />;
};
