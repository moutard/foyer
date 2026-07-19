import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Card, Typography, Button, Descriptions, Empty, Space, Modal, Spin } from 'antd';
import { ArrowLeftOutlined, EditOutlined } from '@ant-design/icons';
import { Line } from '@ant-design/plots';
import dayjs from 'dayjs';
import { useTranslation } from 'react-i18next';
import { useAsset, useAssetHistory, useArchiveAsset } from '../api/assets';
import { useLiabilities } from '../api/liabilities';
import { useFamilyMembers } from '../api/familyMembers';
import { AssetKindTag } from '../components/common/AssetKindTag';
import { MoneyValue, formatMoney, formatPercent } from '../components/common/MoneyValue';
import { AssetFormModal } from '../components/assets/AssetFormModal';
import { useChartPalette } from '../theme/chartColors';

export function AssetDetailPage() {
  const { t } = useTranslation();
  const { sequential, chartInk, chartGrid } = useChartPalette();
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
      title: t('home.archiveTitle', { name: asset!.name }),
      content: t('home.archiveBody'),
      okText: t('common.archive'),
      okButtonProps: { danger: true },
      onOk: () => archiveMutation.mutate(asset!.id, { onSuccess: () => navigate('/') }),
    });
  }

  return (
    <Space direction="vertical" size={24} style={{ width: '100%' }}>
      <Button icon={<ArrowLeftOutlined />} onClick={() => navigate(-1)} type="text">
        {t('common.back')}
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
              {t('common.edit')}
            </Button>
            <Button danger onClick={handleArchive}>
              {t('common.archive')}
            </Button>
          </Space>
        }
      >
        <Descriptions column={3} bordered size="small">
          <Descriptions.Item label={t('assetDetail.currentValue')}>
            <MoneyValue cents={asset.computedValueCents} currency={asset.currency} />
          </Descriptions.Item>
          <Descriptions.Item label={t('assetDetail.totalChange')}>
            <MoneyValue cents={asset.allTimeChangeCents} currency={asset.currency} signed />{' '}
            ({formatPercent(asset.allTimeChangePct)})
          </Descriptions.Item>
          <Descriptions.Item label={t('assetDetail.owners')}>
            {asset.owners.map((o) => `${o.firstName} ${o.lastName} (${(o.ownershipBps / 100).toFixed(0)}%)`).join(', ')}
          </Descriptions.Item>
          {asset.valuationType === 'quantity' && (
            <>
              <Descriptions.Item label={t('assetDetail.quantity')}>{asset.quantity}</Descriptions.Item>
              <Descriptions.Item label={t('assetDetail.unitPrice')}>
                <MoneyValue cents={asset.unitPriceCents ?? 0} currency={asset.currency} />
              </Descriptions.Item>
            </>
          )}
          {linkedLiabilities.length > 0 && (
            <>
              <Descriptions.Item label={t('assetDetail.linkedLiabilities')}>
                <MoneyValue cents={asset.linkedLiabilitiesBalanceCents} currency={asset.currency} />
              </Descriptions.Item>
              <Descriptions.Item label={t('assetDetail.netEquity')}>
                <MoneyValue cents={asset.netEquityCents} currency={asset.currency} />
              </Descriptions.Item>
            </>
          )}
          {asset.notes && <Descriptions.Item label={t('common.notes')}>{asset.notes}</Descriptions.Item>}
        </Descriptions>
      </Card>

      <Card title={t('assetDetail.valueHistory')}>
        {chartData.length > 1 ? (
          <Line
            data={chartData}
            xField="date"
            yField="value"
            shapeField="smooth"
            height={280}
            scale={{ x: { type: 'time' } }}
            style={{ lineWidth: 2, stroke: sequential }}
            area={{ style: { fillOpacity: 0.08, fill: sequential } }}
            axis={{
              y: {
                labelFormatter: (v: number) => formatMoney(v * 100, asset.currency),
                labelFill: chartInk,
                gridStroke: chartGrid,
              },
              x: {
                size: 32,
                tickCount: 5,
                labelFill: chartInk,
                lineStroke: chartGrid,
                labelAutoRotate: false,
                labelFormatter: (d: Date | string | number) => dayjs(d).format('MMM YYYY'),
              },
            }}
            tooltip={{
              title: (d: { date: Date }) => dayjs(d.date).format('D MMM YYYY'),
              items: [
                (d: { value: number }) => ({
                  name: t('assetDetail.value'),
                  value: formatMoney(d.value * 100, asset.currency),
                }),
              ],
            }}
          />
        ) : (
          <Empty description={t('home.notEnoughHistory')} style={{ padding: 40 }} />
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
