import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, Typography, Button, Spin, Descriptions, Empty, Space, Modal } from 'antd';
import { ArrowLeftOutlined, EditOutlined } from '@ant-design/icons';
import { Line } from '@ant-design/plots';
import dayjs from 'dayjs';
import 'dayjs/locale/fr';
import { useAsset, useAssetHistory, useArchiveAsset } from '../api/assets';
import { useLiabilities } from '../api/liabilities';
import { useFamilyMembers } from '../api/familyMembers';
import { AssetKindTag } from '../components/common/AssetKindTag';
import { MoneyValue, formatMoney, formatPercent } from '../components/common/MoneyValue';
import { AssetFormModal } from '../components/assets/AssetFormModal';
import { SEQUENTIAL_BRAND, CHART_INK, CHART_GRID } from '../theme/chartColors';

dayjs.locale('fr');

export function AssetDetailPage() {
  const { id } = useParams();
  const assetId = Number(id);
  const navigate = useNavigate();
  const { data: asset, isLoading } = useAsset(assetId);
  const { data: history } = useAssetHistory(assetId);
  const { data: liabilities = [] } = useLiabilities();
  const { data: familyMembers = [] } = useFamilyMembers();
  const archiveMutation = useArchiveAsset();
  const [editOpen, setEditOpen] = useState(false);

  if (isLoading || !asset) {
    return (
      <div style={{ display: 'flex', justifyContent: 'center', padding: 80 }}>
        <Spin size="large" />
      </div>
    );
  }

  const linkedLiabilities = liabilities.filter((l) => l.linkedAssetId === asset.id);
  const chartData = (history ?? []).map((point) => ({
    date: new Date(point.recordedAt),
    value: point.computedValueCents / 100,
  }));

  function handleArchive() {
    Modal.confirm({
      title: `Archiver "${asset!.name}" ?`,
      content: "L'actif ne sera plus compté dans le patrimoine mais son historique sera conservé.",
      okText: 'Archiver',
      okButtonProps: { danger: true },
      onOk: () => archiveMutation.mutate(asset!.id, { onSuccess: () => navigate('/') }),
    });
  }

  return (
    <Space direction="vertical" size={24} style={{ width: '100%' }}>
      <Button icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)} type="text">
        Retour
      </Button>

      <Card
        title={
          <Space>
            <Typography.Title level={4} style={{ margin: 0 }}>
              {asset.name}
            </Typography.Title>
            <AssetKindTag kind={asset.kind} />
          </Space>
        }
        extra={
          <Space>
            <Button icon={<EditOutlined />} onClick={() => setEditOpen(true)}>
              Modifier
            </Button>
            <Button danger onClick={handleArchive}>
              Archiver
            </Button>
          </Space>
        }
      >
        <Descriptions column={3} bordered size="small">
          <Descriptions.Item label="Valeur actuelle">
            <MoneyValue cents={asset.computedValueCents} currency={asset.currency} />
          </Descriptions.Item>
          <Descriptions.Item label="Variation totale">
            <MoneyValue cents={asset.allTimeChangeCents} currency={asset.currency} signed />{' '}
            ({formatPercent(asset.allTimeChangePct)})
          </Descriptions.Item>
          <Descriptions.Item label="Propriétaires">
            {asset.owners.map((o) => `${o.firstName} ${o.lastName} (${(o.ownershipBps / 100).toFixed(0)}%)`).join(', ')}
          </Descriptions.Item>
          {asset.valuationType === 'quantity' && (
            <>
              <Descriptions.Item label="Quantité">{asset.quantity}</Descriptions.Item>
              <Descriptions.Item label="Prix unitaire">
                <MoneyValue cents={asset.unitPriceCents ?? 0} currency={asset.currency} />
              </Descriptions.Item>
            </>
          )}
          {linkedLiabilities.length > 0 && (
            <>
              <Descriptions.Item label="Crédits liés">
                <MoneyValue cents={asset.linkedLiabilitiesBalanceCents} currency={asset.currency} />
              </Descriptions.Item>
              <Descriptions.Item label="Valeur nette">
                <MoneyValue cents={asset.netEquityCents} currency={asset.currency} />
              </Descriptions.Item>
            </>
          )}
          {asset.notes && <Descriptions.Item label="Notes">{asset.notes}</Descriptions.Item>}
        </Descriptions>
      </Card>

      <Card title="Historique de valeur">
        {chartData.length > 1 ? (
          <Line
            data={chartData}
            xField="date"
            yField="value"
            shapeField="smooth"
            height={280}
            scale={{ x: { type: 'time' } }}
            style={{ lineWidth: 2, stroke: SEQUENTIAL_BRAND }}
            area={{ style: { fillOpacity: 0.08, fill: SEQUENTIAL_BRAND } }}
            axis={{
              y: {
                labelFormatter: (v: number) => formatMoney(v * 100, asset.currency),
                labelFill: CHART_INK,
                gridStroke: CHART_GRID,
              },
              x: {
                size: 32,
                tickCount: 5,
                labelFill: CHART_INK,
                lineStroke: CHART_GRID,
                labelAutoRotate: false,
                labelFormatter: (d: Date | string | number) => dayjs(d).format('MMM YYYY'),
              },
            }}
            tooltip={{
              title: (d: { date: Date }) => dayjs(d.date).format('D MMM YYYY'),
              items: [(d: { value: number }) => ({ name: 'Valeur', value: formatMoney(d.value * 100, asset.currency) })],
            }}
          />
        ) : (
          <Empty description="Pas encore assez d'historique" style={{ padding: 40 }} />
        )}
      </Card>

      <AssetFormModal
        open={editOpen}
        asset={asset}
        familyMembers={familyMembers}
        onClose={() => setEditOpen(false)}
      />
    </Space>
  );
}
