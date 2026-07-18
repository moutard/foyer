import { useEffect } from 'react';
import { Button, Card, Form, Input, Typography, Alert, Spin, Divider } from 'antd';
import { useNavigate } from 'react-router-dom';
import { useBootstrap, useBootstrapStatus, useLogin } from '../api/auth';
import { ApiError } from '../api/client';
import { Logo } from '../components/common/Logo';
import { BRAND_DEEP } from '../theme/chartColors';

export function LoginPage() {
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
        background: `radial-gradient(120% 120% at 50% 0%, #f7e9dd 0%, #f4ece1 55%)`,
      }}
    >
      <Card style={{ width: 400 }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, marginBottom: 20 }}>
          <Logo size={40} textColor={BRAND_DEEP} />
          <Typography.Text type="secondary" style={{ fontSize: 13 }}>
            Le patrimoine de toute la famille, réuni sous un même toit.
          </Typography.Text>
        </div>

        {needsBootstrap ? (
          <>
            <Typography.Paragraph type="secondary" style={{ textAlign: 'center' }}>
              Première connexion — créez le premier compte de la famille.
            </Typography.Paragraph>
            <Form
              layout="vertical"
              onFinish={(values) => bootstrapMutation.mutate(values)}
              disabled={bootstrapMutation.isPending}
            >
              <Form.Item name="firstName" label="Prénom" rules={[{ required: true }]}>
                <Input autoFocus />
              </Form.Item>
              <Form.Item name="lastName" label="Nom" rules={[{ required: true }]}>
                <Input />
              </Form.Item>
              <Form.Item name="username" label="Identifiant" rules={[{ required: true, min: 3 }]}>
                <Input />
              </Form.Item>
              <Form.Item
                name="password"
                label="Mot de passe"
                rules={[{ required: true, min: 8, message: 'Au moins 8 caractères' }]}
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
                      : 'Une erreur est survenue'
                  }
                  style={{ marginBottom: 16 }}
                />
              )}
              <Button type="primary" htmlType="submit" block loading={bootstrapMutation.isPending}>
                Créer le compte
              </Button>
            </Form>
          </>
        ) : (
          <Form layout="vertical" onFinish={(values) => loginMutation.mutate(values)} disabled={loginMutation.isPending}>
            <Form.Item name="username" label="Identifiant" rules={[{ required: true }]}>
              <Input autoFocus />
            </Form.Item>
            <Form.Item name="password" label="Mot de passe" rules={[{ required: true }]}>
              <Input.Password />
            </Form.Item>
            {loginMutation.isError && (
              <Alert
                type="error"
                showIcon
                message={
                  loginMutation.error instanceof ApiError
                    ? loginMutation.error.message
                    : 'Une erreur est survenue'
                }
                style={{ marginBottom: 16 }}
              />
            )}
            <Button type="primary" htmlType="submit" block loading={loginMutation.isPending}>
              Se connecter
            </Button>
          </Form>
        )}
        <Divider style={{ margin: '16px 0 0' }} />
        <Typography.Paragraph type="secondary" style={{ textAlign: 'center', marginTop: 12, marginBottom: 0, fontSize: 12 }}>
          Application auto-hébergée — vos données restent locales.
        </Typography.Paragraph>
      </Card>
    </div>
  );
}
