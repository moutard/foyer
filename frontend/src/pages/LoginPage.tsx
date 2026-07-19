import { useEffect } from 'react';
import { Button, Card, Form, Input, Typography, Alert, Spin, Divider } from 'antd';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useBootstrap, useBootstrapStatus, useLogin } from '../api/auth';
import { ApiError } from '../api/client';
import { Logo } from '../components/common/Logo';
import { useBrand } from '../theme/useBrand';

export function LoginPage() {
  const { t } = useTranslation();
  const brand = useBrand();
  const navigate = useNavigate();
  const { data: status, isLoading: statusLoading } = useBootstrapStatus();
  const loginMutation = useLogin();
  const bootstrapMutation = useBootstrap();

  useEffect(() => {
    if (loginMutation.isSuccess || bootstrapMutation.isSuccess) {
      navigate('/', { replace: true });
    }
  }, [loginMutation.isSuccess, bootstrapMutation.isSuccess, navigate]);

  if (statusLoading) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100vh' }}>
        <Spin size="large" />
      </div>
    );
  }

  const needsBootstrap = status?.needsBootstrap ?? false;

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        height: '100vh',
        background: brand.loginBg,
      }}
    >
      <Card style={{ width: 400 }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, marginBottom: 20 }}>
          <Logo size={40} />
          <Typography.Text type="secondary" style={{ fontSize: 13 }}>
            {t('app.tagline')}
          </Typography.Text>
        </div>

        {needsBootstrap ? (
          <>
            <Typography.Paragraph type="secondary" style={{ textAlign: 'center' }}>
              {t('login.firstAccount')}
            </Typography.Paragraph>
            <Form
              layout="vertical"
              onFinish={(values) => bootstrapMutation.mutate(values)}
              disabled={bootstrapMutation.isPending}
            >
              <Form.Item name="firstName" label={t('login.firstName')} rules={[{ required: true }]}>
                <Input autoFocus />
              </Form.Item>
              <Form.Item name="lastName" label={t('login.lastName')} rules={[{ required: true }]}>
                <Input />
              </Form.Item>
              <Form.Item name="username" label={t('login.username')} rules={[{ required: true, min: 3 }]}>
                <Input />
              </Form.Item>
              <Form.Item
                name="password"
                label={t('login.password')}
                rules={[{ required: true, min: 8, message: t('login.passwordMin') }]}
              >
                <Input.Password />
              </Form.Item>
              {bootstrapMutation.isError && (
                <Alert
                  type="error"
                  showIcon
                  message={
                    bootstrapMutation.error instanceof ApiError
                      ? bootstrapMutation.error.message
                      : t('common.loadingError')
                  }
                  style={{ marginBottom: 16 }}
                />
              )}
              <Button type="primary" htmlType="submit" block loading={bootstrapMutation.isPending}>
                {t('login.createAccount')}
              </Button>
            </Form>
          </>
        ) : (
          <Form layout="vertical" onFinish={(values) => loginMutation.mutate(values)} disabled={loginMutation.isPending}>
            <Form.Item name="username" label={t('login.username')} rules={[{ required: true }]}>
              <Input autoFocus />
            </Form.Item>
            <Form.Item name="password" label={t('login.password')} rules={[{ required: true }]}>
              <Input.Password />
            </Form.Item>
            {loginMutation.isError && (
              <Alert
                type="error"
                showIcon
                message={
                  loginMutation.error instanceof ApiError
                    ? loginMutation.error.message
                    : t('common.loadingError')
                }
                style={{ marginBottom: 16 }}
              />
            )}
            <Button type="primary" htmlType="submit" block loading={loginMutation.isPending}>
              {t('login.signIn')}
            </Button>
          </Form>
        )}
        <Divider style={{ margin: '16px 0 0' }} />
        <Typography.Paragraph
          type="secondary"
          style={{ textAlign: 'center', marginTop: 12, marginBottom: 0, fontSize: 12 }}
        >
          {t('app.selfHosted')}
        </Typography.Paragraph>
      </Card>
    </div>
  );
}
