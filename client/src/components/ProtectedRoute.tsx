import { useEffect } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../stores/auth.store';

/** Signed-in pages; `admin` also requires the admin role. Loads the account once after a page reload. */
export default function ProtectedRoute({ children, admin = false }: { children: React.ReactNode; admin?: boolean }) {
  const { token, user, refresh } = useAuthStore();
  const location = useLocation();
  useEffect(() => { if (token && !user) refresh(); }, [token, user, refresh]);
  if (!token) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (admin && user && user.role !== 'admin') return <Navigate to="/dashboard" replace />;
  if (admin && !user) return null;
  return <>{children}</>;
}
