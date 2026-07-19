import { useMemo, useState } from 'react';
import { Row, Col, Card, Typography, Button, Spin, Empty, Modal, Segmented, Input, Switch, Space } from 'antd';
import {
  PlusOutlined,
  PieChartOutlined,
  AppstoreOutlined,
  SearchOutlined,
} from '@ant-design/icons';
import { useTranslation } from 'react-i18next';
import type { AssetDTO, LiabilityDTO } from '@finance/shared';
import { useNetWorthSummary, useNetWorthHistory } from '../api/netWorth';
import { useAssets, useArchiveAsset } from '../api/assets';
import { useLiabilities, useDeleteLiability } from '../api/liabilities';
import { useFamilyMembers } from '../api/familyMembers';
import { NetWorthLineChart } from '../components/charts/NetWorthLineChart';
import { AllocationDonutChart } from '../components/charts/AllocationDonutChart';
import { AllocationTreemapChart } from '../components/charts/AllocationTreemapChart';
import { AssetTable } from '../components/assets/AssetTable';
import { AssetGroupedTable } from '../components/assets/AssetGroupedTable';
import { AssetFormModal } from '../components/assets/AssetFormModal';
import { LiabilityTable } from '../components/liabilities/LiabilityTable';
import { LiabilityGroupedTable } from '../components/liabilities/LiabilityGroupedTable';
import { LiabilityFormModal } from '../components/liabilities/LiabilityFormModal';
import { ImportStatementModal } from '../components/import/ImportStatementModal';
import { ImportStatementButton } from '../components/common/ImportStatementButton';
import { LogoMark } from '../components/common/Logo';
import { MoneyValue, formatPercent } from '../components/common/MoneyValue';

type AllocationView = 'donut' | 'treemap';

export function HomePage() {
  const { t, i18n } = useTranslation();
  const { data: summary, isLoading: summaryLoading } = useNetWorthSummary();
  const { data: history, isLoading: historyLoading } = useNetWorthHistory();
  const { data: assets, isLoading: assetsLoading } = useAssets();
  const { data: liabilities, isLoading: liabilitiesLoading } = useLiabilities();
  const { data: familyMembers = [] } = useFamilyMembers();
  const archiveMutation = useArchiveAsset();
  const deleteLiability = useDeleteLiability();

  const [formState, setFormState] = useState<{ open: boolean; asset?: AssetDTO }>({ open: false });
  const [liabilityForm, setLiabilityForm] = useState<{ open: boolean; liability?: LiabilityDTO }>({
    open: false,
  });
  const [importOpen, setImportOpen] = useState(false);
  const [allocationView, setAllocationView] = useState<AllocationView>('donut');
  const [search, setSearch] = useState('');
  const [groupByType, setGroupByType] = useState(false);

  const filteredAssets = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term || !assets) {
      return assets ?? [];
    }
    return assets.filter(
      (a) =>
        a.name.toLowerCase().includes(term) ||
        a.owners.some((o) => `${o.firstName} ${o.lastName}`.toLowerCase().includes(term)),
    );
  }, [assets, search]);

  const realEstateAssets = useMemo(
    () => (assets ?? []).filter((a) => a.kind === 'real_estate'),
    [assets],
  );

  if (summaryLoading || historyLoading || assetsLoading || liabilitiesLoading || !summary || !assets || !liabilities) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}>
        <Spin size="large" />
      </div>
    );
  }

  function handleArchive(asset: AssetDTO) {
    Modal.confirm({
      title: t('home.archiveTitle', { name: asset.name }),
      content: t('home.archiveBody'),
      okText: t('common.archive'),
      okButtonProps: { danger: true },
      onOk: () => archiveMutation.mutate(asset.id),
    });
  }

  function handleDeleteLiability(liability: LiabilityDTO) {
    Modal.confirm({
      title: t('liabilities.deleteConfirm'),
      content: t('common.definitive'),
      okText: t('common.delete'),
      okButtonProps: { danger: true },
      onOk: () => deleteLiability.mutate(liability.id),
    });
  }

  const changeColor = summary.allTimeChangeCents > 0 ? '#006300' : summary.allTimeChangeCents < 0 ? '#d03b3b' : undefined;

  if (assets.length === 0 && liabilities.length === 0) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 48 }}>
        <Card style={{ maxWidth: 560, textAlign: 'center', padding: '16px 8px' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12 }}>
            <LogoMark size={56} />
          </div>
          <Typography.Title level={3} style={{ marginTop: 0 }}>
            {t('home.emptyTitle')}
          </Typography.Title>
          <Typography.Paragraph type="secondary">{t('home.emptyBody')}</Typography.Paragraph>
          <Space wrap>
            <ImportStatementButton
              type="primary"
              size="large"
              label={t('home.importStatement')}
              onClick={() => setImportOpen(true)}
            />
            <Button size="large" icon={<PlusOutlined />} onClick={() => setFormState({ open: true })}>
              {t('home.addAsset')}
            </Button>
            <Button size="large" icon={<PlusOutlined />} onClick={() => setLiabilityForm({ open: true })}>
              {t('home.addLiability')}
            </Button>
          </Space>
        </Card>

        <ImportStatementModal open={importOpen} onClose={() => setImportOpen(false)} />
        <AssetFormModal
          open={formState.open}
          asset={formState.asset}
          familyMembers={familyMembers}
          onClose={() => setFormState({ open: false })}
        />
        <LiabilityFormModal
          open={liabilityForm.open}
          liability={liabilityForm.liability}
          realEstateAssets={realEstateAssets}
          onClose={() => setLiabilityForm({ open: false })}
        />
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <Row gutter={24}>
        <Col span={15}>
          <Card>
            <Row gutter={[24, 16]}>
              <Col xs={24} sm={12}>
                <Typography.Text type="secondary">{t('home.netWorth')}</Typography.Text>
                <Typography.Title level={2} style={{ marginTop: 4, marginBottom: 4 }}>
                  <MoneyValue cents={summary.totalNetWorthCents} currency={summary.displayCurrency} />
                </Typography.Title>
                <Typography.Text style={{ color: changeColor }}>
                  <MoneyValue cents={summary.allTimeChangeCents} currency={summary.displayCurrency} signed />{' '}
                  ({formatPercent(summary.allTimeChangePct, i18n.language)}) {t('home.allTime')}
                </Typography.Text>
              </Col>
              <Col xs={24} sm={12}>
                <Typography.Text type="secondary">{t('home.grossWorth')}</Typography.Text>
                <Typography.Title level={2} style={{ marginTop: 4, marginBottom: 4 }}>
                  <MoneyValue cents={summary.totalAssetsCents} currency={summary.displayCurrency} />
                </Typography.Title>
                <Typography.Text type="secondary">
                  {t('home.liabilitiesTotal')}{' '}
                  <MoneyValue cents={summary.totalLiabilitiesCents} currency={summary.displayCurrency} />
                </Typography.Text>
              </Col>
            </Row>
            <div style={{ marginTop: 16 }}>
              {history && history.length > 1 ? (
                <NetWorthLineChart history={history} currency={summary.displayCurrency} />
              ) : (
                <Empty description={t('home.notEnoughHistory')} style={{ padding: 40 }} />
              )}
            </div>
          </Card>
        </Col>
        <Col span={9}>
          <Card
            title={t('home.allocation')}
            extra={
              <Segmented<AllocationView>
                value={allocationView}
                onChange={setAllocationView}
                options={[
                  { value: 'donut', icon: <PieChartOutlined /> },
                  { value: 'treemap', icon: <AppstoreOutlined /> },
                ]}
              />
            }
          >
            {summary.byType.length > 0 ? (
              allocationView === 'donut' ? (
                <AllocationDonutChart byType={summary.byType} currency={summary.displayCurrency} />
              ) : (
                <AllocationTreemapChart byType={summary.byType} currency={summary.displayCurrency} />
              )
            ) : (
              <Empty description={t('home.noAssets')} style={{ padding: 40 }} />
            )}
          </Card>
        </Col>
      </Row>

      <Card
        title={t('home.assets')}
        extra={
          <Space size={16} wrap>
            <Input
              allowClear
              prefix={<SearchOutlined style={{ color: '#898781' }} />}
              placeholder={t('common.search')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ width: 200 }}
            />
            <Space size={8}>
              <Typography.Text type="secondary">{t('home.groupByType')}</Typography.Text>
              <Switch checked={groupByType} onChange={setGroupByType} />
            </Space>
            <ImportStatementButton label={t('home.import')} onClick={() => setImportOpen(true)} />
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setFormState({ open: true })}>
              {t('home.addAsset')}
            </Button>
          </Space>
        }
      >
        {assets.length === 0 ? (
          <Empty description={t('home.noAssetsYet')} style={{ padding: 40 }} />
        ) : filteredAssets.length === 0 ? (
          <Empty description={t('home.noSearchMatch')} style={{ padding: 40 }} />
        ) : groupByType ? (
          <AssetGroupedTable
            assets={filteredAssets}
            totalAssetsCents={summary.totalAssetsCents}
            displayCurrency={summary.displayCurrency}
            onEdit={(asset) => setFormState({ open: true, asset })}
            onArchive={handleArchive}
          />
        ) : (
          <AssetTable
            assets={filteredAssets}
            totalAssetsCents={summary.totalAssetsCents}
            displayCurrency={summary.displayCurrency}
            onEdit={(asset) => setFormState({ open: true, asset })}
            onArchive={handleArchive}
          />
        )}
      </Card>

      <Card
        title={t('home.liabilities')}
        extra={
          <Button type="primary" icon={<PlusOutlined />} onClick={() => setLiabilityForm({ open: true })}>
            {t('home.addLiability')}
          </Button>
        }
      >
        {liabilities.length > 0 ? (
          groupByType ? (
            <LiabilityGroupedTable
              liabilities={liabilities}
              onEdit={(liability) => setLiabilityForm({ open: true, liability })}
              onDelete={handleDeleteLiability}
            />
          ) : (
            <LiabilityTable
              liabilities={liabilities}
              onEdit={(liability) => setLiabilityForm({ open: true, liability })}
              onDelete={handleDeleteLiability}
            />
          )
        ) : (
          <Empty description={t('liabilities.empty')} style={{ padding: 40 }}>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setLiabilityForm({ open: true })}>
              {t('home.addLiability')}
            </Button>
          </Empty>
        )}
      </Card>

      <AssetFormModal
        open={formState.open}
        asset={formState.asset}
        familyMembers={familyMembers}
        onClose={() => setFormState({ open: false })}
      />
      <LiabilityFormModal
        open={liabilityForm.open}
        liability={liabilityForm.liability}
        realEstateAssets={realEstateAssets}
        onClose={() => setLiabilityForm({ open: false })}
      />
      <ImportStatementModal open={importOpen} onClose={() => setImportOpen(false)} />
    </div>
  );
}
