import { Card, Select, Typography, Button, Table, Space, Spin } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { CURRENCIES } from '@finance/shared';
import type { ExchangeRateDTO } from '@finance/shared';
import { useSettings, useUpdateSettings } from '../api/settings';
import { useExchangeRates, useRefreshExchangeRates } from '../api/exchangeRates';

export function SettingsPage() {
  const { data: settings, isLoading: settingsLoading } = useSettings();
  const updateSettings = useUpdateSettings();
  const { data: rates, isLoading: ratesLoading } = useExchangeRates();
  const refreshMutation = useRefreshExchangeRates();

  if (settingsLoading || !settings) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}>
        <Spin size="large" />
      </div>
    );
  }

  return (
    <Space direction="vertical" size={24} style={{ width: '100%' }}>
      <Card title="Devise d'affichage">
        <Typography.Paragraph type="secondary">
          Le patrimoine total et les graphiques sont convertis dans cette devise.
        </Typography.Paragraph>
        <Select
          value={settings.displayCurrency}
          style={{ width: 160 }}
          loading={updateSettings.isPending}
          options={CURRENCIES.map((c) => ({ value: c, label: c }))}
          onChange={(value) => updateSettings.mutate({ displayCurrency: value })}
        />
      </Card>

      <Card
        title="Taux de change"
        extra={
          <Button
            icon={<ReloadOutlined />}
            loading={refreshMutation.isPending}
            onClick={() => refreshMutation.mutate()}
          >
            Rafraîchir
          </Button>
        }
      >
        <Typography.Paragraph type="secondary">
          Récupérés automatiquement depuis Frankfurter.app (taux BCE), base EUR.
          {settings.lastExchangeRateRefreshAt &&
            ` Dernier rafraîchissement : ${dayjs(settings.lastExchangeRateRefreshAt).format('DD/MM/YYYY HH:mm')}.`}
        </Typography.Paragraph>
        <Table<ExchangeRateDTO>
          rowKey="id"
          loading={ratesLoading}
          dataSource={rates}
          pagination={false}
          columns={[
            { title: 'Paire', render: (_, r) => `${r.baseCurrency} → ${r.quoteCurrency}` },
            { title: 'Taux', dataIndex: 'rate' },
            { title: 'Date', dataIndex: 'asOfDate' },
            { title: 'Source', dataIndex: 'source' },
          ]}
        />
      </Card>
    </Space>
  );
}
