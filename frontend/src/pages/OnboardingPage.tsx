import { useState } from 'react';
import { Button, Card, Steps, Typography, Spin, Space } from 'antd';
import { Navigate, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useCompleteOnboarding, useSettings } from '../api/settings';
import { Logo } from '../components/common/Logo';
import { OnboardingFamilyStep } from '../components/onboarding/OnboardingFamilyStep';
import { OnboardingTimelineStep } from '../components/onboarding/OnboardingTimelineStep';
import { OnboardingPortfolioStep } from '../components/onboarding/OnboardingPortfolioStep';
import { OnboardingBudgetStep } from '../components/onboarding/OnboardingBudgetStep';
import { useBrand } from '../theme/useBrand';

const STEP_KEYS = ['family', 'timeline', 'portfolio', 'budget'] as const;

export function OnboardingPage() {
  const { t } = useTranslation();
  const brand = useBrand();
  const navigate = useNavigate();
  const { data: settings, isLoading } = useSettings();
  const complete = useCompleteOnboarding();
  const [step, setStep] = useState(0);

  if (isLoading || !settings) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <Spin size="large" />
      </div>
    );
  }

  if (settings.onboardingCompletedAt) {
    return <Navigate to="/" replace />;
  }

  const isLast = step >= STEP_KEYS.length - 1;

  function finish() {
    complete.mutate(undefined, {
      onSuccess: () => navigate('/', { replace: true }),
    });
  }

  function next() {
    if (isLast) {
      finish();
      return;
    }
    setStep((s) => s + 1);
  }

  const key = STEP_KEYS[step]!;

  return (
    <div
      style={{
        minHeight: '100vh',
        background: brand.loginBg,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
        padding: '48px 16px',
      }}
    >
      <Card style={{ width: '100%', maxWidth: 820 }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, marginBottom: 24 }}>
          <Logo size={36} />
          <Typography.Title level={3} style={{ margin: 0 }}>
            {t('onboarding.title')}
          </Typography.Title>
          <Typography.Text type="secondary">{t('onboarding.subtitle')}</Typography.Text>
        </div>

        <Steps
          current={step}
          size="small"
          style={{ marginBottom: 28 }}
          items={STEP_KEYS.map((k) => ({ title: t(`onboarding.steps.${k}`) }))}
        />

        <Typography.Title level={4} style={{ marginTop: 0 }}>
          {t(`onboarding.${key}Title`)}
        </Typography.Title>
        <Typography.Paragraph type="secondary">{t(`onboarding.${key}Body`)}</Typography.Paragraph>

        <div style={{ marginBottom: 28 }}>
          {key === 'family' && <OnboardingFamilyStep />}
          {key === 'timeline' && <OnboardingTimelineStep />}
          {key === 'portfolio' && <OnboardingPortfolioStep />}
          {key === 'budget' && <OnboardingBudgetStep />}
        </div>

        <Space style={{ width: '100%', justifyContent: 'space-between' }}>
          <Button type="text" onClick={finish} disabled={complete.isPending}>
            {t('onboarding.skipAll')}
          </Button>
          <Space>
            {step > 0 && (
              <Button onClick={() => setStep((s) => s - 1)} disabled={complete.isPending}>
                {t('common.back')}
              </Button>
            )}
            <Button onClick={next} disabled={complete.isPending}>
              {t('onboarding.skipStep')}
            </Button>
            <Button type="primary" onClick={next} loading={complete.isPending}>
              {isLast ? t('onboarding.finish') : t('onboarding.continue')}
            </Button>
          </Space>
        </Space>
      </Card>
    </div>
  );
}
