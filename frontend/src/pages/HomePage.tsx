import { useMemo, useState } from 'react';
import { Row, Col, Card, Typography, Button, Spin, Empty, Modal, Segmented, Input, Switch, Space } from 'antd';
import { PlusOutlined, PieChartOutlined, AppstoreOutlined, SearchOutlined } from '@ant-design/icons';
import type { AssetDTO } from '@finance/shared';
import { useNetWorthSummary, useNetWorthHistory } from '../api/netWorth';
import { useAssets, useArchiveAsset } from '../api/assets';
import { useFamilyMembers } from '../api/familyMembers';
import { NetWorthLineChart } from '../components/charts/NetWorthLineChart';
import { AllocationDonutChart } from '../components/charts/AllocationDonutChart';
import { AllocationTreemapChart } from '../components/charts/AllocationTreemapChart';
import { AssetTable } from '../components/assets/AssetTable';
import { AssetGroupedTable } from '../components/assets/AssetGroupedTable';
import { AssetFormModal } from '../components/assets/AssetFormModal';
import { MoneyValue, formatPercent } from '../components/common/MoneyValue';

type AllocationView = 'donut' | 'treemap';

export function HomePage() {
  const { data: summary, isLoading: summaryLoading } = useNetWorthSummary();
  const { data: history, isLoading: historyLoading } = useNetWorthHistory();
  const { data: assets, isLoading: assetsLoading } = useAssets();
  const { data: familyMembers = [] } = useFamilyMembers();
  const archiveMutation = useArchiveAsset();

  const [formState, setFormState] = useState<{ open: boolean; asset?: AssetDTO }>({ open: false });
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

  if (summaryLoading || historyLoading || assetsLoading || !summary || !assets) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}>
        <Spin size="large" />
      </div>
    );
  }

  function handleArchive(asset: AssetDTO) {
    Modal.confirm({
      title: `Archiver "${asset.name}" ?`,
      content: "L'actif ne sera plus compté dans le patrimoine mais son historique sera conservé.",
      okText: 'Archiver',
      okButtonProps: { danger: true },
      onOk: () => archiveMutation.mutate(asset.id),
    });
  }

  const changeColor = summary.allTimeChangeCents > 0 ? '#006300' : summary.allTimeChangeCents < 0 ? '#d03b3b' : undefined;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24 }}>
      <Row gutter={24}>
        <Col span={15}>
          <Card>
            <Typography.Text type="secondary">Patrimoine net total</Typography.Text>
            <Typography.Title level={2} style={{ marginTop: 4, marginBottom: 4 }}>
              <MoneyValue cents={summary.totalNetWorthCents} currency={summary.displayCurrency} />
            </Typography.Title>
            <Typography.Text style={{ color: changeColor }}>
              <MoneyValue cents={summary.allTimeChangeCents} currency={summary.displayCurrency} signed />{' '}
              ({formatPercent(summary.allTimeChangePct)}) au total
            </Typography.Text>
            <div style={{ marginTop: 16 }}>
              {history && history.length > 1 ? (
                <NetWorthLineChart history={history} currency={summary.displayCurrency} />
              ) : (
                <Empty description="Pas encore assez d'historique pour un graphique" style={{ padding: 40 }} />
              )}
            </div>
          </Card>
        </Col>
        <Col span={9}>
          <Card
            title="Répartition"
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
              <Empty description="Aucun actif" style={{ padding: 40 }} />
            )}
          </Card>
        </Col>
      </Row>

      <Card
        title="Actifs"
        extra={
          <Space size={16} wrap>
            <Input
              allowClear
              prefix={<SearchOutlined style={{ color: '#898781' }} />}
              placeholder="Rechercher"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ width: 200 }}
            />
            <Space size={8}>
              <Typography.Text type="secondary">Grouper par type</Typography.Text>
              <Switch checked={groupByType} onChange={setGroupByType} />
            </Space>
            <Button type="primary" icon={<PlusOutlined />} onClick={() => setFormState({ open: true })}>
              Ajouter un actif
            </Button>
          </Space>
        }
      >
        {assets.length === 0 ? (
          <Empty description="Aucun actif pour le moment" style={{ padding: 40 }} />
        ) : filteredAssets.length === 0 ? (
          <Empty description="Aucun actif ne correspond à la recherche" style={{ padding: 40 }} />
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

      <AssetFormModal
        open={formState.open}
        asset={formState.asset}
        familyMembers={familyMembers}
        onClose={() => setFormState({ open: false })}
      />
    </div>
  );
}
