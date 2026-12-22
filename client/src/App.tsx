import { Routes, Route, Navigate } from 'react-router-dom';
import ViewerPage from './pages/viewer/ViewerPage';
import ScanPage from './pages/viewer/ScanPage';

export default function App() {
  return (
    <Routes>
      <Route path="/x/:slug" element={<ViewerPage />} />
      <Route path="/scan/:ownerId" element={<ScanPage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
