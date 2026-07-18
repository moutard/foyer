import { Routes, Route } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { LoginPage } from './pages/LoginPage';
import { HomePage } from './pages/HomePage';
import { AssetDetailPage } from './pages/AssetDetailPage';
import { LiabilitiesPage } from './pages/LiabilitiesPage';
import { LiabilityDetailPage } from './pages/LiabilityDetailPage';
import { FamilyMembersPage } from './pages/FamilyMembersPage';
import { SettingsPage } from './pages/SettingsPage';

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<HomePage />} />
          <Route path="/assets/:id" element={<AssetDetailPage />} />
          <Route path="/liabilities" element={<LiabilitiesPage />} />
          <Route path="/liabilities/:id" element={<LiabilityDetailPage />} />
          <Route path="/family" element={<FamilyMembersPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Route>
    </Routes>
  );
}
