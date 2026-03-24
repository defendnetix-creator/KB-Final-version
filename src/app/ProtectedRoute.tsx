import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

interface ProtectedRouteProps {
  allowedRoles?: ('ADMIN' | 'USER')[];
}

export const ProtectedRoute = ({ allowedRoles }: ProtectedRouteProps) => {
  const { user, loading } = useAuth();

  // Always wait for server-side token validation before rendering anything
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="w-8 h-8 border-4 border-slate-200 border-t-blue-600 rounded-full animate-spin" />
      </div>
    );
  }

  // No valid session — send to login
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // Suspended/inactive accounts are blocked at every protected route
  if (user.status === 'INACTIVE' || user.status === 'SUSPENDED') {
    return <Navigate to="/login?suspended=true" replace />;
  }

  // Wrong role — redirect to the user's own dashboard instead of a dead end
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={user.role === 'ADMIN' ? '/admin' : '/'} replace />;
  }

  return <Outlet />;
};
