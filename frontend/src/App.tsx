import { Navigate, Routes, Route } from 'react-router-dom';
import { AppLayout } from './components/layout/AppLayout';
import { ProtectedRoute } from './components/layout/ProtectedRoute';
import { OnboardingGate } from './components/layout/OnboardingGate';
import { LoginPage } from './pages/LoginPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { HomePage } from './pages/HomePage';
import { AssetDetailPage } from './pages/AssetDetailPage';
import { LiabilityDetailPage } from './pages/LiabilityDetailPage';
import { FamilyMembersPage } from './pages/FamilyMembersPage';
import { SettingsPage } from './pages/SettingsPage';
import { BudgetPage } from './pages/BudgetPage';
import { PlanPage } from './pages/PlanPage';
import { TimelinePage } from './pages/TimelinePage';

export function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedRoute />}>
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route element={<OnboardingGate />}>
          <Route element={<AppLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/budget" element={<BudgetPage />} />
            <Route path="/assets/:id" element={<AssetDetailPage />} />
            <Route path="/liabilities" element={<Navigate to="/" replace />} />
            <Route path="/liabilities/:id" element={<LiabilityDetailPage />} />
            <Route path="/plan" element={<PlanPage />} />
            <Route path="/timeline" element={<TimelinePage />} />
            <Route path="/family" element={<FamilyMembersPage />} />
            <Route path="/settings" element={<SettingsPage />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  );
}
