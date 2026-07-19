import { useState } from 'react';
import { Card, Select, Typography, Button, Table, Space, Spin, Segmented, Input, Alert } from 'antd';
import {
  ReloadOutlined,
  DatabaseOutlined,
  FolderOpenOutlined,
  FileOutlined,
  SunOutlined,
  MoonOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { CURRENCIES } from '@finance/shared';
import type { Currency, ExchangeRateDTO } from '@finance/shared';

const CURRENCY_SYMBOLS: Record<Currency, string> = {
  EUR: '€',
  USD: '$',
  GBP: '£',
};
import {
  useSettings,
  useUpdateSettings,
  useDatabaseInfo,
  useSetDatabaseLocation,
  useResetDatabaseLocation,
  useBrowseDatabasePath,
} from '../api/settings';
import { useExchangeRates, useRefreshExchangeRates } from '../api/exchangeRates';
import { setActiveBrand, type BrandKey } from '../theme/brand';
import { useBrand } from '../theme/useBrand';
import { ApiError } from '../api/client';
import { resolveAppLanguage, type AppLanguage } from '../i18n';

function DatabaseCard() {
  const { t } = useTranslation();
  const { data: info, isLoading } = useDatabaseInfo();
  const setLocation = useSetDatabaseLocation();
  const reset = useResetDatabaseLocation();
  const browse = useBrowseDatabasePath();
  const [path, setPath] = useState('');

  function chooseFolder() {
    browse.mutate('folder', {
      onSuccess: ({ path: folder }) => {
        if (folder) {
          setPath(`${folder.replace(/\/?$/, '/')}foyer.sqlite`);
        }
      },
    });
  }

  function chooseFile() {
    browse.mutate('file', {
      onSuccess: ({ path: file }) => {
        if (file) setPath(file);
      },
    });
  }

  const errorMsg =
    setLocation.error instanceof ApiError
      ? setLocation.error.message
      : setLocation.isError
        ? t('settings.errorGeneric')
        : null;

  return (
    <Card
      title={
        <Space>
          <DatabaseOutlined />
          {t('settings.database')}
        </Space>
      }
    >
      <Typography.Paragraph type="secondary">{t('settings.databaseHelp')}</Typography.Paragraph>

      {isLoading || !info ? (
        <Spin />
      ) : (
        <Space direction="vertical" size={12} style={{ width: '100%' }}>
          <div>
            <Typography.Text type="secondary">{t('settings.currentLocation')}</Typography.Text>
            <div>
              <Typography.Text code copyable style={{ fontSize: 12 }}>
                {info.path}
              </Typography.Text>
            </div>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {info.exists
                ? `${(info.sizeBytes / 1024).toFixed(0)} ${t('settings.kb')}`
                : t('settings.fileNotCreated')}
              {info.isDefault
                ? ` · ${t('settings.defaultLocation')}`
                : ` · ${t('settings.customLocation')}`}
            </Typography.Text>
          </div>

          <div>
            <Space wrap style={{ marginBottom: 8 }}>
              <Button
                icon={<FolderOpenOutlined />}
                loading={browse.isPending && browse.variables === 'folder'}
                onClick={chooseFolder}
              >
                {t('settings.chooseFolder')}
              </Button>
              <Button
                icon={<FileOutlined />}
                loading={browse.isPending && browse.variables === 'file'}
                onClick={chooseFile}
              >
                {t('settings.existingFile')}
              </Button>
            </Space>
            <Space.Compact style={{ width: '100%' }}>
              <Input
                placeholder="/Users/you/Dropbox/Foyer/foyer.sqlite"
                value={path}
                onChange={(e) => setPath(e.target.value)}
              />
              <Button
                type="primary"
                loading={setLocation.isPending}
                disabled={!path.trim()}
                onClick={() => setLocation.mutate(path.trim(), { onSuccess: () => setPath('') })}
              >
                {t('settings.useThisLocation')}
              </Button>
            </Space.Compact>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {t('settings.folderHelp')}
            </Typography.Text>
          </div>

          {errorMsg && <Alert type="error" showIcon message={errorMsg} />}
          {setLocation.isSuccess && (
            <Alert type="success" showIcon message={t('settings.locationUpdated')} />
          )}

          {!info.isDefault && (
            <Button danger loading={reset.isPending} onClick={() => reset.mutate()}>
              {t('settings.resetDefault')}
            </Button>
          )}
        </Space>
      )}
    </Card>
  );
}

export function SettingsPage() {
  const { t, i18n } = useTranslation();
  const brand = useBrand();
  const lang = resolveAppLanguage(i18n.language);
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
      <Card title={t('settings.language')}>
        <Typography.Paragraph type="secondary">{t('settings.languageHelp')}</Typography.Paragraph>
        <Segmented<AppLanguage>
          value={lang}
          onChange={(value) => void i18n.changeLanguage(value)}
          options={[
            { value: 'fr', label: t('settings.langFr') },
            { value: 'en', label: t('settings.langEn') },
          ]}
        />
      </Card>

      <Card title={t('settings.appearance')}>
        <Typography.Paragraph type="secondary">{t('settings.appearanceHelp')}</Typography.Paragraph>
        <Segmented<BrandKey>
          value={brand.key}
          onChange={(value) => setActiveBrand(value)}
          options={[
            {
              value: 'foyer',
              label: (
                <Space size={6}>
                  <SunOutlined />
                  {t('settings.themeLight')}
                </Space>
              ),
            },
            {
              value: 'foyer_dark',
              label: (
                <Space size={6}>
                  <MoonOutlined />
                  {t('settings.themeDark')}
                </Space>
              ),
            },
          ]}
        />
      </Card>

      <Card title={t('settings.displayCurrency')}>
        <Typography.Paragraph type="secondary">{t('settings.displayCurrencyHelp')}</Typography.Paragraph>
        <Select
          value={settings.displayCurrency}
          style={{ width: 160 }}
          loading={updateSettings.isPending}
          options={CURRENCIES.map((c) => ({
            value: c,
            label: `${CURRENCY_SYMBOLS[c]} ${c}`,
          }))}
          onChange={(value) => updateSettings.mutate({ displayCurrency: value })}
        />
      </Card>

      <Card
        title={t('settings.exchangeRates')}
        extra={
          <Button
            icon={<ReloadOutlined />}
            loading={refreshMutation.isPending}
            onClick={() => refreshMutation.mutate()}
          >
            {t('settings.refresh')}
          </Button>
        }
      >
        <Typography.Paragraph type="secondary">
          {t('settings.exchangeHelp')}
          {settings.lastExchangeRateRefreshAt
            ? ` ${t('settings.lastRefresh', {
                date: dayjs(settings.lastExchangeRateRefreshAt).format('DD/MM/YYYY HH:mm'),
              })}`
            : ` ${t('settings.neverRefreshed')}`}
        </Typography.Paragraph>
        <Table<ExchangeRateDTO>
          rowKey="id"
          loading={ratesLoading}
          dataSource={rates}
          pagination={false}
          columns={[
            { title: t('settings.pair'), render: (_, r) => `${r.baseCurrency} → ${r.quoteCurrency}` },
            { title: t('settings.rate'), dataIndex: 'rate' },
            { title: t('settings.date'), dataIndex: 'asOfDate' },
            { title: t('settings.source'), dataIndex: 'source' },
          ]}
        />
      </Card>

      <DatabaseCard />
    </Space>
  );
}
