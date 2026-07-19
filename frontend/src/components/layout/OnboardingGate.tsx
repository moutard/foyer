import { Spin } from 'antd';
import { Navigate, Outlet } from 'react-router-dom';
import { useSettings } from '../../api/settings';

/** Redirects incomplete households into the first-login wizard. */
export function OnboardingGate() {
  const { data: settings, isLoading } = useSettings();

  if (isLoading || !settings) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <Spin size="large" />
      </div>
    );
  }

  if (!settings.onboardingCompletedAt) {
    return <Navigate to="/onboarding" replace />;
  }

  return <Outlet />;
}
