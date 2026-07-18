import { useState } from 'react';
import { Card, Select, Typography, Button, Table, Space, Spin, Segmented, Input, Alert } from 'antd';
import { ReloadOutlined, DatabaseOutlined } from '@ant-design/icons';
import dayjs from 'dayjs';
import { CURRENCIES } from '@finance/shared';
import type { ExchangeRateDTO } from '@finance/shared';
import {
  useSettings,
  useUpdateSettings,
  useDatabaseInfo,
  useSetDatabaseLocation,
  useResetDatabaseLocation,
} from '../api/settings';
import { useExchangeRates, useRefreshExchangeRates } from '../api/exchangeRates';
import { ACTIVE, BRANDS, setActiveBrand, type BrandKey } from '../theme/brand';
import { ApiError } from '../api/client';
import { useBrowseDatabasePath } from '../api/settings';
import { FolderOpenOutlined, FileOutlined } from '@ant-design/icons';

function Swatch({ color }: { color: string }) {
  return <span style={{ width: 12, height: 12, borderRadius: 4, background: color, display: 'inline-block' }} />;
}

function DatabaseCard() {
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
        ? 'Une erreur est survenue.'
        : null;

  return (
    <Card
      title={
        <Space>
          <DatabaseOutlined />
          Base de données & synchronisation
        </Space>
      }
    >
      <Typography.Paragraph type="secondary">
        Placez le fichier de base dans un dossier synchronisé (Dropbox, iCloud Drive, Google Drive…)
        et indiquez le même fichier sur chaque ordinateur de la famille. Vos données ne transitent par
        aucun serveur tiers. Une seule personne doit modifier à la fois — en cas d'édition simultanée,
        votre outil de synchronisation créera une copie « en conflit ».
      </Typography.Paragraph>

      {isLoading || !info ? (
        <Spin />
      ) : (
        <Space direction="vertical" size={12} style={{ width: '100%' }}>
          <div>
            <Typography.Text type="secondary">Emplacement actuel</Typography.Text>
            <div>
              <Typography.Text code copyable style={{ fontSize: 12 }}>
                {info.path}
              </Typography.Text>
            </div>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              {info.exists ? `${(info.sizeBytes / 1024).toFixed(0)} Ko` : 'Fichier pas encore créé'}
              {info.isDefault ? ' · emplacement par défaut' : ' · emplacement personnalisé'}
            </Typography.Text>
          </div>

          <div>
            <Space wrap style={{ marginBottom: 8 }}>
              <Button
                icon={<FolderOpenOutlined />}
                loading={browse.isPending && browse.variables === 'folder'}
                onClick={chooseFolder}
              >
                Choisir un dossier…
              </Button>
              <Button
                icon={<FileOutlined />}
                loading={browse.isPending && browse.variables === 'file'}
                onClick={chooseFile}
              >
                Fichier existant…
              </Button>
            </Space>
            <Space.Compact style={{ width: '100%' }}>
              <Input
                placeholder="/Users/vous/Dropbox/Foyer/foyer.sqlite"
                value={path}
                onChange={(e) => setPath(e.target.value)}
              />
              <Button
                type="primary"
                loading={setLocation.isPending}
                disabled={!path.trim()}
                onClick={() => setLocation.mutate(path.trim(), { onSuccess: () => setPath('') })}
              >
                Utiliser cet emplacement
              </Button>
            </Space.Compact>
            <Typography.Text type="secondary" style={{ fontSize: 12 }}>
              « Choisir un dossier » propose un nouveau fichier <code>foyer.sqlite</code> ; « Fichier
              existant » adopte un fichier déjà synchronisé depuis un autre poste.
            </Typography.Text>
          </div>

          {errorMsg && <Alert type="error" showIcon message={errorMsg} />}
          {setLocation.isSuccess && (
            <Alert
              type="success"
              showIcon
              message="Emplacement mis à jour et appliqué immédiatement (aucun redémarrage nécessaire)."
            />
          )}

          {!info.isDefault && (
            <Button danger loading={reset.isPending} onClick={() => reset.mutate()}>
              Rétablir l'emplacement par défaut
            </Button>
          )}
        </Space>
      )}
    </Card>
  );
}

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
      <Card title="Apparence">
        <Typography.Paragraph type="secondary">
          Choisissez l'identité visuelle de l'application. Le changement recharge la page.
        </Typography.Paragraph>
        <Segmented<BrandKey>
          value={ACTIVE.key}
          onChange={(value) => setActiveBrand(value)}
          options={(Object.keys(BRANDS) as BrandKey[]).map((key) => {
            const brand = BRANDS[key];
            return {
              value: key,
              label: (
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '6px 6px' }}>
                  <span style={{ display: 'flex', gap: 4 }}>
                    <Swatch color={brand.primary} />
                    <Swatch color={brand.accent} />
                  </span>
                  <span style={{ textAlign: 'left' }}>
                    <div style={{ fontWeight: 600, lineHeight: 1.2 }}>{brand.name}</div>
                    <div style={{ fontSize: 11, opacity: 0.7 }}>
                      {brand.dark ? 'Sombre & premium' : 'Clair & chaleureux'}
                    </div>
                  </span>
                </div>
              ),
            };
          })}
        />
      </Card>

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

      <DatabaseCard />
    </Space>
  );
}
