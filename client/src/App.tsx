import { Routes, Route } from 'react-router-dom';
import ARViewer from './pages/ARViewer';
import LoginPage from './pages/admin/LoginPage';
import DashboardPage from './pages/admin/DashboardPage';
import CreateExperiencePage from './pages/admin/CreateExperiencePage';
import EditExperiencePage from './pages/admin/EditExperiencePage';
import ProtectedRoute from './components/ProtectedRoute';

export default function App() {
  return (
    <Routes>
      {/* Public AR viewer */}
      <Route path="/" element={<ARViewer />} />

      {/* Admin auth */}
      <Route path="/admin/login" element={<LoginPage />} />

      {/* Protected admin routes */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute>
            <DashboardPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/experiences/new"
        element={
          <ProtectedRoute>
            <CreateExperiencePage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/experiences/:id/edit"
        element={
          <ProtectedRoute>
            <EditExperiencePage />
          </ProtectedRoute>
        }
      />
    </Routes>
  );
}
