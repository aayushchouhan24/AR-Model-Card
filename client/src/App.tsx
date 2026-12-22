import { Routes, Route, Navigate } from 'react-router-dom';
import LandingPage from './pages/LandingPage';
import ViewerPage from './pages/viewer/ViewerPage';
import ScanPage from './pages/viewer/ScanPage';
import LoginPage from './pages/admin/LoginPage';
import DashboardPage from './pages/admin/DashboardPage';
import ExperienceEditorPage from './pages/admin/ExperienceEditorPage';
import ExperienceDetailPage from './pages/admin/ExperienceDetailPage';
import ProtectedRoute from './components/ProtectedRoute';
import AdminUsersPage from './pages/admin/AdminUsersPage';

const guard = (el: React.ReactNode) => <ProtectedRoute>{el}</ProtectedRoute>;

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/x/:slug" element={<ViewerPage />} />
      <Route path="/scan" element={<ScanPage />} />
      <Route path="/scan/:ownerId" element={<ScanPage />} />
      <Route path="/login" element={<LoginPage mode="login" />} />
      <Route path="/signup" element={<LoginPage mode="signup" />} />
      <Route path="/dashboard" element={guard(<DashboardPage />)} />
      <Route path="/dashboard/new" element={guard(<ExperienceEditorPage />)} />
      <Route path="/dashboard/x/:id" element={guard(<ExperienceDetailPage />)} />
      <Route path="/dashboard/admin" element={<ProtectedRoute admin><AdminUsersPage /></ProtectedRoute>} />
      <Route path="/dashboard/x/:id/edit" element={guard(<ExperienceEditorPage key="edit" />)} />
      {/* links from the old single-admin version */}
      <Route path="/admin/login" element={<Navigate to="/login" replace />} />
      <Route path="/admin/*" element={<Navigate to="/dashboard" replace />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
