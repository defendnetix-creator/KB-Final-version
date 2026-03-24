import { Routes, Route, Navigate } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute';
import { PublicRoute } from './PublicRoute';
import { AdminLayout } from './layouts/AdminLayout';
import { AdminDashboard } from '../features/admin/AdminDashboard';
import { ArticlesManagement } from '../features/admin/ArticlesManagement';
import { CategoriesManagement } from '../features/admin/CategoriesManagement';
import { UsersManagement } from '../features/admin/UsersManagement';
import { AnalyticsPage } from '../features/admin/AnalyticsPage';
import { SettingsPage } from '../features/admin/SettingsPage';
import { UserLayout } from './layouts/UserLayout';
import { UserDashboard } from '../features/user/UserDashboard';
import { ArticleDetail } from '../features/user/ArticleDetail';
import { CategoryPage } from '../features/user/CategoryPage';
import { SignIn } from '../pages/SignIn';
import { SignUp } from '../pages/SignUp';
import { useAuth } from '../context/AuthContext';

export const AppRouter = () => {
  const { user } = useAuth();

  return (
    <Routes>
      {/* Public routes — redirect to dashboard if already authenticated */}
      <Route element={<PublicRoute />}>
        <Route path="/login" element={<SignIn />} />
        <Route path="/signup" element={<SignUp />} />
      </Route>

      {/* Admin-only routes */}
      <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<AdminDashboard />} />
          <Route path="articles" element={<ArticlesManagement />} />
          <Route path="categories" element={<CategoriesManagement />} />
          <Route path="categories/:id" element={<CategoryPage />} />
          <Route path="users" element={<UsersManagement />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
      </Route>

      {/* Authenticated user routes */}
      <Route element={<ProtectedRoute allowedRoles={['USER', 'ADMIN']} />}>
        <Route path="/" element={<UserLayout />}>
          <Route index element={
            user?.role === 'ADMIN' ? <Navigate to="/admin" replace /> : <UserDashboard />
          } />
          <Route path="kb/:id" element={<ArticleDetail />} />
          <Route path="category/:id" element={<CategoryPage />} />
        </Route>
      </Route>

      {/* Catch-all → login */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
};
